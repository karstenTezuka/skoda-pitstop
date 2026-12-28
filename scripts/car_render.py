"""Render a shape spec to SVG (same drawing rules as src/ui/car-art.tsx) and build preview sheets."""
import colorsys, math, sys
from car_shapes import SHAPES

def adj(hex_, f):
    r, g, b = (int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = l * f if f < 1 else l + (1 - l) * (f - 1)
    r, g, b = colorsys.hls_to_rgb(h, max(0, min(1, l)), s)
    return '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))

def wheel(x, y, r):
    rim = r * 0.7
    sp = []
    for i in range(5):
        a = math.radians(i * 72 - 90)
        p = lambda ang, rr: f'{x + rr * math.cos(ang):.1f} {y + rr * math.sin(ang):.1f}'
        sp.append(f'M{p(a - .22, 3.5)} L{p(a - .1, rim)} L{p(a + .1, rim)} L{p(a + .22, 3.5)} Z')
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="#16171a"/><circle cx="{x}" cy="{y}" r="{rim + .5}" fill="#2e3238"/>'
            f'<circle cx="{x}" cy="{y}" r="{rim}" fill="none" stroke="url(#rim)" stroke-width="1.6"/>'
            f'<path d="{" ".join(sp)}" fill="url(#rim)"/><circle cx="{x}" cy="{y}" r="4" fill="#c9ced3"/>'
            f'<circle cx="{x}" cy="{y}" r="1.6" fill="#5a5f66"/>')

def svg(model, paint, roof=None, uid='a'):
    m = SHAPES[model]
    light, shade = adj(paint, 1.28), adj(paint, 0.55)
    col = {'light': light, 'shade': shade}
    o = []
    o.append(f'<defs><linearGradient id="p{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{light}"/>'
             f'<stop offset=".38" stop-color="{paint}"/><stop offset="1" stop-color="{shade}"/></linearGradient>'
             '<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b6878"/><stop offset=".5" stop-color="#252d38"/><stop offset="1" stop-color="#1a2028"/></linearGradient>'
             '<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4e7ea"/><stop offset="1" stop-color="#8e949b"/></linearGradient>'
             '<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
             '<radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>'
             f'<clipPath id="c{uid}"><path d="{m["body"]}"/></clipPath></defs>')
    gy = m['wheelY'] + m['wheelR']
    o.append(f'<ellipse cx="160" cy="{gy}" rx="150" ry="8" fill="url(#shadow)"/>')
    o.append(f'<path d="{m["liner"]}" fill="#0d0e10"/>')
    o.append(f'<path d="{m["body"]}" fill="url(#p{uid})"/>')
    if roof:
        o.append(f'<rect x="0" y="0" width="320" height="{m["roofY"]}" fill="{roof}" clip-path="url(#c{uid})"/>')
    o.append(f'<path d="{m["sheen"]}" fill="url(#sheen)"/>')
    if m.get('sill'):
        o.append(f'<path d="{m["sill"]}" fill="{shade}" opacity=".7"/>')
    o.append(f'<path d="{m["trim"]}" fill="#1e2024" opacity="{0.55 if model == "slavia" else 1}"/>')
    for d, c in m['lines']:
        o.append(f'<path d="{d}" stroke="{col[c]}" stroke-width="1" fill="none" opacity=".6"/>')
    o.append(f'<path d="{m["dlo"]}" fill="#141619"/>')
    o.append(f'<path d="{m["glass"]}" fill="url(#glass)"/>')
    o.append(f'<path d="{m["belt"]}" stroke="#c7ccd1" stroke-width="1.2" opacity=".8" fill="none"/>')
    o.append(f'<path d="{m["seams"]}" stroke="{shade}" stroke-width=".9" fill="none"/>')
    if m.get('fuel'):
        x, y, w, h = m['fuel']
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="2" fill="none" stroke="{shade}" stroke-width=".8"/>')
    o.append(f'<path d="{m["handles"]}" stroke="#d3d7db" stroke-width="2" stroke-linecap="round" opacity=".8"/>')
    o.append(f'<path d="{m["mirror"]}" fill="{roof or shade}"/>')
    for d, c in m['lights']:
        o.append(f'<path d="{d}" fill="{c}"/>')
    for d, c in m['glows']:
        o.append(f'<path d="{d}" stroke="{c}" stroke-width="1" stroke-linecap="round" fill="none"/>')
    for x in m['wheels']:
        o.append(wheel(x, m['wheelY'], m['wheelR']))
    if m.get('rails'):
        o.append(f'<path d="{m["rails"][0]}" fill="{m["rails"][1]}"/>')
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="320" height="120">' + ''.join(o) + '</svg>'

def sheet(items, cols, out):
    parts = []
    rows = (len(items) + cols - 1) // cols
    for i, (m, p, r, label) in enumerate(items):
        x = (i % cols) * 330 + 5; y = (i // cols) * 150 + 5
        s = svg(m, p, r, uid=str(i)).replace('<svg xmlns="http://www.w3.org/2000/svg"', f'<svg x="{x}" y="{y + 18}"', 1)
        parts.append(f'<text x="{x + 8}" y="{y + 14}" font-family="Helvetica" font-size="12" fill="#333">{label}</text>' + s)
    open(out, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols * 330 + 10}" height="{rows * 150 + 10}">'
                         f'<rect width="100%" height="100%" fill="#F7F5F2"/>{"".join(parts)}</svg>')

if __name__ == '__main__':
    items = [('kushaq', '#66755A', None, 'Kushaq · Shimla Green'), ('kushaq', '#1D4A8A', '#141518', 'Kushaq · Lava Blue, black roof'),
             ('kylaq', '#4A4F56', None, 'Kylaq · Carbon Steel'), ('kylaq', '#8E1B24', '#141518', 'Kylaq · Cherry Red, black roof'),
             ('slavia', '#1D4A8A', None, 'Slavia · Lava Blue'), ('slavia', '#ECEEF0', '#141518', 'Slavia · Candy White, black roof')]
    sheet(items, 2, sys.argv[1])
