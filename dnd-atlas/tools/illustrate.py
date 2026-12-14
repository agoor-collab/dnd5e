"""Regenerate the original Atlas woodcut landscapes with Python 3."""
from pathlib import Path
from random import Random
ROOT = Path(__file__).resolve().parents[1] / 'art'
ROOT.mkdir(exist_ok=True)
for i,(kind,sky,light,ridge,mid,ink) in enumerate([
 ('ranger','#708878','#d8caa6','#607568','#3f5b50','#203b34'),
 ('mage','#817990','#d8c5a5','#72697f','#50485f','#322e42'),
 ('knight','#ad8970','#ecd8ab','#957968','#745749','#483c38')]):
 r=Random(708+i); s=[f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" role="img" aria-label="Фэнтезийный пейзаж"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="{sky}"/><stop offset="1" stop-color="{light}"/></linearGradient><filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter></defs><path fill="url(#sky)" d="M0 0h640v420H0z"/>''']
 x=[395,285,430][i]; s.append(f'<circle cx="{x}" cy="112" r="58" fill="{light}" opacity=".8"/><circle cx="{x}" cy="112" r="66" fill="none" stroke="{light}" opacity=".55"/>')
 for y in range(22,225,6):
  x0=r.randrange(640); s.append(f'<path d="M{x0} {y}h{r.randrange(15,100)}" stroke="{light}" opacity=".32"/>')
 for base,peak,color,step in [(202,81,ridge,40),(249,102,mid,64)]:
  pts=[(-step,base)];
  for x0 in range(0,720,step):pts.append((x0,r.randrange(base-peak,base+12)))
  s.append('<path fill="%s" d="M%s L720 460H-80z"/>'%(color,' L'.join('%s %s'%p for p in pts)))
  for (x0,y),(x1,y1) in zip(pts,pts[1:]):
   if y1<y:
    s.append(f'<path fill="{light}" opacity=".38" d="M{x0} {y}L{x1} {y1}l-9 17 2 6 -13 8 4 -11z"/>')
 if i in (1,2):
  for x0,y,h in [(438,202,55),(471,202,40),(505,202,67)]:
   s.append(f'<g fill="{ink}"><path d="M{x0} {y}v-{h}h19v{h}z M{x0-5} {y-h}l15 -26 15 26z"/><path fill="{light}" d="M{x0+8} {y-h+12}h3v7h-3z"/></g>')
 for n in range(200):
  x0=r.randrange(-6,650); y=int(276+21*__import__('math').sin(x0/64)); h=r.randrange(11,38);s.append(f'<path d="M{x0} {y-h}l-{h//4} {h}h{h//2}z" fill="{mid}"/>')
 s.append(f'<path fill="{ink}" d="M0 276q110 -33 184 -1t154 6q111 -42 173 -26t129 -16v181H0z"/>')
 for n in range(430):
  x0=r.randrange(640); y=r.randrange(303,420); s.append(f'<path d="M{x0} {y}l{r.randrange(2,20)} -2" fill="none" stroke="{light}" opacity=".18"/>')
 # Foreground silhouette: traveller, arcanist or sentinel on the overlook.
 s.append(f'<g transform="translate(272 198)" fill="{ink}" stroke="{light}" stroke-width="1.6" stroke-linejoin="round"><path d="M-34 94l12-44 7-22 -1-12 12-17 12 3 10 17 -8 12 12 22 17 44 -22-8 -8 7 -10-8 -14 7z"/><path d="M-15 28l14 7 11-7m-11 7l-12 51m21-52l12 52m-30-70l11-6 7 9-6 8z"/><path d="M33 95l9-80"/></g>')
 s.append('<path fill="#fff" filter="url(#paper)" opacity=".065" d="M0 0h640v420H0z"/></svg>'); (ROOT/f'{kind}.svg').write_text(''.join(s),encoding='utf8')
