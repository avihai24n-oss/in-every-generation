#!/usr/bin/env python3
"""Client notes -> tickets in the editor.

A note the client gave (the "תיקונים" tab, PROJECT.rounds in israel/index.html) that is about a take
which already exists is also written as a ticket on that take in "Our Editor" (the shared cloud
project). This script writes them: it ADDS a ticket on a take, or APPENDS a paragraph to a ticket
that is already there. It never rewrites text, never changes a status and never deletes.

  client_tickets.py --spec notes.json              write to the editor
  client_tickets.py --spec notes.json --dry-run    only say what would change (reads, no lock)
  client_tickets.py --spec notes.json --doc project.json --out new.json
                                                   offline: work on a copy of the project document
  options: --project "<name|id>"   --backup <file>: keep the document as it was before the save

notes.json is a list; `header` is the first line of the note and identifies it:
  { "header": "לקוח · סבב 2 · נושא 3", "text": "…", "asset": "ast_…", "atSec": 1.5 }   a new ticket
  { "header": "לקוח · סבב 2 · נושא 2", "text": "…", "ticket": "tkt_…" }               append
`asset` is the take's id or its exact file name; it has to be on the timeline (the ticket remembers
the clip). `atSec` (optional) = the moment inside the file. `label` (optional) comes back in the output.

Running it twice changes nothing: a ticket that already has the header as a line (append), or a
ticket with that header on the same take (new), is left as it is, also when its text was edited since.

Then put the ids it prints on the note in israel/index.html (tickets: ['tkt_…']) and run
sync_tickets.py. Credentials: as in sync_tickets.py, never here. This repo is public.
"""
import argparse
import copy
import json
import os
import secrets
import sys
import time
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sync_tickets import cloud, cloud_json, project_id  # noqa: E402

PROJECT = 'הסיפור של ישראל'
AUTHOR = 'אביחי'
B36 = '0123456789abcdefghijklmnopqrstuvwxyz'


def b36(n):
    s = ''
    while n:
        n, r = divmod(n, 36)
        s = B36[r] + s
    return s or '0'


def clip_of(doc, asset_id):
    """The first clip of the take on the main timeline, else inside a compound; a picture clip before a sound clip."""
    for tracks in [doc.get('tracks')] + [s.get('tracks') for s in (doc.get('sequences') or {}).values()]:
        hits = [c for t in tracks or [] for c in t.get('clips') or [] if c.get('assetId') == asset_id]
        if hits:
            return min(hits, key=lambda c: (c.get('type') == 'audio', c.get('start') or 0))
    return None


def has_header(ticket, header):
    return header in [x.strip() for x in str(ticket.get('text') or '').split('\n')]


def apply_notes(doc, notes, now_ms):
    """The change itself, on a project document (pure). Returns one result per note."""
    out, tickets, assets = [], doc.setdefault('tickets', []), doc.get('assets') or {}
    for i, n in enumerate(notes):
        header, text = n['header'].strip(), n['text'].strip()
        if not header or not text or '\n' in header:
            raise RuntimeError('note %d: needs a one-line header and a text' % (i + 1))
        body = header + '\n' + text
        if n.get('ticket'):
            k = next((x for x in tickets if x.get('id') == n['ticket']), None)
            if k is None:
                raise RuntimeError('no such ticket: %s' % n['ticket'])
            action = 'unchanged' if has_header(k, header) else 'appended'
            if action == 'appended':
                k['text'] = (k.get('text') or '').rstrip() + '\n\n' + body
        else:
            ids = [a for a, v in assets.items() if n['asset'] in (a, v.get('name'))]
            if len(ids) != 1:
                raise RuntimeError('%d takes match %s' % (len(ids), n['asset']))
            k = next((x for x in tickets if x.get('assetId') == ids[0] and has_header(x, header)), None)
            action = 'unchanged' if k else 'added'
            if not k:
                clip = clip_of(doc, ids[0])
                if not clip:
                    raise RuntimeError('the take is not on the timeline: %s' % assets[ids[0]].get('name'))
                k = {'id': 'tkt_' + b36(now_ms) + ''.join(secrets.choice(B36) for _ in range(6)),
                     'assetId': ids[0], 'assetName': assets[ids[0]].get('name') or '', 'clipId': clip['id']}
                if n.get('atSec') is not None:
                    k['sourceTimeUs'] = int(round(n['atSec'] * 1e6))
                k.update(text=body, author=AUTHOR, createdAt=now_ms + i, status='open')
                tickets.append(k)
        out.append({'label': n.get('label') or header, 'action': action, 'ticket': k['id'],
                    'take': (assets.get(k['assetId']) or {}).get('name') or k.get('assetName')})
    return out


def changed(res):
    return any(r['action'] != 'unchanged' for r in res)


def rest(doc):
    """The document without what this script may touch."""
    return {k: v for k, v in doc.items() if k not in ('tickets', 'updatedAt')}


def write(project, notes, backup=None, dry=False):
    """Same care as set_ticket_status in sync_tickets.py: look first without the lock -> take the
    lock -> read the LATEST document -> change only the tickets (+ updatedAt) -> save -> read again
    and check that the tickets are exactly ours and the rest is identical -> ALWAYS release."""
    pid = project_id(project)
    q = '?id=' + urllib.parse.quote(pid)
    res = apply_notes(cloud_json('GET', '/api/project' + q), notes, int(time.time() * 1000))
    if dry or not changed(res):
        return res
    session = 'ses_dash' + secrets.token_hex(8)
    beat = {'session': session, 'name': 'Dashboard', 'input': 0, 'release': False, 'takeover': True}
    try:
        if cloud_json('POST', '/api/lock' + q, beat).get('role') != 'editor':
            raise RuntimeError('the editing lock was not given')
        doc = cloud_json('GET', '/api/project' + q)
        if doc.get('id') != pid or not isinstance(doc.get('tracks'), list) or not isinstance(doc.get('tickets') or [], list):
            raise RuntimeError('the project document does not look right, nothing was written')
        before = copy.deepcopy(doc)
        if backup:
            with open(backup, 'w', encoding='utf-8') as f:
                json.dump(before, f, ensure_ascii=False)
        now = int(time.time() * 1000)
        res = apply_notes(doc, notes, now)
        if not changed(res):
            return res
        doc['updatedAt'] = max(now, int(before.get('updatedAt') or 0) + 1)
        r = cloud_json('PUT', '/api/project' + q, doc, ['X-Editor-Session: ' + session])
        if not r.get('ok') or r.get('kept'):
            raise RuntimeError('the cloud did not take the save (%s)' % (r.get('kept') or r.get('error') or 'unknown'))
        after = cloud_json('GET', '/api/project' + q)
        if after.get('tickets') != doc['tickets']:
            raise RuntimeError('after the save the tickets in the cloud are not the ones that were sent')
        if rest(after) != rest(before):
            raise RuntimeError('after the save something besides the tickets is different. Check in the editor.')
        return res
    finally:
        try:
            cloud('POST', '/api/lock' + q, json.dumps(dict(beat, release=True, takeover=False)).encode())
        except Exception as e:  # noqa: BLE001
            print('the editing lock was not released: %s' % e, file=sys.stderr)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--spec', required=True)
    ap.add_argument('--project', default=PROJECT)
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--backup')
    ap.add_argument('--doc')
    ap.add_argument('--out')
    a = ap.parse_args()
    try:
        notes = json.load(open(a.spec, encoding='utf-8'))
        if a.doc:
            doc = json.load(open(a.doc, encoding='utf-8'))
            res = apply_notes(doc, notes, int(time.time() * 1000))
            if a.out:
                with open(a.out, 'w', encoding='utf-8') as f:
                    json.dump(doc, f, ensure_ascii=False)
        else:
            res = write(a.project, notes, a.backup, a.dry_run)
    except (RuntimeError, KeyError, ValueError, OSError) as e:
        print(json.dumps({'ok': False, 'error': str(e)}, ensure_ascii=False))
        return 1
    print(json.dumps({'ok': True, 'dryRun': a.dry_run, 'notes': res}, ensure_ascii=False, indent=1))
    return 0


if __name__ == '__main__':
    sys.exit(main())
