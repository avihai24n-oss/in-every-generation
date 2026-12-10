"""Blender: antique map of the Perushim journey 1808-1809. Run: blender -b -P build.py -- <dir> <out.png> [res%]"""
import bpy, json, math, sys, re
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
D, OUT = argv[0], argv[1]
RES = int(argv[2]) if len(argv) > 2 else 100
G = json.load(open(f'{D}/geo.json'))
IC = json.load(open(f'{D}/icons.json'))
X0, Y0, X1, Y1 = G['frame']
W, H = X1 - X0, Y1 - Y0
CX, CY = (X0 + X1) / 2, (Y0 + Y1) / 2

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

FONT = bpy.data.fonts.load(f'{D}/peninim.ttf')
FONTB = bpy.data.fonts.load(f'{D}/peninim-bold.ttf')
FONTI = bpy.data.fonts.load(f'{D}/peninim-italic.ttf')
FONTL = bpy.data.fonts.load('/System/Library/Fonts/Supplemental/Times New Roman Italic.ttf')

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1,)

INK = '#3a2615'
RED = '#8e2418'

_mats = {}
def mat(color, alpha=1.0, noise=0.0, nscale=0.35):
    key = (color, round(alpha, 3), noise, nscale)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new(f'm{len(_mats)}')
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = lin(color)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2])
    if noise > 0:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = nscale; nz.inputs['Detail'].default_value = 6
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.3; mr.inputs['From Max'].default_value = 0.7
        mr.inputs['To Min'].default_value = alpha * (1 - noise); mr.inputs['To Max'].default_value = min(1, alpha * (1 + noise))
        nt.links.new(nz.outputs['Fac'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], mix.inputs[0])
    else:
        mix.inputs[0].default_value = alpha
    nt.links.new(mix.outputs[0], out.inputs[0])
    _mats[key] = m
    return m

def link(ob):
    sc.collection.objects.link(ob); return ob

def fill(name, polys, z, m, tf=None):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for poly in polys:
        for ring in poly:
            pts = ring[:-1] if ring[0] == ring[-1] else ring
            if len(pts) < 3: continue
            sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
            for p, (x, y) in zip(sp.points, pts):
                if tf: x, y = tf(x, y)
                p.co = (x, y, 0, 1)
            sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new(name, cu)); ob.location.z = z; cu.materials.append(m)
    return ob

def lines(name, ls, z, w, m, tf=None, cyclic=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = w / 2; cu.bevel_resolution = 1; cu.fill_mode = 'FULL'
    for l in ls:
        if len(l) < 2: continue
        sp = cu.splines.new('POLY'); sp.points.add(len(l) - 1)
        for p, (x, y) in zip(sp.points, l):
            if tf: x, y = tf(x, y)
            p.co = (x, y, 0, 1)
        sp.use_cyclic_u = cyclic
    ob = link(bpy.data.objects.new(name, cu)); ob.location.z = z; ob.scale.z = 0.001; cu.materials.append(m)
    return ob

def dashes(l, on, off):
    out, cur, d, state = [], [l[0]], 0.0, True
    lim = on
    for a, b in zip(l, l[1:]):
        seg = math.dist(a, b); pos = 0.0; pa = a
        while seg - pos > lim - d:
            t = (pos + lim - d) / seg
            pt = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            if state: cur.append(pt); out.append(cur)
            cur = [pt]; pos += lim - d; d = 0; state = not state; lim = on if state else off
        d += seg - pos
        if state: cur.append(b)
        else: cur = [b]
    if state and len(cur) > 1: out.append(cur)
    return out

def circle(cx, cy, r, n=48):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]

def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]

def heb(s):
    """visual order for Blender (no bidi): reverse, keep LTR runs (digits/latin) in order."""
    r = s[::-1]
    r = re.sub(r"[0-9A-Za-z°.,:–\-]*[0-9A-Za-z][0-9A-Za-z°.,:–\-]*", lambda m: m.group(0)[::-1], r)
    mirror = {'(': ')', ')': '('}
    return ''.join(mirror.get(c, c) for c in r)

def text(t, x, y, size, color=INK, font=None, align='CENTER', z=0.3, rot=0, space=1.0, alpha=1.0, hebrew=True, valign='CENTER', lsp=1.0):
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body = '\n'.join(heb(l) for l in t.split('\n')) if hebrew else t
    cu.font = font or FONT; cu.size = size; cu.align_x = align; cu.align_y = valign
    cu.space_character = space; cu.space_line = lsp
    ob = link(bpy.data.objects.new('t', cu)); ob.location = (x, y, z); ob.rotation_euler.z = math.radians(rot)
    cu.materials.append(mat(color, alpha))
    return ob

# ---------------- parchment ----------------
M = 1.15  # outer margin
def parchment():
    m = bpy.data.materials.new('parch'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    out = N('ShaderNodeOutputMaterial'); em = N('ShaderNodeEmission')
    tc = N('ShaderNodeTexCoord')
    n1 = N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 0.08; n1.inputs['Detail'].default_value = 8; n1.inputs['Roughness'].default_value = 0.6
    n2 = N('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1.6; n2.inputs['Detail'].default_value = 12; n2.inputs['Roughness'].default_value = 0.7
    n3 = N('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value = 0.045; n3.inputs['Detail'].default_value = 3
    for n in (n1, n2, n3): L(tc.outputs['Object'], n.inputs['Vector'])
    r1 = N('ShaderNodeValToRGB'); e = r1.color_ramp.elements
    e[0].position = 0.3; e[0].color = lin('#d9c39a'); e[1].position = 0.72; e[1].color = lin('#f1e4c6')
    L(n1.outputs['Fac'], r1.inputs['Fac'])
    # fine grain
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 0.35
    r2 = N('ShaderNodeValToRGB'); e = r2.color_ramp.elements
    e[0].position = 0.35; e[0].color = lin('#d6c4a2'); e[1].position = 0.65; e[1].color = (1, 1, 1, 1)
    L(n2.outputs['Fac'], r2.inputs['Fac'])
    L(r1.outputs['Color'], mx.inputs['A']); L(r2.outputs['Color'], mx.inputs['B'])
    # stains
    r3 = N('ShaderNodeValToRGB'); e = r3.color_ramp.elements
    e[0].position = 0.62; e[0].color = (1, 1, 1, 1); e[1].position = 0.75; e[1].color = lin('#c9a874')
    L(n3.outputs['Fac'], r3.inputs['Fac'])
    mx2 = N('ShaderNodeMix'); mx2.data_type = 'RGBA'; mx2.blend_type = 'MULTIPLY'; mx2.inputs['Factor'].default_value = 0.45
    L(mx.outputs['Result'], mx2.inputs['A']); L(r3.outputs['Color'], mx2.inputs['B'])
    # vignette: distance from center, normalised
    sep = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sep.inputs[0])
    ax = N('ShaderNodeMath'); ax.operation = 'ABSOLUTE'; L(sep.outputs['X'], ax.inputs[0])
    ay = N('ShaderNodeMath'); ay.operation = 'ABSOLUTE'; L(sep.outputs['Y'], ay.inputs[0])
    dx = N('ShaderNodeMath'); dx.operation = 'DIVIDE'; L(ax.outputs[0], dx.inputs[0]); dx.inputs[1].default_value = W / 2 + M
    dy = N('ShaderNodeMath'); dy.operation = 'DIVIDE'; L(ay.outputs[0], dy.inputs[0]); dy.inputs[1].default_value = H / 2 + M
    p1 = N('ShaderNodeMath'); p1.operation = 'POWER'; L(dx.outputs[0], p1.inputs[0]); p1.inputs[1].default_value = 5
    p2 = N('ShaderNodeMath'); p2.operation = 'POWER'; L(dy.outputs[0], p2.inputs[0]); p2.inputs[1].default_value = 5
    ad = N('ShaderNodeMath'); ad.operation = 'ADD'; L(p1.outputs[0], ad.inputs[0]); L(p2.outputs[0], ad.inputs[1])
    vr = N('ShaderNodeValToRGB'); e = vr.color_ramp.elements
    e[0].position = 0.35; e[0].color = (1, 1, 1, 1); e[1].position = 1.6; e[1].color = lin('#8a6238')
    L(ad.outputs[0], vr.inputs['Fac'])
    mx3 = N('ShaderNodeMix'); mx3.data_type = 'RGBA'; mx3.blend_type = 'MULTIPLY'; mx3.inputs['Factor'].default_value = 1.0
    L(mx2.outputs['Result'], mx3.inputs['A']); L(vr.outputs['Color'], mx3.inputs['B'])
    L(mx3.outputs['Result'], em.inputs['Color']); L(em.outputs[0], out.inputs[0])
    return m

PARCH = parchment()
bpy.ops.mesh.primitive_plane_add(size=1, location=(CX, CY, 0))
pl = bpy.context.object; pl.scale = (W + 2 * M + 0.5, H + 2 * M + 0.5, 1)
bpy.ops.object.transform_apply(scale=True); pl.location = (0, 0, 0)
for v in pl.data.vertices: v.co.x += CX; v.co.y += CY
pl.data.materials.append(PARCH)

# ---------------- geography ----------------
SEA = '#6f8f8a'
fill('sea', G['sea'], 0.009, mat(SEA, 0.13, 0.35, 0.2))
fill('seaband', G['seaband'], 0.010, mat(SEA, 0.16, 0.4, 0.5))
fill('seaband2', G['seaband2'], 0.011, mat(SEA, 0.16, 0.4, 0.5))
fill('land', G['land'], 0.012, mat('#f4e8cc', 0.35, 0.5, 0.25))

COL = {'Russian Empire': '#7f9a5c', 'Ottoman Empire': '#c9785a', 'Austrian Empire': '#d6aa4c', 'Prussia': '#7b8fb0',
       'Persia': '#a27c9b', 'Sweden': '#93a7b9', 'France': '#9fae7a', 'central Asian khanates': '#c2a070', 'Afghanistan': '#b59a6a',
       'Kingdom of the Two Sicilies': '#c49a6c', 'Spain': '#b99a5c', 'Nejd': '#c8aa7a', 'Algiers': '#bfa27a', 'Tunis': '#bfa27a',
       'Tripolitania': '#c9785a', 'Cyrenaica': '#c9785a', 'Morocco': '#bfa27a', 'Oman': '#c8aa7a', 'Denmark-Norway': '#93a7b9'}
for st in G['states']:
    if st['name'] == 'none': continue
    c = COL.get(st['name'], '#b8a27a')
    big = st['name'] in ('Russian Empire', 'Ottoman Empire', 'Austrian Empire', 'Prussia', 'Persia', 'Tripolitania', 'Cyrenaica')
    fill('f_' + st['name'], st['fill'], 0.02, mat(c, 0.20 if big else 0.13, 0.5, 0.3))
    if big:
        fill('b_' + st['name'], st['band'], 0.025, mat(c, 0.42, 0.45, 0.8))
fill('lakes', G['lakes'], 0.03, mat(SEA, 0.25, 0.3))

for i, rp in enumerate(G['ripples']):
    lines(f'rip{i}', rp, 0.035, 0.014, mat(INK, 0.38 - i * 0.07))
lines('rivers', G['rivers'], 0.04, 0.028, mat('#3d5560', 0.75))
lines('coast', G['coast'], 0.045, 0.034, mat(INK, 0.95))
lines('grat', G['grat'], 0.05, 0.012, mat(INK, 0.28))
bd = []
for l in G['borders']: bd += dashes(l, 0.16, 0.09)
lines('borders', bd, 0.055, 0.03, mat('#5b2a1c', 0.8))

# ---------------- route ----------------
P = G['places']
land_leg, sea_leg = G['land_leg'], G['sea_leg']
lines('route_halo', [land_leg, sea_leg], 0.07, 0.26, mat('#f3e7c9', 0.55))
lines('route_land', [land_leg], 0.075, 0.13, mat(RED))
lines('route_sea', dashes(sea_leg, 0.36, 0.2), 0.075, 0.12, mat(RED))

def arrow(pts, at, z=0.08, s=0.32):
    # arrowhead on polyline at fraction 'at' of points
    i = int(len(pts) * at); a, b = Vector(pts[i - 2]), Vector(pts[i + 2])
    d = (b - a).normalized(); nrm = Vector((-d.y, d.x)); c = Vector(pts[i])
    tri = [c + d * s, c - d * s * 0.6 + nrm * s * 0.55, c - d * s * 0.25, c - d * s * 0.6 - nrm * s * 0.55]
    fill('arrow', [[[tuple(v) for v in tri] + [tuple(tri[0])]]], z, mat(RED))

for f in (0.22, 0.5, 0.78): arrow(land_leg, f)
for f in (0.3, 0.72): arrow(sea_leg, f)

def marker(x, y, kind, z=0.09):
    if kind == 'stop':
        fill('mk', [[circle(x, y, 0.3)]], z, mat('#f3e7c9'))
        lines('mk', [circle(x, y, 0.3)], z + 0.001, 0.05, mat(RED))
        fill('mk', [[circle(x, y, 0.15)]], z + 0.002, mat(RED))
    elif kind == 'start':
        fill('mk', [[circle(x, y, 0.38)]], z, mat('#f3e7c9'))
        lines('mk', [circle(x, y, 0.38), circle(x, y, 0.26)], z + 0.001, 0.05, mat(RED))
        fill('mk', [[circle(x, y, 0.14)]], z + 0.002, mat(RED))
    else:  # town
        fill('mk', [[circle(x, y, 0.11)]], z, mat('#f3e7c9'))
        lines('mk', [circle(x, y, 0.11, 24)], z + 0.001, 0.035, mat(INK))
        fill('mk', [[circle(x, y, 0.045, 16)]], z + 0.002, mat(INK))

# reference towns
TOWNS = {'vilna': ('וילנה', -0.0, 0.33), 'warsaw': ('ורשה', 0, 0.33), 'vienna': ('וינה', 0, 0.33), 'kiev': ('קייב', 0, 0.33),
         'odessa': ('אודסה', 0.55, -0.1), 'athens': ('אתונה', 0, -0.35), 'smyrna': ('איזמיר', 0.75, 0), 'cairo': ('קהיר', 0, -0.35),
         'damascus': ('דמשק', 0.6, 0.1), 'jerusalem': ('ירושלים', 0.85, -0.05), 'minsk': ('מינסק', 0, 0.33), 'alexandria': ('אלכסנדריה', -0.2, -0.35), 'salonika': ('שאלוניקי', 0, 0.33)}
for k, (nm, dx, dy) in TOWNS.items():
    x, y = P[k]; marker(x, y, 'town')
    text(nm, x + dx, y + dy, 0.36, alpha=0.9)

sx, sy = P['shklov']; marker(sx, sy, 'start')
text('שקלוב', sx + 0.55, sy + 0.42, 0.62, RED, FONTB, align='LEFT')
text('היציאה, 1808', sx + 0.58, sy - 0.18, 0.36, RED, FONTI, align='LEFT')
cx_, cy_ = P['constantinople']; marker(cx_, cy_, 'stop')
text('קושטא', cx_ + 0.45, cy_ + 0.42, 0.58, RED, FONTB, align='LEFT')
text('עולים על ספינה', cx_ + 0.48, cy_ - 0.12, 0.34, RED, FONTI, align='LEFT')
ax_, ay_ = P['acre']; marker(ax_, ay_, 'stop')
text('עכו', ax_ - 0.5, ay_ + 0.05, 0.52, RED, FONTB, align='RIGHT')
# Galilee box on main map
gb = 0.55
lines('galbox', [rect(ax_ - 0.15, ay_ - 0.42, ax_ + 0.85, ay_ + 0.42)], 0.1, 0.035, mat(INK, 0.9))
vx, vy = P['vilna']
text('עירו של הגר״א', vx, vy - 0.33, 0.3, INK, FONTI, alpha=0.85)

# ---------------- labels ----------------
def big(t, ll, size, rot=0, space=1.25, color='#4a2f1a', alpha=0.62, font=None):
    x, y = ll; text(t, x, y, size, color, font or FONTB, rot=rot, space=space, alpha=alpha, z=0.065)

def at(lon, lat):
    # same projection as preprocess (LCC)
    P1, P2, P0, L0 = map(math.radians, (36, 52, 43, 31))
    n = math.log(math.cos(P1) / math.cos(P2)) / math.log(math.tan(math.pi/4 + P2/2) / math.tan(math.pi/4 + P1/2))
    F = math.cos(P1) * math.tan(math.pi/4 + P1/2) ** n / n; R = 57.29578
    r0 = F / math.tan(math.pi/4 + P0/2) ** n
    rho = F / math.tan(math.pi/4 + math.radians(lat)/2) ** n; t = n * (math.radians(lon) - L0)
    return (R * rho * math.sin(t), R * (r0 - rho * math.cos(t)))

big('האימפריה הרוסית', at(45.5, 51.0), 1.25, rot=-10, space=1.45)
big('האימפריה העות׳מאנית', at(37.6, 39.4), 1.05, rot=-2, space=1.35)
big('האימפריה האוסטרית', at(18.8, 47.0), 0.68, rot=5, space=1.2)
big('פרוסיה', at(20.5, 53.6), 0.62, space=1.3)
big('פרס', at(53, 33.5), 0.9, space=1.6)
big('מולדביה', at(26.6, 46.5), 0.34, rot=-25, space=1.1, font=FONTI, alpha=0.7)
big('ולאכיה', at(24.6, 44.7), 0.34, rot=-5, space=1.1, font=FONTI, alpha=0.7)
big('מצרים', at(28.5, 29.6), 0.6, space=1.3)
big('ארם נהריים', at(42.5, 35.2), 0.45, rot=-10, space=1.2, font=FONTI, alpha=0.55)
for t, ll, s, r in (('הים השחור', (34.3, 43.4), 0.72, -4), ('הים התיכון', (21.5, 34.3), 0.85, 0), ('הים האגאי', (25.0, 37.7), 0.42, -70),
                     ('הים הכספי', (50.8, 41.0), 0.55, -60), ('הים הבלטי', (18.6, 56.0), 0.55, 20)):
    x, y = at(*ll); text(t, x, y, s, '#2f4a52', FONTI, rot=r, space=1.4, alpha=0.8, z=0.065)

# graticule labels
for gl in G['glabels']:
    off = {'b': (0, -0.42), 't': (0, 0.42), 'l': (-0.48, 0), 'r': (0.48, 0)}[gl['side']]
    text(gl['t'], gl['x'] + off[0], gl['y'] + off[1], 0.3, INK, FONTL, hebrew=False, z=0.3, alpha=0.85)

# ---------------- frame ----------------
fr = []
lines('frame', [rect(X0, Y0, X1, Y1)], 0.25, 0.05, mat(INK))
lines('frame', [rect(X0 - 0.75, Y0 - 0.75, X1 + 0.75, Y1 + 0.75)], 0.25, 0.08, mat(INK))
lines('frame', [rect(X0 - 0.88, Y0 - 0.88, X1 + 0.88, Y1 + 0.88)], 0.25, 0.025, mat(INK))
# outer area beyond frame: opaque parchment strip (hides map spill)
outer = [rect(X0 - 3, Y0 - 3, X1 + 3, Y1 + 3), rect(X0, Y0, X1, Y1)]
ob = fill('outer', [outer], 0.2, PARCH)

# ---------------- panels ----------------
PANEL = mat('#efe1bf', 0.97, 0.06, 0.2)

def panel(x0, y0, x1, y1, z=0.4):
    fill('panel', [[rect(x0, y0, x1, y1)]], z, PANEL)
    lines('panel', [rect(x0, y0, x1, y1)], z + 0.01, 0.06, mat(INK))
    lines('panel', [rect(x0 + 0.13, y0 + 0.13, x1 - 0.13, y1 - 0.13)], z + 0.01, 0.022, mat(INK))
    # corner ornaments
    for cx, cy in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
        fill('orn', [[circle(cx, cy, 0.12, 4)]], z + 0.02, mat(INK))

def icon(name, cx, cy, s, z, color=INK):
    tf = lambda x, y: (cx + x * s, cy + y * s)
    return fill('icon_' + name, IC[name], z, mat(color), tf)

def medallion(name, cx, cy, r, z=0.42, caption=None, lead=None):
    if lead: lines('lead', [[lead, (cx, cy)]], 0.085, 0.03, mat(INK, 0.8))
    fill('med', [[circle(cx, cy, r, 96)]], z, PANEL)
    lines('med', [circle(cx, cy, r, 96)], z + 0.01, 0.06, mat(INK))
    lines('med', [circle(cx, cy, r - 0.12, 96)], z + 0.01, 0.022, mat(INK))
    icon(name, cx, cy + 0.02, r * 0.68, z + 0.02)
    if caption:
        tx, ty = cx, cy - r - 0.35
        cw = 0.2 * len(caption) + 0.5
        fill('cap', [[rect(tx - cw / 2, ty - 0.27, tx + cw / 2, ty + 0.25)]], z, PANEL)
        lines('cap', [rect(tx - cw / 2, ty - 0.27, tx + cw / 2, ty + 0.25)], z + 0.01, 0.025, mat(INK))
        text(caption, tx, ty - 0.02, 0.36, RED, FONTB, z=z + 0.02)

# wagon medallion: west of the overland leg (Galicia)
i = int(len(land_leg) * 0.42); lx, ly = land_leg[i]
medallion('wagon', lx + 4.6, ly + 1.5, 1.25, caption='ביבשה: בעגלות סוסים', lead=(lx, ly))
# ship medallion: south of the sea leg
i = int(len(sea_leg) * 0.62); lx, ly = sea_leg[i]
medallion('ship', lx - 0.3, ly - 2.65, 1.25, caption='בים: בספינת מפרש', lead=(lx, ly))

# ---------------- title cartouche ----------------
tx0, ty1 = X0 + 0.7, Y1 - 0.7
tx1, ty0 = tx0 + 13.2, ty1 - 4.6
panel(tx0, ty0, tx1, ty1)
tcx = (tx0 + tx1) / 2
text('דרכם של תלמידי הגר״א', tcx, ty1 - 1.25, 1.35, INK, FONTB, z=0.45)
text('לארץ ישראל', tcx, ty1 - 2.45, 1.0, RED, FONTB, z=0.45, space=1.15)
lines('rule', [[(tcx - 4.5, ty1 - 3.15), (tcx + 4.5, ty1 - 3.15)]], 0.45, 0.03, mat(INK))
fill('rule_d', [[circle(tcx, ty1 - 3.15, 0.1, 4)]], 0.451, mat(INK))
text('משקלוב שבליטא לצפת שבגליל, 1808–1809', tcx, ty1 - 3.75, 0.5, INK, FONTI, z=0.45)

# ---------------- legend ----------------
lx0, ly0 = X0 + 0.7, Y0 + 0.7
lx1, ly1 = lx0 + 10.6, ly0 + 6.9
panel(lx0, ly0, lx1, ly1)
text('מקרא', (lx0 + lx1) / 2, ly1 - 0.75, 0.72, INK, FONTB, z=0.45, space=1.3)
rows = [('line', 'ביבשה, בעגלות סוסים (משוער)'), ('dash', 'בים, בספינת מפרש (משוער)'), ('dot', 'בגליל, ברגל ועל חמורים'),
        ('stop', 'מקום שבו עצרו או שהו'), ('town', 'עיר אחרת (להתמצאות)'), ('border', 'גבול מדיני, בקירוב לשנת 1800')]
yy = ly1 - 1.55
for kind, label in rows:
    sx0, sx1 = lx1 - 2.6, lx1 - 0.7
    if kind == 'line': lines('lg', [[(sx0, yy), (sx1, yy)]], 0.45, 0.1, mat(RED))
    elif kind == 'dash': lines('lg', dashes([(sx0, yy), (sx1, yy)], 0.32, 0.18), 0.45, 0.09, mat(RED))
    elif kind == 'dot':
        for k in range(6): fill('lg', [[circle(sx0 + 0.1 + k * 0.34, yy, 0.06, 16)]], 0.45, mat(RED))
    elif kind == 'stop': marker((sx0 + sx1) / 2, yy, 'stop', 0.45)
    elif kind == 'town': marker((sx0 + sx1) / 2, yy, 'town', 0.45)
    elif kind == 'border': lines('lg', dashes([(sx0, yy), (sx1, yy)], 0.16, 0.09), 0.45, 0.03, mat('#5b2a1c'))
    text(label, sx0 - 0.45, yy - 0.02, 0.42, INK, FONT, align='RIGHT', z=0.45)
    yy -= 0.86

# ---------------- compass rose ----------------
def compass(cx, cy, r, z=0.3):
    lines('cr', [circle(cx, cy, r * 0.72, 96), circle(cx, cy, r * 0.66, 96)], z, 0.025, mat(INK, 0.9))
    for k in range(32):
        a = k * math.pi / 16
        l = r * 0.72 if k % 2 == 0 else r * 0.69
        lines('crt', [[(cx + r * 0.66 * math.cos(a), cy + r * 0.66 * math.sin(a)), (cx + l * math.cos(a), cy + l * math.sin(a))]], z, 0.02, mat(INK, 0.9))
    for k in range(8):
        a = math.pi / 2 - k * math.pi / 4
        L = r if k % 2 == 0 else r * 0.62; w = r * 0.13 if k % 2 == 0 else r * 0.1
        tip = (cx + L * math.cos(a), cy + L * math.sin(a))
        sl = (cx + w * math.cos(a + math.pi / 2), cy + w * math.sin(a + math.pi / 2))
        sr = (cx + w * math.cos(a - math.pi / 2), cy + w * math.sin(a - math.pi / 2))
        zz = z + (0.002 if k % 2 == 0 else 0.001)
        fill('cr', [[[(cx, cy), tip, sl, (cx, cy)]]], zz, mat(INK))
        fill('cr', [[[(cx, cy), sr, tip, (cx, cy)]]], zz, mat('#f3e7c9'))
        lines('cr', [[(cx, cy), tip, sr, (cx, cy)]], zz + 0.0005, 0.018, mat(INK))
    fill('crc', [[circle(cx, cy, r * 0.06, 24)]], z + 0.003, mat(RED))
    text('צ', cx, cy + r + 0.35, 0.55, INK, FONTB, z=z)

ccx, ccy = at(63.5, 48.5)
compass(ccx, ccy, 2.1)

# ---------------- Galilee inset ----------------
I = G['inset']; iw, ih = I['size']
S = 8.4
bw, bh = iw * S, ih * S
ix1, iy0 = X1 - 0.7, Y0 + 0.7
ix0, iy1 = ix1 - bw - 0.6, iy0 + bh + 1.5
panel(ix0, iy0, ix1, iy1, z=0.5)
ox, oy = ix0 + 0.3, iy0 + 0.3
tf = lambda x, y: (ox + x * S, oy + y * S)
Z = 0.52
fill('i_land', I['land'], Z, mat('#f4e8cc', 0.55, 0.4, 0.6), tf)
fill('i_land2', I['land'], Z + 0.001, mat('#c9785a', 0.14, 0.4, 0.6), tf)
fill('i_lake', I['lake'], Z + 0.002, mat(SEA, 0.35, 0.3), tf)
for k, rp in enumerate(I['rip']): lines('i_rip', rp, Z + 0.003, 0.016, mat(INK, 0.35 - k * 0.08), tf)
for k, rp in enumerate(I['lakerip']): lines('i_lr', rp, Z + 0.003, 0.014, mat(INK, 0.3), tf)
lines('i_jordan', I['jordan'], Z + 0.004, 0.03, mat('#3d5560', 0.8), tf)
lines('i_coast', I['coast'], Z + 0.005, 0.035, mat(INK), tf)
lines('i_coast', I['lake'][0] if I['lake'] else [], Z + 0.005, 0.03, mat(INK), tf, cyclic=True)
lines('i_frame', [rect(ox, oy, ox + bw, oy + bh)], Z + 0.006, 0.035, mat(INK))
lines('i_sea', dashes([tf(*p) for p in I['sea']], 0.32, 0.18), Z + 0.008, 0.09, mat(RED))
walk = [tf(*p) for p in I['leg']] + [tf(*p) for p in I['leg2']][1:]
# dotted path
tot, acc, last = 0, 0, walk[0]; dots = [walk[0]]
for a, b in zip(walk, walk[1:]):
    seg = math.dist(a, b); pos = 0
    while seg - pos >= 0.34 - acc:
        pos += 0.34 - acc; acc = 0; t = pos / seg
        dots.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    acc += seg - pos
for d in dots: fill('dot', [[circle(d[0], d[1], 0.075, 16)]], Z + 0.008, mat(RED))
IPL = {k: tf(*v) for k, v in I['places'].items()}
for k in ('haifa', 'acre', 'tiberias', 'safed'):
    x, y = IPL[k]; marker(x, y, 'stop' if k != 'haifa' else 'town', Z + 0.01)
x, y = IPL['acre']; text('עכו', x + 0.42, y + 0.38, 0.48, RED, FONTB, align='LEFT', z=Z + 0.02)
x, y = IPL['haifa']; text('חיפה', x - 0.3, y - 0.18, 0.4, INK, FONTB, align='RIGHT', z=Z + 0.02)
x, y = IPL['tiberias']; text('טבריה', x + 0.95, y + 0.05, 0.48, RED, FONTB, align='LEFT', z=Z + 0.02)
text('שהו כחודשיים', x + 0.98, y - 0.4, 0.32, RED, FONTI, align='LEFT', z=Z + 0.02)
x, y = IPL['safed']; text('צפת', x + 0.45, y + 0.15, 0.6, RED, FONTB, align='LEFT', z=Z + 0.02)
text('כאן התיישבו', x + 0.48, y - 0.3, 0.32, RED, FONTI, align='LEFT', z=Z + 0.02)
lk = I['lake'][0][0] if I['lake'] else [(0, 0)]
lcx = sum(p[0] for p in lk) / len(lk); lcy = sum(p[1] for p in lk) / len(lk)
lminy = min(p[1] for p in lk); x, y = tf(lcx, lminy); text('ים כנרת', x, y - 0.3, 0.3, '#2f4a52', FONTI, z=Z + 0.02)
text('הגליל', (ix0 + ix1) / 2, iy1 - 0.65, 0.68, INK, FONTB, z=Z + 0.02, space=1.3)
text('הים התיכון', ox + 1.75, oy + 3.45, 0.34, '#2f4a52', FONTI, z=Z + 0.02, space=1.3)
# walking icon inside inset
wcx, wcy = ox + 1.55, oy + 1.7
fill('wbg', [[circle(wcx, wcy, 1.0, 96)]], Z + 0.012, PANEL)
lines('wbg', [circle(wcx, wcy, 1.0, 96), circle(wcx, wcy, 0.9, 96)], Z + 0.013, 0.03, mat(INK))
icon('walk', wcx, wcy + 0.02, 0.7, Z + 0.014)
text('ברגל ועל חמורים', wcx, wcy - 1.28, 0.32, RED, FONTB, z=Z + 0.02)
# leader from main-map box to inset
lines('lead2', [[(ax_ + 0.85, ay_ - 0.2), (ix0, iy1 - 1.0)]], 0.09, 0.03, mat(INK, 0.75))

# ---------------- camera / render ----------------
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = W + 2 * M
co = link(bpy.data.objects.new('cam', cam)); co.location = (CX, CY, 50); sc.camera = co
r = sc.render
r.resolution_x, r.resolution_y = 3840, int(3840 * (H + 2 * M) / (W + 2 * M))
r.resolution_percentage = RES
r.engine = 'CYCLES'
sc.cycles.samples = 48; sc.cycles.use_denoising = False
sc.cycles.transparent_max_bounces = 128; sc.cycles.max_bounces = 0
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e:
    print('GPU fail', e)
world = bpy.data.worlds.new('w'); sc.world = world
r.filepath = OUT
r.image_settings.file_format = 'PNG'
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.png', '.blend'))
bpy.ops.render.render(write_still=True)
print('DONE', OUT, r.resolution_x, r.resolution_y)
