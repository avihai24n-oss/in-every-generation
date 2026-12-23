#!/usr/bin/env python3
"""Sync the review notes ("tickets") of the editor into the Israel dashboard.

Notes are written on takes in "Our Editor" (the shared cloud project of the film). This script
reads them straight from the editor's cloud API and writes, inside this repo:

  israel/tickets.json                  the tickets, for israel/tickets.js (the "טיקטים" tab)
  israel/tickets/<ticketId>/…          the note's pictures (web size) and a poster of the moment
  israel/tickets/takes/<takeKey>.mp4   a small 480p preview of the take (one per take), kept
                                       only while a ticket of that take is still open: when
                                       all its tickets are fixed the mp4 leaves the site, and
                                       the tickets keep their poster ("videoRemoved": true)

Every run COMPARES the editor with what the dashboard had: tickets added, removed, text or
pictures changed, status changed. The result goes into tickets.json ("lastSync") and is printed.
When nothing changed, no file is touched (the repo stays byte-identical) and the summary says
"changed": false, so the workflow makes no empty commit.

A ticket whose take LEFT THE TIMELINE is left out ("retired"): it was written on a timeline clip
(it has a clipId) and no clip uses its take any more: not on the main tracks, not inside any
compound, not on the tracks waiting behind an open compound; sound alone still counts as use. The
same rule as retiredTicketIds() in the editor (our-editor/src/model/tickets.ts), which hides it
too. Nothing is deleted in the editor: when the take is back on the timeline, the ticket is back
here on the next sync. A note written on a Media item (no clipId) is never retired. The summary
counts them apart: "retired" = left now because the take left the timeline, "removed" = deleted
in the editor.

Nothing that already exists is downloaded or encoded again; files of tickets that are gone are
removed. tickets.json is written to a temp file and renamed, so it is never half written.
Prints a short JSON summary. Exit code is not 0 when the sync failed.

Who runs it:
  - the "רענן" button on the live site -> .github/workflows/tickets-sync.yml (GitHub Actions),
    which commits israel/tickets.json, israel/tickets/ and israel/tickets-status.json;
  - the same button on the local dashboard (the local server's POST /api/tickets/sync, and
    /api/tickets/status for "תוקן / לא תוקן"), or by hand.

Credentials: ONLY from the environment (OUR_EDITOR_API, OUR_EDITOR_CLIENT_ID,
OUR_EDITOR_CLIENT_SECRET: repository secrets in the workflow); when they are absent, from
~/.our-editor/config.json (a local run). They are never printed, never written anywhere, and
go to curl on stdin, not on the command line. This repo is public: no secret, no e-mail
address and no token belongs in this file, in tickets.json or in the output.

Usage:
  sync_tickets.py                         sync the film's cloud project
  sync_tickets.py --project "<name|id>"   another shared project
  sync_tickets.py --set-status <ticketId>=fixed|open
                                          first mark that ticket fixed / not fixed IN THE EDITOR
                                          (with the pending changes below, the only write this
                                          script makes there), then sync
  sync_tickets.py --summary <file>        also append the comparison, as Markdown, to this file
                                          (the workflow passes $GITHUB_STEP_SUMMARY)
  sync_tickets.py --site <dir>            another copy of the site (tests)
  sync_tickets.py --source-json <file>    tests: read this instead of the cloud (a list of
                                          tickets as read_source() returns it; a ticket may carry
                                          "takeFile": a local video). Also: IEG_TICKETS_SOURCE.

Status changes from the live site: the dashboard on GitHub Pages cannot reach the editor, so a
click on "תוקן / לא תוקן" there is recorded in israel/tickets-status.json on GitHub
({ ticketId: { status, by, at } }). Every sync (not with --source-json) applies the entries that
are newer than the ticket's last change in the editor and removes the entries it handled. In the
workflow (GITHUB_ACTIONS) the file is the one in the checkout, and the workflow commits it; on a
local run it is read and written on GitHub with the `gh` token, because the local checkout may
be behind. Tests: IEG_TICKETS_STATUS_FILE=<file> uses that file.

Needs ffmpeg + ffprobe and curl.
"""
import argparse
import base64
import copy
import datetime
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # this repo
PROJECT = 'הסיפור של ישראל'
# outside the repo: a copy of every encoded preview (previews/), so a ticket that is reopened
# gets its video back without downloading and encoding the take again (a workflow run starts
# with no cache, and simply encodes again)
CACHE = os.path.expanduser(os.environ.get('IEG_TICKETS_CACHE') or '~/.cache/ieg-tickets')  # env: tests
PATH_EXTRA = '/opt/homebrew/bin:/usr/local/bin'
IMG_MAX = 1600          # longest side of a picture, px
VIDEO_SIDE = 480        # short side of the preview, px
NAME_RE = re.compile(r'^(מ?\d+(?:\.\d+)*)_T(\d+)(?=[_.\s-]|$)')
# older names ("israel-637 2.4 Natan and Shmuel - Draft.mp4"): a shot number standing alone,
# accepted only when the dashboard (seehear.json) has such a shot
LOOSE_RE = re.compile(r'(?<![\w.])(מ?\d+\.\d+)(?![\w.])')
# status changes made on the live site wait here (on GitHub) until a sync applies them
GH_REPO = 'avihai24n-oss/in-every-generation'
GH_BRANCH = 'main'
GH_STATUS = 'israel/tickets-status.json'
STATUS_FILE = os.environ.get('IEG_TICKETS_STATUS_FILE')  # tests: this file, not GitHub
IN_WORKFLOW = os.environ.get('GITHUB_ACTIONS') == 'true'  # the status file is the one in the checkout
# the editor signs a note with the Google account. The dashboard is public, so no e-mail there:
# a known account (by the part before the @) shows as a first name, any other as that part only
AUTHORS = {'todo.ai31': 'אביחי', 'hidoeilon': 'עידו'}

warnings = []


def env():
    e = dict(os.environ)
    e['PATH'] = e.get('PATH', '') + ':' + PATH_EXTRA
    return e


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, env=env(), **kw)


def safe(name):
    return re.sub(r'[^A-Za-z0-9._-]+', '-', str(name or '')).strip('-.') or 'x'


def tool(name):
    p = shutil.which(name, path=env()['PATH'])
    if not p:
        raise RuntimeError('%s is not installed' % name)
    return p


# ---------- the editor's cloud ----------
_cfg = None


def cloud_cfg():
    """{api, clientId, clientSecret}: from the environment, else from ~/.our-editor/config.json."""
    global _cfg
    if _cfg is None:
        e = {k: (os.environ.get(v) or '').strip() for k, v in
             (('api', 'OUR_EDITOR_API'), ('clientId', 'OUR_EDITOR_CLIENT_ID'), ('clientSecret', 'OUR_EDITOR_CLIENT_SECRET'))}
        if any(e.values()):
            missing = [k for k, v in e.items() if not v]
            if missing:
                raise RuntimeError('the editor credentials are incomplete: OUR_EDITOR_API, OUR_EDITOR_CLIENT_ID and OUR_EDITOR_CLIENT_SECRET must all be set')
            _cfg = e
        else:
            path = os.path.expanduser(os.environ.get('OUR_EDITOR_CONFIG') or '~/.our-editor/config.json')
            try:
                _cfg = json.load(open(path))['cloud']
            except (OSError, ValueError, KeyError):
                raise RuntimeError('no editor credentials: set OUR_EDITOR_API, OUR_EDITOR_CLIENT_ID and OUR_EDITOR_CLIENT_SECRET (or keep ~/.our-editor/config.json on this computer)')
    return _cfg


def fetch_blob(key, dest):
    """GET the blob into dest. None when it worked, else why not. The token goes to curl on
    stdin (a config), not on the command line."""
    cfg = cloud_cfg()
    url = '%s/api/blob?key=%s' % (cfg['api'].rstrip('/'), urllib.parse.quote(key, safe=''))
    conf = 'header = "CF-Access-Client-Id: %s"\nheader = "CF-Access-Client-Secret: %s"\n' % (cfg['clientId'], cfg['clientSecret'])
    tmp = dest + '.part'
    out = subprocess.run(['curl', '-sS', '-X', 'GET', '--config', '-', '-o', tmp, '-w', '%{http_code}', url],
                         input=conf.encode(), capture_output=True)
    code = out.stdout.decode(errors='replace').strip()
    if out.returncode == 0 and code == '200' and os.path.getsize(tmp) > 0:
        os.replace(tmp, dest)
        return None
    if os.path.exists(tmp):
        os.remove(tmp)
    return 'not in the cloud (yet)' if code == '204' else 'HTTP %s' % code if out.returncode == 0 else 'network error'


def utc(ms):
    """epoch ms -> "2026-12-17T07:30:17Z". UTC on purpose: the same text on every computer, so a
    run on a Mac and a run in the workflow never differ by a time zone."""
    if not isinstance(ms, (int, float)) or ms <= 0:
        return None
    return datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def read_source(project, source_json):
    """The tickets of the project, as rows: { id, take, text, timeSec, author, date, status,
    fixedAt, onTimeline, retired, takeKey, takeProxyKey, images: [{ key, name }] }. ALL of them:
    a retired one (its take left the timeline, see the header) is marked, sync() leaves it out."""
    if source_json:
        return json.load(open(source_json, encoding='utf-8'))
    pid = project_id(project)
    doc = cloud_json('GET', '/api/project?id=' + urllib.parse.quote(pid))
    if isinstance(doc.get('project'), dict) and 'tracks' not in doc:
        doc = doc['project']
    assets = doc.get('assets') or {}
    used = set()

    def walk(tracks):
        for tr in tracks or []:
            for c in tr.get('clips') or []:
                if c.get('assetId'):
                    used.add(c['assetId'])
    walk(doc.get('tracks'))
    for sq in (doc.get('sequences') or {}).values():
        walk(sq.get('tracks'))
    for f in doc.get('focus') or []:
        walk(f.get('parentTracks'))
    rows = []
    for k in doc.get('tickets') or []:
        if not isinstance(k, dict) or not k.get('id'):
            continue
        a = assets.get(k.get('assetId')) or {}
        t = k.get('sourceTimeUs')
        fixed = k.get('status') == 'fixed'
        rows.append({
            'id': k['id'], 'take': a.get('name') or k.get('assetName') or '', 'text': k.get('text', ''),
            'timeSec': round(t / 1e6, 2) if isinstance(t, (int, float)) else None,
            'author': k.get('author') or '', 'date': utc(k.get('createdAt')),
            'status': 'fixed' if fixed else 'open', 'fixedAt': utc(k.get('fixedAt')) if fixed else None,
            'onTimeline': k.get('assetId') in used,
            'retired': bool(k.get('clipId')) and k.get('assetId') not in used,
            'takeKey': a.get('blobKey') or None, 'takeProxyKey': a.get('proxyKey') or None,
            'images': [{'key': i['key'], 'name': i.get('name') or ''}
                       for i in (k.get('images') if isinstance(k.get('images'), list) else [])
                       if isinstance(i, dict) and isinstance(i.get('key'), str) and i['key']],
        })
    rows.sort(key=lambda r: (r['take'], r['timeSec'] if r['timeSec'] is not None else -1, r['date'] or ''))
    return {'ok': True, 'project': doc.get('name', project), 'projectId': doc.get('id', pid), 'tickets': rows}


# ---------- the one write into the editor: a ticket's status ----------
def cloud(method, path, body=None, headers=()):
    """One request to the editor's cloud API -> (http status, body bytes). The token goes to curl
    on stdin (never on the command line), a body through a temp file."""
    cfg = cloud_cfg()
    conf = 'header = "CF-Access-Client-Id: %s"\nheader = "CF-Access-Client-Secret: %s"\n' % (cfg['clientId'], cfg['clientSecret'])
    with tempfile.TemporaryDirectory(prefix='ieg-cloud-') as td:
        out = os.path.join(td, 'out')
        cmd = ['curl', '-sS', '-X', method, '--config', '-', '-o', out, '-w', '%{http_code}']
        for h in headers:
            cmd += ['-H', h]
        if body is not None:
            with open(os.path.join(td, 'body'), 'wb') as f:
                f.write(body)
            cmd += ['-H', 'Content-Type: application/json', '--data-binary', '@' + os.path.join(td, 'body')]
        r = subprocess.run(cmd + [cfg['api'].rstrip('/') + path], input=conf.encode(), capture_output=True)
        if r.returncode != 0:
            raise RuntimeError('%s %s: network error' % (method, path.split('?')[0]))
        data = open(out, 'rb').read() if os.path.exists(out) else b''
        return int(r.stdout.decode().strip() or 0), data


def cloud_json(method, path, body=None, headers=()):
    code, data = cloud(method, path, None if body is None else json.dumps(body, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), headers)
    if code != 200:
        raise RuntimeError('%s %s: HTTP %s %s' % (method, path.split('?')[0], code, data.decode(errors='replace')[:160]))
    return json.loads(data or b'{}')


def project_id(project):
    if project.startswith('prj_'):
        return project
    ps = cloud_json('GET', '/api/projects').get('projects', [])
    hit = [p for p in ps if p.get('name') == project] or [p for p in ps if p.get('name', '').strip().lower() == project.strip().lower()]
    if not hit:
        raise RuntimeError('no shared project named "%s" in the cloud' % project)
    return hit[0]['id']


def apply_status(doc, ticket_id, fixed, now_ms):
    """The change itself, on a project document (pure; the same as the editor's setTicketFixed):
    status, and fixedAt = epoch ms when fixed / removed when reopened. Returns False when the
    ticket already has that status (nothing is touched), raises when there is no such ticket."""
    k = next((x for x in doc.get('tickets') or [] if isinstance(x, dict) and x.get('id') == ticket_id), None)
    if k is None:
        raise RuntimeError('הטיקט כבר לא קיים בעורך (%s)' % ticket_id)
    if (k.get('status') == 'fixed') == fixed:
        return False
    k['status'] = 'fixed' if fixed else 'open'
    if fixed:
        k['fixedAt'] = now_ms
    else:
        k.pop('fixedAt', None)
    return True


def _without_status(doc, ticket_id):
    """The document minus the only things a status change may touch (for the before/after check)."""
    d = copy.deepcopy(doc)
    d.pop('updatedAt', None)
    for k in d.get('tickets') or []:
        if isinstance(k, dict) and k.get('id') == ticket_id:
            k.pop('status', None)
            k.pop('fixedAt', None)
    return d


def set_ticket_status(project, ticket_id, fixed):
    """Marks ONE ticket fixed / not fixed in the editor's cloud project. Nothing else changes.

    The editor allows one editor per project, so: take the editing lock (takeover, as the
    project rule says for a change Avihai asked for) -> read the LATEST document -> change only
    that ticket's status / fixedAt (+ the document's updatedAt, or the cloud would ignore the
    save) -> save with our lock session -> read again and check that the ticket changed and that
    everything else is identical -> ALWAYS release the lock, also on error (the editor's tab gets
    the lock back on its next heartbeat). Returns 'changed' or 'unchanged'."""
    pid = project_id(project)
    q = '?id=' + urllib.parse.quote(pid)
    # a look first, without the lock: no such ticket / nothing to change -> the editor is not disturbed
    if not apply_status(cloud_json('GET', '/api/project' + q), ticket_id, fixed, 0):
        return 'unchanged'
    session = 'ses_dash' + secrets.token_hex(8)
    beat = {'session': session, 'name': 'Dashboard', 'input': 0, 'release': False, 'takeover': True}
    role = cloud_json('POST', '/api/lock' + q, beat).get('role')
    try:
        if role != 'editor':
            raise RuntimeError('לא התקבלה נעילת העריכה של הפרויקט')
        doc = cloud_json('GET', '/api/project' + q)
        if doc.get('id') != pid or not isinstance(doc.get('tickets'), list):
            raise RuntimeError('מסמך הפרויקט בענן לא נראה תקין, לא נגעתי בו')
        before = copy.deepcopy(doc)
        now = int(time.time() * 1000)
        if not apply_status(doc, ticket_id, fixed, now):
            return 'unchanged'
        doc['updatedAt'] = max(now, int(before.get('updatedAt') or 0) + 1)
        res = cloud_json('PUT', '/api/project' + q, doc, ['X-Editor-Session: ' + session])
        if not res.get('ok') or res.get('kept'):
            raise RuntimeError('הענן לא קיבל את השמירה (%s)' % (res.get('kept') or res.get('error') or 'unknown'))
        after = cloud_json('GET', '/api/project' + q)
        k = next((x for x in after.get('tickets') or [] if x.get('id') == ticket_id), {})
        if (k.get('status') == 'fixed') != fixed or (fixed and k.get('fixedAt') != now) or (not fixed and 'fixedAt' in k):
            raise RuntimeError('הסטטוס לא השתנה בענן אחרי השמירה')
        same = _without_status(after, ticket_id) == _without_status(before, ticket_id)
        if not same or any(len(after.get(n) or []) != len(before.get(n) or []) for n in ('assets', 'tracks', 'tickets')):
            raise RuntimeError('אחרי השמירה המסמך בענן שונה ממה שציפיתי (מעבר לסטטוס של הטיקט). לבדוק בעורך.')
        return 'changed'
    finally:
        try:
            cloud('POST', '/api/lock' + q, json.dumps(dict(beat, release=True, takeover=False)).encode())
        except Exception as e:  # noqa: BLE001
            warnings.append('the editing lock was not released: %s' % e)


# ---------- status changes waiting on GitHub (made on the live site) ----------
def _gh(method, body=None):
    url = 'https://api.github.com/repos/%s/contents/%s' % (GH_REPO, GH_STATUS)
    if method == 'GET':
        url += '?ref=' + GH_BRANCH
    tok = subprocess.run(['gh', 'auth', 'token'], capture_output=True, text=True, env=env()).stdout.strip()
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body else None)
    if tok:
        req.add_header('Authorization', 'Bearer ' + tok)
    req.add_header('Accept', 'application/vnd.github+json')
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        return e.code, {}


# where the status file is read and written: a path (tests / the workflow's checkout), or None = GitHub
_status_path = STATUS_FILE


def read_pending():
    """-> ({ticketId: {status, by, at}}, sha)"""
    if _status_path:
        try:
            d = json.load(open(_status_path, encoding='utf-8')) if os.path.exists(_status_path) else {}
        except ValueError:
            d = {}
        return (d if isinstance(d, dict) else {}), None
    st, j = _gh('GET')
    if st == 404:
        return {}, None
    if st != 200:
        raise RuntimeError('GitHub %s' % st)
    d = json.loads(base64.b64decode(j['content']).decode('utf-8') or '{}')
    return (d if isinstance(d, dict) else {}), j.get('sha')


def clear_pending(done):
    """Removes the handled entries (only if they were not changed again meanwhile)."""
    for _ in range(4):
        data, sha = read_pending()
        left = {k: v for k, v in data.items() if not (k in done and done[k] == v)}
        if left == data:
            return
        text = json.dumps(left, ensure_ascii=False, indent=1) + '\n'
        if _status_path:
            with open(_status_path, 'w', encoding='utf-8') as f:
                f.write(text)
            return
        st, _j = _gh('PUT', {'message': 'Tickets: status changes applied to the editor', 'branch': GH_BRANCH, 'sha': sha,
                             'content': base64.b64encode(text.encode('utf-8')).decode()})
        if st in (200, 201):
            return
        time.sleep(0.6)
    warnings.append('could not clear the handled status changes on GitHub')


def _ms(iso):
    try:
        return datetime.datetime.fromisoformat(str(iso).replace('Z', '+00:00')).timestamp() * 1000
    except (ValueError, TypeError):
        return 0


def apply_pending(project, rows):
    """Applies the status changes waiting on GitHub. -> (how many tickets changed in the editor,
    {ticketId: status} of the changes that are still waiting because the editor refused them)."""
    try:
        pending, _sha = read_pending()
    except Exception as e:  # noqa: BLE001
        warnings.append('status changes from the live site were not read (%s)' % e)
        return 0, {}
    by_id = {r.get('id'): r for r in rows}
    done, changed, left = {}, 0, {}
    for tid, ent in pending.items():
        row = by_id.get(tid)
        want = ent.get('status') if isinstance(ent, dict) else None
        if row is None or want not in ('fixed', 'open') or want == row.get('status'):
            done[tid] = ent      # the ticket is gone / nothing to do
            continue
        # the editor wins when the ticket changed there after the click (the +1 s: the editor's
        # times arrive rounded to a second)
        if _ms(ent.get('at')) + 1000 <= max(_ms(row.get('date')), _ms(row.get('fixedAt'))):
            done[tid] = ent
            continue
        try:
            if set_ticket_status(project, tid, want == 'fixed') == 'changed':
                changed += 1
            done[tid] = ent
        except Exception as e:  # noqa: BLE001
            warnings.append('%s: the status change from the live site was not applied (%s)' % (tid, e))
            left[tid] = want
    if done:
        try:
            clear_pending(done)
        except Exception as e:  # noqa: BLE001
            warnings.append('could not clear the handled status changes (%s)' % e)
    return changed, left


# ---------- media ----------
def probe(path):
    r = run([tool('ffprobe'), '-v', 'error', '-select_streams', 'v:0', '-show_entries',
             'stream=width,height:format=duration', '-of', 'json', path])
    try:
        j = json.loads(r.stdout or b'{}')
        st = (j.get('streams') or [{}])[0]
        return float(j.get('format', {}).get('duration') or 0), int(st.get('width') or 0), int(st.get('height') or 0)
    except (ValueError, TypeError):
        return 0.0, 0, 0


def encode_preview(src, dest):
    """Always a fresh encode (never a copy of the source): H.264 + AAC, faststart, the SHORT side
    scaled DOWN to 480 px (a 1080p or 720p landscape take becomes 854x480, a vertical one
    480x854). A source that is already smaller keeps its size: never scaled up."""
    side = VIDEO_SIDE
    vf = ("scale=w='if(gt(iw,ih),-2,min(%d,iw))':h='if(gt(iw,ih),min(%d,ih),-2)',"
          "scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=fps=30" % (side, side))
    tmp = dest + '.part.mp4'
    r = run([tool('ffmpeg'), '-v', 'error', '-y', '-i', src, '-map', '0:v:0', '-map', '0:a:0?',
             '-vf', vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', '30',
             '-maxrate', '700k', '-bufsize', '1400k', '-pix_fmt', 'yuv420p',
             '-c:a', 'aac', '-b:a', '64k', '-ac', '2', '-movflags', '+faststart', tmp])
    if r.returncode != 0 or not os.path.isfile(tmp) or os.path.getsize(tmp) == 0:
        if os.path.exists(tmp):
            os.remove(tmp)
        return (r.stderr.decode(errors='replace').strip().splitlines() or ['ffmpeg failed'])[-1][:200]
    os.replace(tmp, dest)
    return None


def make_poster(video, t, dest):
    tmp = dest + '.part.jpg'
    r = run([tool('ffmpeg'), '-v', 'error', '-y', '-ss', '%.3f' % max(0.0, t), '-i', video,
             '-frames:v', '1', '-q:v', '4', tmp])
    if r.returncode != 0 or not os.path.isfile(tmp) or os.path.getsize(tmp) == 0:
        if os.path.exists(tmp):
            os.remove(tmp)
        return False
    os.replace(tmp, dest)
    return True


def make_image(src, dest):
    tmp = dest + '.part.jpg'
    vf = "scale='min(%d,iw)':'min(%d,ih)':force_original_aspect_ratio=decrease" % (IMG_MAX, IMG_MAX)
    r = run([tool('ffmpeg'), '-v', 'error', '-y', '-i', src, '-vf', vf, '-frames:v', '1', '-q:v', '4', tmp])
    if r.returncode != 0 or not os.path.isfile(tmp) or os.path.getsize(tmp) == 0:
        if os.path.exists(tmp):
            os.remove(tmp)
        return False
    os.replace(tmp, dest)
    return True


# ---------- the sync ----------
def parse_name(name, known=()):
    """(shot, take number) from the file name of a take; None for what the name does not say."""
    m = NAME_RE.match(name or '')
    if m:
        return m.group(1), int(m.group(2))
    for m in LOOSE_RE.finditer(name or ''):
        if m.group(1) in known:
            return m.group(1), None
    return None, None


def known_shots(isr):
    try:
        d = json.load(open(os.path.join(isr, 'seehear.json'), encoding='utf-8'))
        return {s.get('id') for c in d.get('chapters') or [] for s in c.get('scenes') or []}
    except (OSError, ValueError, AttributeError):
        return set()


def author_name(a):
    part = (a or '').strip().split('@')[0]
    return AUTHORS.get(part.lower()) or part


def sync(site, project, source_json, set_status=None):
    isr = os.path.join(site, 'israel')
    if not os.path.isdir(isr):
        raise RuntimeError('no israel/ folder in ' + site)
    global _status_path
    if IN_WORKFLOW and not STATUS_FILE:
        _status_path = os.path.join(isr, 'tickets-status.json')
    status_change = None
    if set_status:
        if source_json:
            raise RuntimeError('--set-status needs the real cloud project (not --source-json)')
        m = re.match(r'^(tkt_[A-Za-z0-9]+)=(fixed|open)$', set_status)
        if not m:
            raise RuntimeError('--set-status expects <ticketId>=fixed|open')
        status_change = {'id': m.group(1), 'status': m.group(2),
                         'result': set_ticket_status(project, m.group(1), m.group(2) == 'fixed')}
    src = read_source(project, source_json)
    applied, waiting = 0, {}
    if not source_json:
        applied, waiting = apply_pending(project, src.get('tickets') or [])
        if applied:
            src = read_source(project, source_json)
    # tickets whose take left the timeline stay in the editor's document, but not on the dashboard
    everything = [r for r in src.get('tickets') or [] if r.get('id')]
    retired = [r for r in everything if r.get('retired')]
    active = [r for r in everything if not r.get('retired')]
    out_root = os.path.join(isr, 'tickets')
    takes_dir = os.path.join(out_root, 'takes')
    stats = {'videosEncoded': 0, 'videosRestored': 0, 'videosDropped': 0, 'postersMade': 0, 'imagesMade': 0, 'removed': 0}
    keep = set()        # absolute paths that belong to the current tickets
    rows = []
    known = known_shots(isr)
    use_cache = not source_json or bool(os.environ.get('IEG_TICKETS_CACHE'))
    cache_dir = os.path.join(CACHE, 'previews')
    scratch = tempfile.TemporaryDirectory(prefix='ieg-take-')
    json_path = os.path.join(isr, 'tickets.json')
    try:
        old_doc = json.load(open(json_path, encoding='utf-8'))
        old_doc = old_doc if isinstance(old_doc, dict) else {}
    except (OSError, ValueError):
        old_doc = {}
    prev = {t.get('id'): t for t in old_doc.get('tickets') or [] if isinstance(t, dict)}

    def listing():
        return sorted(os.path.join(d, f) for d, _, fs in os.walk(out_root) for f in fs)
    files_before = listing()

    def rel(p):
        return os.path.relpath(p, isr).replace(os.sep, '/')

    def exists(p):
        return bool(p) and os.path.isfile(p) and os.path.getsize(p) > 0

    def ident_of(row):
        local = row.get('takeFile')  # tests only
        return row.get('takeKey') or row.get('takeProxyKey') or (local and os.path.basename(local)) or None

    # "effectively" open = the editor's status, or a change from the live site that still waits
    def is_open(row):
        return waiting.get(row.get('id'), row.get('status')) != 'fixed'

    # a take keeps its video on the site only while one of its tickets is open
    open_takes = {ident_of(r) for r in active if is_open(r)}
    sources = {}        # take -> a 480p preview file to read from (site, cache or just encoded) / None
    origin = {}         # take -> 'site' | 'cache' | 'encoded': where that file came from

    def take_source(row):
        """The take's 480p preview, wherever it is: on the site, in the cache, or encoded now
        (downloaded from the cloud only when neither has it). None when it cannot be had."""
        ident = ident_of(row)
        if not ident:
            return None
        if ident in sources:
            return sources[ident]
        dest = os.path.join(takes_dir, safe(ident) + '.mp4')
        cached = os.path.join(cache_dir, safe(ident) + '.mp4')
        if exists(dest):
            sources[ident], origin[ident] = dest, 'site'
        elif use_cache and exists(cached):
            sources[ident], origin[ident] = cached, 'cache'
        else:
            out = cached if use_cache else os.path.join(scratch.name, safe(ident) + '.mp4')
            os.makedirs(os.path.dirname(out), exist_ok=True)
            raw, err = row.get('takeFile'), None
            if not raw:
                key = row.get('takeProxyKey') or row.get('takeKey')
                raw = os.path.join(scratch.name, 'raw-' + safe(ident))
                err = fetch_blob(key, raw)
                if err and key != row.get('takeKey') and row.get('takeKey'):
                    err = fetch_blob(row['takeKey'], raw)
            err = err or encode_preview(raw, out)
            if not row.get('takeFile') and os.path.exists(raw):
                os.remove(raw)
            if err:
                warnings.append('%s: no preview (%s)' % (row.get('take') or ident, err))
                sources[ident] = None
            else:
                stats['videosEncoded'] += 1
                sources[ident], origin[ident] = out, 'encoded'
        return sources[ident]

    def site_video(row):
        """The preview inside the site (for a take with an open ticket). None when there is none."""
        ident = ident_of(row)
        dest = os.path.join(takes_dir, safe(ident) + '.mp4') if ident else None
        if not dest:
            return None
        if not exists(dest):
            got = take_source(row)
            if not got:
                return None
            os.makedirs(takes_dir, exist_ok=True)
            shutil.copyfile(got, dest + '.part')
            os.replace(dest + '.part', dest)
            if origin.get(ident) == 'cache':
                stats['videosRestored'] += 1
            sources[ident] = dest
        keep.add(dest)
        return dest

    def save_to_cache(row):
        """Before a preview leaves the site: keep a copy outside the repo."""
        ident = ident_of(row)
        dest = os.path.join(takes_dir, safe(ident) + '.mp4')
        cached = os.path.join(cache_dir, safe(ident) + '.mp4')
        if use_cache and exists(dest) and not exists(cached):
            os.makedirs(cache_dir, exist_ok=True)
            shutil.copyfile(dest, cached + '.part')
            os.replace(cached + '.part', cached)

    for row in retired:     # their files leave below; the preview stays in the cache for a comeback
        if ident_of(row):
            save_to_cache(row)
    for row in active:
        tid = row['id']
        tdir = os.path.join(out_root, safe(tid))
        shot, take_no = parse_name(row.get('take'), known)
        t = row.get('timeSec') if isinstance(row.get('timeSec'), (int, float)) else None
        ident = ident_of(row)
        keep_video = bool(ident) and ident in open_takes
        video = site_video(row) if keep_video else None
        if ident:
            save_to_cache(row)
        old = prev.get(tid) or {}
        old_poster = os.path.join(isr, old['poster']) if old.get('poster') and old.get('timeSec') == t else None
        poster, dur = None, None
        if not video and exists(old_poster) and os.path.dirname(old_poster) == tdir:
            # the video is not on the site (all its tickets are fixed): the poster made earlier stays
            poster, dur = old_poster, old.get('durationSec')
        else:
            source = video or (take_source(row) if ident else None)   # the poster first, the video goes after
            if source:
                dur = probe(source)[0]
                at = t if t is not None else min(1.0, dur / 2)
                at = max(0.0, min(at, max(0.0, dur - 0.1)))
                poster = os.path.join(tdir, 'poster-%d.jpg' % round(at * 1000))
                if not exists(poster):
                    os.makedirs(tdir, exist_ok=True)
                    if make_poster(source, at, poster):
                        stats['postersMade'] += 1
                    else:
                        warnings.append('%s: no poster' % tid)
                        poster = None
                dur = round(dur, 2)
        if poster:
            keep.add(poster)
        images = []
        for n, im in enumerate(row.get('images') or [], 1):
            dest = os.path.join(tdir, '%d-%s.jpg' % (n, safe(im.get('key'))))
            if not (os.path.isfile(dest) and os.path.getsize(dest) > 0):
                f = im.get('file')   # tests only
                if not f:
                    f = os.path.join(scratch.name, 'img-' + safe(im.get('key')))
                    err = fetch_blob(im.get('key'), f)
                    if err:
                        warnings.append('%s: picture %d is missing (%s)' % (tid, n, err))
                        continue
                os.makedirs(tdir, exist_ok=True)
                if not make_image(f, dest):
                    warnings.append('%s: picture %d could not be converted' % (tid, n))
                    continue
                stats['imagesMade'] += 1
            keep.add(dest)
            images.append({'src': rel(dest), 'name': im.get('name') or ''})
        item = {
            'id': tid, 'take': row.get('take') or '', 'shot': shot, 'takeNo': take_no,
            'text': row.get('text') or '', 'timeSec': t,
            'author': author_name(row.get('author')), 'date': row.get('date'),
            'status': 'fixed' if row.get('status') == 'fixed' else 'open',
            'fixedAt': row.get('fixedAt'), 'onTimeline': bool(row.get('onTimeline')),
            # video: null + videoRemoved: true = the preview left the site because every ticket of
            # the take is fixed (the poster stays); it comes back when a ticket is reopened
            'video': rel(video) if video else None, 'videoRemoved': bool(ident) and not keep_video,
            'poster': rel(poster) if poster else None,
            'durationSec': dur, 'images': images,
        }
        rows.append(item)
    scratch.cleanup()
    stats['videosDropped'] = sum(1 for f in (os.listdir(takes_dir) if os.path.isdir(takes_dir) else [])
                                 if f.endswith('.mp4') and os.path.join(takes_dir, f) not in keep)

    # files of tickets / takes that are gone (only inside israel/tickets)
    if os.path.isdir(out_root):
        for d, _, files in os.walk(out_root, topdown=False):
            for f in files:
                p = os.path.join(d, f)
                if p not in keep:
                    os.remove(p)
                    if not f.startswith('.') and '.part' not in f:
                        stats['removed'] += 1
            if d != out_root and not os.listdir(d):
                os.rmdir(d)
    # the cache: previews of takes no ticket points at (and the pictures an older version kept there)
    if not source_json and os.path.isdir(CACHE):
        for d in os.listdir(CACHE):
            if d.startswith('tkt_') and os.path.isdir(os.path.join(CACHE, d)):
                shutil.rmtree(os.path.join(CACHE, d), ignore_errors=True)
        live = {safe(ident_of(r)) + '.mp4' for r in everything if ident_of(r)}
        for f in (os.listdir(cache_dir) if os.path.isdir(cache_dir) else []):
            if f not in live:
                os.remove(os.path.join(cache_dir, f))

    # ---- the comparison: the editor now, against what the dashboard had
    files_changed = stats['removed'] or stats['videosRestored'] or stats['postersMade'] or stats['imagesMade'] or files_before != listing()
    was = {t.get('id'): t for t in old_doc.get('tickets') or []}
    now_ids = {r['id'] for r in rows}
    retired_ids = {r['id'] for r in retired}

    def content(t):
        return (t.get('text'), t.get('timeSec'), t.get('take'), [i.get('src') for i in t.get('images') or []])
    diff = {
        'added': [r['id'] for r in rows if r['id'] not in was],
        'removed': sum(1 for i in was if i not in now_ids and i not in retired_ids),   # deleted in the editor
        'retired': [i for i in was if i in retired_ids],     # the take left the timeline
        'changed': [r['id'] for r in rows if r['id'] in was and content(r) != content(was[r['id']])],
        'statusChanged': [r['id'] for r in rows if r['id'] in was and r['status'] != was[r['id']].get('status')],
    }
    n_open = sum(1 for r in rows if r['status'] == 'open')
    same = (not files_changed and os.path.isfile(json_path) and rows == (old_doc.get('tickets') or [])
            and old_doc.get('projectId') == src.get('projectId'))
    now = utc(time.time() * 1000)
    if same:
        synced = old_doc.get('syncedAt')
    else:
        synced = now
        doc = {
            'syncedAt': now, 'project': src.get('project') or project, 'projectId': src.get('projectId'),
            'count': len(rows), 'open': n_open, 'fixed': len(rows) - n_open,
            'lastSync': dict({'at': now}, **diff), 'tickets': rows,
        }
        fd, tmp = tempfile.mkstemp(prefix='.tickets-', suffix='.json', dir=isr)
        try:
            with os.fdopen(fd, 'w', encoding='utf-8') as f:
                json.dump(doc, f, ensure_ascii=False, indent=1)
                f.write('\n')
            os.chmod(tmp, 0o644)
            os.replace(tmp, json_path)
        finally:
            if os.path.exists(tmp):
                os.remove(tmp)
    res = dict({'ok': True, 'changed': not same, 'checkedAt': now, 'project': src.get('project') or project,
                'count': len(rows), 'open': n_open, 'fixed': len(rows) - n_open, 'syncedAt': synced,
                'offTimeline': len(retired), 'changes': diff, 'warnings': warnings}, **stats)
    if status_change:
        res['statusChange'] = status_change
    if applied:
        res['appliedFromLive'] = applied
    return res


def summary_md(res):
    """The comparison for the workflow's run page. Counts and ticket ids only: no names, no text."""
    if not res.get('ok'):
        return '### Tickets sync failed\n\n%s\n' % res.get('error', '')
    c = res['changes']
    lines = ['### Tickets sync', '',
             ('**Changes found**' if res['changed'] else '**No changes**: the dashboard already matches the editor.'), '',
             '| | |', '|---|---|',
             '| Tickets on the dashboard | %d (%d open, %d fixed) |' % (res['count'], res['open'], res['fixed']),
             '| Added | %d |' % len(c['added']), '| Removed (deleted in the editor) | %d |' % c['removed'],
             '| Left: the take left the timeline | %d |' % len(c['retired']),
             '| Hidden now: the take is not on the timeline | %d |' % res['offTimeline'],
             '| Text / pictures changed | %d |' % len(c['changed']), '| Status changed | %d |' % len(c['statusChanged']),
             '| Status changes applied from the site | %d |' % res.get('appliedFromLive', 0),
             '| Previews encoded / removed | %d / %d |' % (res['videosEncoded'], res['videosDropped'])]
    if res.get('warnings'):
        lines += ['', '%d warning(s), see the log.' % len(res['warnings'])]
    return '\n'.join(lines) + '\n'


def main():
    ap = argparse.ArgumentParser(description='Sync the editor tickets into the Israel dashboard.')
    ap.add_argument('--project', default=PROJECT)
    ap.add_argument('--site', default=SITE)
    ap.add_argument('--source-json', default=os.environ.get('IEG_TICKETS_SOURCE'))
    ap.add_argument('--set-status', metavar='TICKET=fixed|open')
    ap.add_argument('--summary', metavar='FILE')
    a = ap.parse_args()
    try:
        res = sync(os.path.abspath(a.site), a.project, a.source_json, a.set_status)
    except Exception as e:  # noqa: BLE001
        res = {'ok': False, 'error': str(e)}
    if a.summary:
        with open(a.summary, 'a', encoding='utf-8') as f:
            f.write(summary_md(res))
    print(json.dumps(res, ensure_ascii=False, indent=1))
    if not res['ok']:
        sys.exit(1)


if __name__ == '__main__':
    main()
