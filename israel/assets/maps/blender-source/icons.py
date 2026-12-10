"""Silhouette icons (ink) built from shapely primitives -> icons.json + preview svg"""
import json, math, sys
from shapely.geometry import Point, Polygon, LineString, box, MultiPolygon
from shapely.affinity import rotate, scale, translate
from shapely.ops import unary_union

def ell(cx, cy, rx, ry, ang=0):
    e = scale(Point(0, 0).buffer(1, 48), rx, ry)
    return translate(rotate(e, ang, origin=(0, 0)), cx, cy)

def stroke(pts, w, cap=1):
    return LineString(pts).buffer(w / 2, cap_style=cap, join_style=1)

def bez(p0, p1, p2, n=24):
    return [((1-t)**2*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0], (1-t)**2*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]) for t in [i/n for i in range(n+1)]]

def leg(x0, y0, x1, y1, w=0.045):
    # slightly bent leg with hoof
    mx, my = (x0+x1)/2 + 0.02, (y0+y1)/2
    return unary_union([stroke([(x0, y0), (mx, my), (x1, y1)], w, 2), ell(x1+0.012, y1+0.01, 0.03, 0.018)])

def quadruped(x, y, s=1.0, ears=0.06, donkey=False, tail_dir=-1):
    parts = []
    bx, by = x, y + 0.48*s
    parts.append(ell(bx, by, 0.32*s, 0.14*s))
    parts.append(ell(bx+0.2*s, by+0.02*s, 0.13*s, 0.13*s))   # chest
    parts.append(ell(bx-0.2*s, by+0.01*s, 0.13*s, 0.12*s))   # rump
    # neck
    parts.append(Polygon([(bx+0.18*s, by+0.08*s), (bx+0.3*s, by-0.04*s), (bx+0.46*s, by+0.3*s), (bx+0.36*s, by+0.38*s)]))
    # head
    parts.append(ell(bx+0.47*s, by+0.3*s, 0.15*s, 0.065*s, -38))
    # ears
    eh = ears * s
    parts.append(Polygon([(bx+0.37*s, by+0.38*s), (bx+0.40*s, by+0.37*s), (bx+0.36*s, by+0.38*s+eh)]))
    parts.append(Polygon([(bx+0.40*s, by+0.36*s), (bx+0.43*s, by+0.35*s), (bx+0.41*s, by+0.36*s+eh*0.95)]))
    if not donkey:  # mane
        parts.append(stroke([(bx+0.36*s, by+0.37*s), (bx+0.25*s, by+0.14*s), (bx+0.16*s, by+0.1*s)], 0.05*s))
    # legs
    fy = y
    parts += [leg(bx+0.24*s, by-0.05*s, bx+0.30*s, fy, 0.05*s), leg(bx+0.15*s, by-0.05*s, bx+0.12*s, fy, 0.05*s),
              leg(bx-0.18*s, by-0.05*s, bx-0.26*s, fy, 0.055*s), leg(bx-0.25*s, by-0.04*s, bx-0.12*s, fy, 0.05*s)]
    # tail
    if donkey:
        parts.append(stroke(bez((bx-0.3*s, by+0.05*s), (bx-0.4*s, by-0.05*s), (bx-0.38*s, by-0.25*s)), 0.025*s))
        parts.append(ell(bx-0.38*s, by-0.27*s, 0.025*s, 0.05*s))
    else:
        parts.append(stroke(bez((bx-0.3*s, by+0.06*s), (bx-0.48*s, by+0.0*s), (bx-0.44*s, by-0.26*s)), 0.06*s))
    return unary_union(parts)

def person(x, y, s=1.0, staff=True, flip=False):
    p = []
    p.append(ell(x, y+0.86*s, 0.065*s, 0.07*s))                 # head
    p.append(Polygon([(x-0.03*s, y+0.86*s), (x+0.06*s, y+0.92*s), (x+0.07*s, y+0.86*s), (x+0.0*s, y+0.80*s)]))  # hat brim/beard hint
    p.append(Polygon([(x-0.07*s, y+0.78*s), (x+0.07*s, y+0.78*s), (x+0.13*s, y+0.22*s), (x-0.14*s, y+0.22*s)]))  # long coat
    p.append(leg(x-0.04*s, y+0.24*s, x-0.11*s, y, 0.05*s))
    p.append(leg(x+0.05*s, y+0.24*s, x+0.12*s, y, 0.05*s))
    p.append(stroke([(x+0.03*s, y+0.72*s), (x+0.14*s, y+0.55*s)], 0.045*s))  # arm
    if staff:
        p.append(stroke([(x+0.16*s, y+1.0*s), (x+0.2*s, y-0.02*s)], 0.03*s))
    g = unary_union(p)
    if flip: g = scale(g, -1, 1, origin=(x, y))
    return g

def wheel(cx, cy, r):
    g = Point(cx, cy).buffer(r, 64).difference(Point(cx, cy).buffer(r*0.78, 64))
    sp = [stroke([(cx, cy), (cx+r*0.85*math.cos(a), cy+r*0.85*math.sin(a))], r*0.1) for a in [i*math.pi/4 for i in range(8)]]
    return unary_union([g, Point(cx, cy).buffer(r*0.18)] + sp)

def wagon():
    parts = []
    # bed
    parts.append(Polygon([(-0.72, 0.2), (0.62, 0.2), (0.66, 0.42), (-0.76, 0.42)]))
    # canopy (arched, with ribs cut)
    top = bez((-0.72, 0.42), (-0.08, 1.38), (0.6, 0.42), 40)
    can = Polygon(top)
    ribs = unary_union([box(x-0.012, 0.44, x+0.012, 1.2) for x in (-0.45, -0.12, 0.2, 0.45)])
    parts.append(can.difference(ribs))
    parts += [wheel(-0.45, 0.12, 0.25), wheel(0.42, 0.1, 0.2)]
    # shaft
    parts.append(stroke([(0.62, 0.3), (1.2, 0.55)], 0.04))
    # driver (head + hat) peeking at front
    parts.append(ell(0.64, 0.75, 0.065, 0.07))
    parts.append(ell(0.64, 0.84, 0.085, 0.06))
    parts.append(Polygon([(0.56, 0.68), (0.72, 0.68), (0.7, 0.42), (0.56, 0.42)]))
    # whip
    parts.append(stroke(bez((0.7, 0.6), (0.95, 1.0), (1.15, 1.05)), 0.018))
    parts.append(quadruped(1.45, -0.15, 1.3))
    g = unary_union(parts)
    # ground line
    g = unary_union([g, stroke([(-0.95, -0.15), (2.25, -0.15)], 0.025)])
    return g

def ship():
    parts = []
    hull_top = [(-1.05, 0.22), (1.2, 0.22)]
    hull = Polygon(bez((-1.05, 0.3), (-0.95, -0.15), (-0.6, -0.2), 12) + bez((-0.6, -0.2), (0.4, -0.25), (1.0, -0.12), 12)[1:] + [(1.25, 0.28), (0.9, 0.22), (-0.8, 0.22)])
    parts.append(hull)
    parts.append(box(-1.1, 0.22, -0.72, 0.36))  # stern castle
    # masts
    for mx, h in ((-0.45, 1.65), (0.3, 1.95)):
        parts.append(box(mx-0.025, 0.2, mx+0.025, 0.2+h))
    # square sails (bulging)
    def sail(mx, y0, y1, w):
        l = bez((mx-w, y1), (mx-w*1.12, (y0+y1)/2), (mx-w*0.92, y0))
        r = bez((mx+w*0.92, y0), (mx+w*1.12, (y0+y1)/2), (mx+w, y1))
        bot = bez((mx-w*0.92, y0), (mx, y0-0.1), (mx+w*0.92, y0))
        return Polygon(l + bot[1:] + r[1:])
    for mx, rows in ((-0.45, [(0.5, 1.05, 0.38), (1.15, 1.6, 0.3)]), (0.3, [(0.5, 1.15, 0.45), (1.25, 1.75, 0.35), (1.83, 2.1, 0.24)])):
        for y0, y1, w in rows:
            parts.append(sail(mx, y0, y1, w).difference(box(mx-0.6, y1-0.012, mx+0.6, y1+0.012)))
            parts.append(stroke([(mx-w*1.05, y1+0.02), (mx+w*1.05, y1+0.02)], 0.03))
    # bowsprit + jib
    parts.append(stroke([(1.0, 0.3), (1.65, 0.62)], 0.04))
    parts.append(Polygon([(0.85, 1.25), (1.55, 0.64), (0.9, 0.62)]))
    # rigging lines
    parts.append(stroke([(0.3, 2.15), (1.6, 0.63)], 0.015))
    parts.append(stroke([(-0.45, 1.85), (-1.05, 0.36)], 0.015))
    # pennant
    parts.append(Polygon([(0.3, 2.15), (0.75, 2.08), (0.3, 2.02)]))
    parts.append(Polygon([(-0.45, 1.85), (-0.15, 1.8), (-0.45, 1.75)]))
    # waves
    def wave(y, x0, x1, amp=0.05, k=7):
        pts = [(x, y + amp*math.sin(k*x)) for x in [x0 + i*(x1-x0)/80 for i in range(81)]]
        return stroke(pts, 0.035)
    parts += [wave(-0.27, -1.4, 1.7), wave(-0.45, -1.1, 1.3, 0.04, 8)]
    # porthole row cut
    g = unary_union(parts)
    holes = unary_union([Point(x, 0.08).buffer(0.035) for x in [-0.6 + i*0.22 for i in range(8)]])
    return g.difference(holes)

def walkers():
    parts = [quadruped(0.0, 0.0, 0.95, ears=0.2, donkey=True)]
    # bundle on donkey
    parts.append(ell(-0.05, 0.66, 0.24, 0.085))
    parts.append(ell(-0.1, 0.52, 0.1, 0.13))
    parts.append(ell(0.06, 0.52, 0.09, 0.12))
    # rope to person
    parts.append(stroke(bez((0.5, 0.72), (0.65, 0.6), (0.8, 0.62)), 0.02))
    parts.append(person(0.95, 0.0, 1.05, staff=True))
    parts.append(person(-0.75, 0.0, 0.85, staff=True))
    parts.append(stroke([(-1.1, -0.0), (1.35, -0.0)], 0.025))
    return unary_union(parts)

def norm(g):
    minx, miny, maxx, maxy = g.bounds
    s = 2.0 / max(maxx-minx, maxy-miny)
    g = translate(g, -(minx+maxx)/2, -(miny+maxy)/2)
    return scale(g, s, s, origin=(0, 0))

def rings(g):
    out = []
    geoms = g.geoms if hasattr(g, 'geoms') else [g]
    for p in geoms:
        if p.geom_type != 'Polygon': continue
        out.append([[(round(x, 4), round(y, 4)) for x, y in p.exterior.coords]] + [[(round(x, 4), round(y, 4)) for x, y in i.coords] for i in p.interiors])
    return out

icons = {'wagon': norm(wagon()), 'ship': norm(ship()), 'walk': norm(walkers())}
json.dump({k: rings(v) for k, v in icons.items()}, open(sys.argv[1], 'w'))

svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="520" viewBox="0 0 1500 520"><rect width="1500" height="520" fill="#efe2c4"/>']
for i, (k, g) in enumerate(icons.items()):
    ox = 250 + i * 500
    d = ''
    for poly in rings(g):
        for r in poly:
            d += 'M' + ' L'.join(f'{ox + x*200:.1f},{260 - y*200:.1f}' for x, y in r) + 'Z '
    svg.append(f'<path d="{d}" fill="#3a2716" fill-rule="evenodd"/>')
svg.append('</svg>')
open(sys.argv[2], 'w').write('\n'.join(svg))
