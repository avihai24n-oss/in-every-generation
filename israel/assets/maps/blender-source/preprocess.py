"""Build projected map geometry (Lambert conic) for the Blender scene -> geo.json"""
import json, math, sys
from shapely.geometry import shape, Polygon, MultiPolygon, LineString, MultiLineString, box, Point, mapping
from shapely.ops import unary_union, transform
from shapely.validation import make_valid

D = sys.argv[1]
OUT = sys.argv[2]

# ---- Lambert conformal conic ----
P1, P2, P0, L0 = map(math.radians, (36, 52, 43, 31))
n = math.log(math.cos(P1) / math.cos(P2)) / math.log(math.tan(math.pi/4 + P2/2) / math.tan(math.pi/4 + P1/2))
F = math.cos(P1) * math.tan(math.pi/4 + P1/2) ** n / n
R = 57.29578
rho0 = F / math.tan(math.pi/4 + P0/2) ** n

def proj(lon, lat):
    rho = F / math.tan(math.pi/4 + math.radians(lat)/2) ** n
    t = n * (math.radians(lon) - L0)
    return (R * rho * math.sin(t), R * (rho0 - rho * math.cos(t)))

def pgeom(g):
    return transform(lambda x, y, z=None: tuple(zip(*[proj(a, b) for a, b in zip(x, y)])) if hasattr(x, '__len__') else proj(x, y), g)

def projxy(x, y):
    import numpy as np
    xs, ys = [], []
    for a, b in zip(x, y):
        p = proj(a, b); xs.append(p[0]); ys.append(p[1])
    return xs, ys

def P(g):
    return make_valid(transform(projxy, g)).buffer(0) if g.geom_type in ('Polygon','MultiPolygon','GeometryCollection') else transform(projxy, g)

# frame (projected): fit lat 29.3..57 around lon 31
top = proj(31, 56.8)[1]; bot = proj(31, 28.6)[1]
H = top - bot; W = H * 16 / 9
cx = 0.0; cy = (top + bot) / 2
FRAME = (cx - W/2, cy - H/2, cx + W/2, cy + H/2)
fbox = box(*FRAME)
clipbox = fbox.buffer(4)
LLBOX = box(-12, 18, 75, 66)

def load(fn):
    return json.load(open(f"{D}/{fn}"))['features']

def ll_clip(g):
    g = make_valid(g)
    return g.intersection(LLBOX).segmentize(0.25)

def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    if isinstance(g, MultiPolygon): return list(g.geoms)
    if hasattr(g, 'geoms'):
        out = []
        for x in g.geoms: out += polys(x)
        return out
    return []

def lines(g):
    if g.is_empty: return []
    if isinstance(g, LineString): return [g]
    if isinstance(g, MultiLineString): return list(g.geoms)
    if hasattr(g, 'geoms'):
        out = []
        for x in g.geoms: out += lines(x)
        return out
    if isinstance(g, Polygon): return [LineString(g.exterior.coords)] + [LineString(i.coords) for i in g.interiors]
    return []

def poly_out(g, simp=0.02):
    out = []
    for p in polys(g):
        p = p.simplify(simp)
        if p.is_empty or p.area < 0.002: continue
        rings = [list(p.exterior.coords)] + [list(i.coords) for i in p.interiors if Polygon(i).area > 0.002]
        out.append([[(round(x, 4), round(y, 4)) for x, y in r] for r in rings])
    return out

def line_out(g, simp=0.015, minlen=0.05):
    out = []
    for l in lines(g):
        l = l.simplify(simp)
        if l.length < minlen: continue
        out.append([(round(x, 4), round(y, 4)) for x, y in l.coords])
    return out

# ---- land ----
land_ll = unary_union([ll_clip(shape(f['geometry'])) for f in load('land.geojson')])
lakes_ll = unary_union([ll_clip(shape(f['geometry'])) for f in load('lakes.geojson')
                        if f['properties'].get('name') in ('Caspian Sea', 'Lake Ladoga', 'Dead Sea', 'Sea of Galilee', 'Lake Van', 'Lake Onega', 'Lake Peipus', 'Lake Balaton', 'Lake Urmia', 'Lake Tuz')
                        or (f['properties'].get('scalerank', 9) <= 2)])
land = P(land_ll).intersection(clipbox)
lakes = P(lakes_ll).intersection(clipbox)
land = land.difference(lakes)

# ---- 1800 states ----
NAMES = {}
states = []
for f in load('world_1800.geojson'):
    g = ll_clip(shape(f['geometry']))
    if g.is_empty: continue
    g = P(g).intersection(clipbox)
    if g.is_empty: continue
    g = g.intersection(land)
    if g.area < 0.01: continue
    nm = f['properties'].get('NAME') or 'none'
    states.append((nm, g))

merged = {}
for nm, g in states:
    merged[nm] = unary_union([merged[nm], g]) if nm in merged else g

state_out = []
for nm, g in merged.items():
    solid = unary_union([Polygon(q.exterior) for q in polys(g)])
    band = solid.difference(solid.buffer(-0.28)).intersection(g) if nm != 'none' else Polygon()
    c = g.representative_point()
    state_out.append({'name': nm, 'fill': poly_out(g), 'band': poly_out(band, 0.01), 'area': g.area})

# borders = state boundaries inside land interior
inner = land.buffer(-0.06)
bl = unary_union([g.boundary for nm, g in merged.items()])
borders = bl.intersection(inner)

# coast + ripple lines
coast = land.boundary.intersection(clipbox)
ripples = []
sea = clipbox.difference(land)
for i, d in enumerate([0.16, 0.34, 0.56, 0.82]):
    r = land.buffer(d, quad_segs=4).boundary.intersection(sea)
    ripples.append(line_out(r, 0.02, 0.15 + 0.15 * i))

# rivers
rv = []
for f in load('rivers.geojson'):
    g = ll_clip(shape(f['geometry']))
    if g.is_empty: continue
    g = P(g).intersection(clipbox)
    rv += line_out(g, 0.02, 0.3)

# graticule
grat = []
for lon in range(-10, 80, 5):
    grat.append([proj(lon, la) for la in [x * 0.5 for x in range(30, 131)]])
for lat in range(20, 70, 5):
    grat.append([proj(lo, lat) for lo in [x * 0.5 for x in range(-30, 161)]])
grat = line_out(MultiLineString(grat).intersection(fbox), 0.005, 0.1)

# graticule edge labels (where lines meet frame)
glabels = []
for lon in range(-10, 80, 5):
    l = LineString([proj(lon, la) for la in [x * 0.5 for x in range(30, 131)]])
    ip = l.intersection(LineString([(FRAME[0], FRAME[1]), (FRAME[2], FRAME[1])]))
    if not ip.is_empty and ip.geom_type == 'Point': glabels.append({'t': f"{lon}°", 'x': ip.x, 'y': ip.y, 'side': 'b'})
    ip = l.intersection(LineString([(FRAME[0], FRAME[3]), (FRAME[2], FRAME[3])]))
    if not ip.is_empty and ip.geom_type == 'Point': glabels.append({'t': f"{lon}°", 'x': ip.x, 'y': ip.y, 'side': 't'})
for lat in range(20, 70, 5):
    l = LineString([proj(lo, lat) for lo in [x * 0.5 for x in range(-30, 161)]])
    for side, xx in (('l', FRAME[0]), ('r', FRAME[2])):
        ip = l.intersection(LineString([(xx, FRAME[1]), (xx, FRAME[3])]))
        if not ip.is_empty and ip.geom_type == 'Point': glabels.append({'t': f"{lat}°", 'x': ip.x, 'y': ip.y, 'side': side})

# ---- places ----
PL = {
    'shklov': (30.29, 54.21), 'mogilev': (30.33, 53.90), 'zhitomir': (28.66, 50.25), 'berdichev': (28.58, 49.90),
    'mohyliv': (27.79, 48.45), 'iasi': (27.60, 47.16), 'bucharest': (26.10, 44.43), 'ruse': (25.95, 43.85),
    'adrianople': (26.56, 41.68), 'constantinople': (28.97, 41.01), 'acre': (35.07, 32.93), 'haifa': (34.99, 32.82),
    'tiberias': (35.53, 32.79), 'safed': (35.50, 32.96), 'odessa': (30.73, 46.48), 'vilna': (25.28, 54.69),
    'jerusalem': (35.23, 31.78), 'kiev': (30.52, 50.45), 'minsk': (27.56, 53.90), 'smyrna': (27.14, 38.42),
    'rhodes': (28.22, 36.43), 'cyprus': (33.2, 35.0), 'alexandria': (29.92, 31.2), 'jaffa': (34.75, 32.05),
    'beirut': (35.5, 33.9), 'damascus': (36.3, 33.51), 'warsaw': (21.01, 52.23), 'vienna': (16.37, 48.21),
    'athens': (23.73, 37.98), 'salonika': (22.94, 40.64), 'cairo': (31.24, 30.04), 'aleppo': (37.16, 36.2),
}
places = {k: proj(*v) for k, v in PL.items()}

# route: land leg (wagons) Shklov -> Constantinople
land_leg_ll = [(30.29, 54.21), (30.0, 53.0), (29.4, 51.2), (28.9, 49.4), (28.4, 47.6), (27.9, 45.9), (27.3, 44.2),
               (26.9, 42.7), (27.3, 41.6), (28.2, 41.15), (28.97, 41.01)]
sea_leg_ll = [(28.97, 41.01), (28.3, 40.75), (27.4, 40.5), (26.6, 40.25), (26.15, 39.9), (25.9, 39.3), (26.0, 38.5),
              (26.5, 37.6), (27.3, 36.9), (28.1, 36.6), (29.0, 36.1), (30.2, 35.85), (31.4, 35.55), (31.85, 35.05),
              (32.2, 34.45), (32.9, 34.1), (33.7, 33.75), (34.3, 33.45), (34.75, 33.15), (35.04, 32.95)]

def smooth(pts, it=3):
    for _ in range(it):
        q = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            q.append((0.75*a[0]+0.25*b[0], 0.75*a[1]+0.25*b[1]))
            q.append((0.25*a[0]+0.75*b[0], 0.25*a[1]+0.75*b[1]))
        q.append(pts[-1]); pts = q
    return pts

land_leg = smooth([proj(*p) for p in land_leg_ll])
sea_leg = smooth([proj(*p) for p in sea_leg_ll])

# ---- Galilee inset (fine geometry, local equirect) ----
IN_LL = (34.55, 32.45, 35.85, 33.25)  # lon0 lat0 lon1 lat1
inll = box(*IN_LL).buffer(0.2)
kx = math.cos(math.radians(32.9))
def ip(lon, lat): return ((lon - IN_LL[0]) * kx, lat - IN_LL[1])
def IP(g): return transform(lambda x, y, z=None: ([ (a - IN_LL[0]) * kx for a in x], [b - IN_LL[1] for b in y]), g)
land10 = unary_union([make_valid(shape(f['geometry'])).buffer(0).intersection(inll) for f in load('land10.geojson')
                      if box(*shape(f['geometry']).bounds).intersects(inll)])
lk10 = unary_union([make_valid(shape(f['geometry'])).intersection(inll) for f in load('lakes10.geojson')
                    if f['properties'].get('name') in ('Sea of Galilee', 'Dead Sea')])
ibox = box(0, 0, (IN_LL[2]-IN_LL[0]) * kx, IN_LL[3]-IN_LL[1])
iland = IP(land10.difference(lk10)).intersection(ibox)
ilake = IP(lk10).intersection(ibox)
icoast = IP(land10.boundary).intersection(ibox)
irip = []
isea = ibox.difference(IP(land10))
for i, d in enumerate([0.025, 0.055, 0.09]):
    irip.append(line_out(IP(land10).buffer(d).boundary.intersection(isea), 0.002, 0.03))
ilakerip = [line_out(ilake.buffer(-d).boundary, 0.002, 0.02) for d in (0.012, 0.026)]
jordan = []
for f in load('rivers.geojson'):
    if f['properties'].get('name') == 'Jordan':
        g = IP(make_valid(shape(f['geometry'])).intersection(inll)).intersection(ibox).difference(ilake.buffer(0.005))
        jordan += line_out(g, 0.002, 0.01)
ipl = {k: ip(*PL[k]) for k in ('acre', 'haifa', 'tiberias', 'safed')}
gal_leg_ll = [(35.07, 32.93), (35.16, 32.90), (35.27, 32.86), (35.38, 32.82), (35.48, 32.80), (35.53, 32.79)]
gal2_ll = [(35.53, 32.79), (35.55, 32.84), (35.54, 32.90), (35.50, 32.96)]
sea_in_ll = [(34.6, 33.15), (34.85, 33.02), (35.0, 32.95), (35.05, 32.935)]

json.dump({
    'frame': FRAME,
    'land': poly_out(land, 0.01), 'lakes': poly_out(lakes, 0.01),
    'states': state_out, 'borders': line_out(borders, 0.01, 0.15),
    'coast': line_out(coast, 0.008, 0.06), 'ripples': ripples, 'rivers': rv,
    'sea': poly_out(clipbox.difference(land), 0.01),
    'seaband': poly_out(land.buffer(0.45, quad_segs=4).difference(land).intersection(clipbox), 0.01),
    'seaband2': poly_out(land.buffer(0.18, quad_segs=4).difference(land).intersection(clipbox), 0.01),
    'grat': grat, 'glabels': glabels, 'places': places,
    'land_leg': land_leg, 'sea_leg': sea_leg,
    'inset': {'size': ((IN_LL[2]-IN_LL[0]) * kx, IN_LL[3]-IN_LL[1]),
              'land': poly_out(iland, 0.0008), 'lake': poly_out(ilake, 0.0008), 'coast': line_out(icoast, 0.0008, 0.005),
              'rip': irip, 'lakerip': ilakerip, 'jordan': jordan, 'places': ipl,
              'leg': smooth([ip(*p) for p in gal_leg_ll], 2), 'leg2': smooth([ip(*p) for p in gal2_ll], 2),
              'sea': smooth([ip(*p) for p in sea_in_ll], 2)},
    'lonlat_frame_note': [proj(31, 56.8), proj(31, 28.6)],
}, open(OUT, 'w'))
print('frame', FRAME, 'states', [(s['name'], round(s['area'])) for s in state_out])
