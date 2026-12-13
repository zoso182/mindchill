import { svg } from '../../../ui/svg';
import { WATER as WATER_LIST } from '../config';

/**
 * Dibujos de Tuberías (ver la hoja de diseño): tuberías, casillas
 * ocupadas, fuentes y destinos. Estilo plano: una luz y una sombra, sin contornos.
 */

type A = Record<string, string | number>;
export const el = (t: string, a: A = {}, p?: Element) => svg(t as 'g', a, p) as SVGGElement;
export const txt = (p: Element, x: number, y: number, s: string, a: A = {}) => {
  const t = svg('text', { x, y, ...a }, p);
  t.textContent = s;
  return t;
};
export const pth = (g: Element, d: string, fill: string, ex: A = {}) => el('path', { d, fill, ...ex }, g);
export const ell = (g: Element, cx: number, cy: number, rx: number, ry: number, fill: string, ex: A = {}) => el('ellipse', { cx, cy, rx, ry, fill, ...ex }, g);

/** Agua: [color, brillo] por id. */
export const WATER: Record<string, [string, string]> = Object.fromEntries(WATER_LIST.map((w) => [w.id, [w.hex, w.light]]));
const P = { body: '#D4D2DB', shade: '#B9B6C3', light: '#ECEBF1', ring: '#E6E4EC', ringD: '#BDB9C7' };
export const PIPE = P;
const V: Record<string, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const chrome = ['#D4D2DB', '#B9B6C3', '#ECEBF1'];

/** Color de los montoncitos de tierra (cambia con el ambiente). */
let DIRT = '#7A5242';
export const setDirt = (c: string) => {
  DIRT = c;
};

const R_ = (g: SVGGElement, x: number, y: number, w: number, hh: number, rx: number, fill: string, ex: A = {}) =>el('rect',{x,y,width:w,height:hh,rx,fill,...ex},g);

const C_ = (g: SVGGElement, cx: number, cy: number, r: number, fill: string, ex: A = {}) =>el('circle',{cx,cy,r,fill,...ex},g);

const shadow = (g: SVGGElement, s: number, w = 1) =>ell(g,0,15*s,18*s*w,3*s,'rgba(0,0,0,.18)');

const zz = (g: SVGGElement, s: number, x = 12, y = -12) =>{txt(g,x*s,y*s,'z',{fill:'#FFFFFF','font-size':8*s,'font-weight':900});txt(g,(x+6)*s,(y-7)*s,'z',{fill:'#FFFFFF','font-size':10*s,'font-weight':900});};

const sleepy = (g: SVGGElement, s: number, x: number, y: number, w = 2.6, c = '#4B4452') =>pth(g,`M${(x-w/2)*s} ${y*s} q${w/2*s} ${w/2*s} ${w*s} 0`,'none',{stroke:c,'stroke-width':1.2*s,'stroke-linecap':'round'});

const ray = (g: SVGGElement, x1: number, y1: number, x2: number, y2: number, c: string, w: number) =>el('path',{d:`M${x1} ${y1} L${x2} ${y2}`,stroke:c,'stroke-width':w,'stroke-linecap':'round'},g);

const sprout = (g: SVGGElement, x: number, y: number, s: number, flip = 1) =>{pth(g,`M${x} ${y} Q${x-2*s*flip} ${y-7*s} ${x-8*s*flip} ${y-9*s} Q${x-4*s*flip} ${y-3*s} ${x} ${y}Z`,'#6FB24E');pth(g,`M${x} ${y} Q${x+2*s*flip} ${y-9*s} ${x+8*s*flip} ${y-11*s} Q${x+6*s*flip} ${y-3*s} ${x} ${y}Z`,'#86C764');};

function clumps(g: SVGGElement, s: number, spots: number[][]){for(const [x,y,w,hh] of spots){pth(g,`M${(x-w)*s} ${(y+hh*0.2)*s} Q${(x-w)*s} ${(y-hh)*s} ${(x-w*0.3)*s} ${(y-hh*0.95)*s} Q${x*s} ${(y-hh*1.25)*s} ${(x+w*0.35)*s} ${(y-hh*0.9)*s} Q${(x+w)*s} ${(y-hh*0.9)*s} ${(x+w)*s} ${(y+hh*0.2)*s}Z`,DIRT);}}

const leafP = (g: SVGGElement, x: number, y: number, a: number, l: number, c: string) =>el('path',{d:`M0 0 Q${l*.5} ${-l*.55} ${l} 0 Q${l*.5} ${l*.55} 0 0Z`,fill:c,transform:`translate(${x} ${y}) rotate(${a})`},g);

function flower(g: SVGGElement, x: number, y: number, r: number, c = '#F2A0B4', c2 = '#F6C3D0'){for(let k=0;k<5;k++){const a=(k*72-90)*Math.PI/180;el('circle',{cx:x+Math.cos(a)*r*.62,cy:y+Math.sin(a)*r*.62,r:r*.52,fill:c},g);}el('circle',{cx:x,cy:y,r:r*.4,fill:'#E98AA2'},g);el('circle',{cx:x-r*.1,cy:y-r*.1,r:r*.15,fill:c2},g);}

function daisy(g: SVGGElement, x: number, y: number, r: number){for(let k=0;k<6;k++){const a=k*60*Math.PI/180;el('ellipse',{cx:x+Math.cos(a)*r*.6,cy:y+Math.sin(a)*r*.6,rx:r*.4,ry:r*.28,fill:'#FBF6EC',transform:`rotate(${k*60} ${x+Math.cos(a)*r*.6} ${y+Math.sin(a)*r*.6})`},g);}el('circle',{cx:x,cy:y,r:r*.32,fill:'#F2C14E'},g);}

function bush(g: SVGGElement, x: number, y: number, k: number, c = ['#7BA35E', '#8DB56C']){for(const [dx,dy,r] of [[-14,4,13],[0,-4,15],[14,4,12]])el('circle',{cx:x+dx*k,cy:y+dy*k,r:r*k,fill:c[0]},g);for(const [dx,dy,r] of [[-8,-2,8],[6,-8,8]])el('circle',{cx:x+dx*k,cy:y+dy*k,r:r*k,fill:c[1]},g);}

// ——— Tuberías ———

export function pipe(g: SVGGElement, c: string, h: number, water: string | null, opts: { leak?: string; blocked?: boolean } = {}){
  const d=[...c];const curve=d.length===2&&!(d.includes('N')&&d.includes('S'))&&!(d.includes('E')&&d.includes('W'));
  // línea central desplazada: off>0 hacia el lado de la luz (exterior de la curva / arriba-izquierda en rectas)
  const lines=(off: number): string[]=>{
    if(curve){const [a,b]=d.map(k=>V[k]);const r=h*0.62,rr=r+off;const cx=(a[0]+b[0])*r,cy=(a[1]+b[1])*r;
      const sw=(a[0]*b[1]-a[1]*b[0])>0?0:1;
      const s0=[cx-b[0]*rr,cy-b[1]*rr],e0=[cx-a[0]*rr,cy-a[1]*rr];
      return [`M${a[0]*h-b[0]*off} ${a[1]*h-b[1]*off} L${s0[0]} ${s0[1]} A${rr} ${rr} 0 0 ${sw} ${e0[0]} ${e0[1]} L${b[0]*h-a[0]*off} ${b[1]*h-a[1]*off}`];}
    return d.map(k=>{const [x,y]=V[k];const ox=y?-off:0,oy=x?-off:0;return `M${ox} ${oy} L${x*h+ox} ${y*h+oy}`;});
  };
  const draw=(off: number,w: number,col: string,ex: A={})=>lines(off).forEach(p=>el('path',{d:p,fill:'none',stroke:col,'stroke-width':w,'stroke-linecap':'butt',...ex},g));
  const W0=h*0.62;
  draw(-h*0.05,W0,'rgba(40,24,20,.25)',{transform:`translate(0 ${h*0.05})`});
  draw(0,W0,P.shade);draw(h*0.05,W0*0.8,P.body);
  if(d.length>2){el('circle',{r:W0*0.5,fill:P.shade},g);el('circle',{cx:-h*0.03,cy:-h*0.04,r:W0*0.4,fill:P.body},g);}
  if(water){const [wc,wl]=WATER[water];draw(0,W0*0.62,wc);if(d.length>2)el('circle',{r:W0*0.31,fill:wc},g);
    draw(h*0.1,W0*0.13,wl,{'stroke-dasharray':`${h*0.32} ${h*0.5}`,'stroke-linecap':'round'});}
  else draw(h*0.15,W0*0.14,P.light,{'stroke-linecap':'round','stroke-dasharray':curve?'none':'none'});
  for(const k of d){const [x,y]=V[k];const L=h*0.82,T=h*0.24;const cx=x*(h-T/2-h*0.02),cy=y*(h-T/2-h*0.02);const w=x?T:L,hh=x?L:T;
    el('rect',{x:cx-w/2,y:cy-hh/2+h*0.03,width:w,height:hh,rx:T*0.4,fill:P.ringD},g);el('rect',{x:cx-w/2,y:cy-hh/2,width:w,height:hh-h*0.03,rx:T*0.4,fill:P.ring},g);
    el('rect',{x:cx-w/2+(x?T*0.2:L*0.12),y:cy-hh/2+(x?L*0.1:T*0.18),width:x?T*0.22:L*0.3,height:x?L*0.3:T*0.22,rx:T*0.11,fill:'#F4F3F8'},g);}
  if(opts.leak){const [x,y]=V[opts.leak];const [wc]=WATER[water ?? 'azul'];const drop=(cx: number,cy: number,r: number)=>el('path',{d:`M${cx} ${cy-r*1.8} C${cx+r} ${cy-r*0.6} ${cx+r} ${cy+r} ${cx} ${cy+r} C${cx-r} ${cy+r} ${cx-r} ${cy-r*0.6} ${cx} ${cy-r*1.8}Z`,fill:wc},g);
    const lx=x*h*1.0,ly=y*h*1.0;drop(lx,ly+h*0.3,h*0.11);drop(lx,ly+h*0.64,h*0.08);el('ellipse',{cx:lx,cy:ly+h*0.9,rx:h*0.22,ry:h*0.07,fill:wc,opacity:.55},g);}
  if(opts.blocked){el('path',{d:`M0 ${-h*0.34} L${h*0.36} ${h*0.28} L${-h*0.36} ${h*0.28}Z`,fill:'#F5C84C',stroke:'#F5C84C','stroke-width':h*0.08,'stroke-linejoin':'round'},g);
    el('rect',{x:-h*0.04,y:-h*0.13,width:h*0.08,height:h*0.22,rx:2,fill:'#5B3A2E'},g);el('circle',{cy:h*0.18,r:h*0.05,fill:'#5B3A2E'},g);}
}

export function bridge(g: SVGGElement, h: number, wu: string | null, wo: string | null){pipe(el('g',{},g),'EW',h,wu);el('rect',{x:-h*0.42,y:-h,width:h*0.84,height:h*2,rx:h*0.3,fill:'rgba(40,24,20,.3)',transform:`translate(0 ${h*0.08})`},g);pipe(el('g',{},g),'NS',h,wo);}

// ——— Casillas ocupadas ———

function mouse(g: SVGGElement, s: number){
  pth(g,`M${-15*s} ${10*s} C${-26*s} ${12*s} ${-27*s} ${3*s} ${-21*s} ${2*s}`,'none',{stroke:'#EE8FA0','stroke-width':2.6*s,'stroke-linecap':'round'});
  ell(g,2*s,4*s,18*s,11.5*s,'#A9A6B8');ell(g,4*s,1*s,15*s,8.5*s,'#B9B6C6');
  for(const x of [-12,-3]){el('circle',{cx:x*s,cy:-6*s,r:6.2*s,fill:'#A9A6B8'},g);el('circle',{cx:x*s,cy:-6*s,r:4*s,fill:'#F4AFBE'},g);}
  ell(g,-7*s,4*s,10.5*s,8.5*s,'#BCB9C9');
  pth(g,`M${-12*s} ${3.5*s} q${2*s} ${2*s} ${4*s} 0 M${-5*s} ${3.5*s} q${2*s} ${2*s} ${4*s} 0`,'none',{stroke:'#4B4452','stroke-width':1.3*s,'stroke-linecap':'round'});
  ell(g,-15.5*s,7*s,2.4*s,1.5*s,'#F4AFBE');ell(g,1.5*s,7*s,2.4*s,1.5*s,'#F4AFBE');ell(g,-17*s,4.5*s,1.6*s,1.2*s,'#E07F93');
  ell(g,18*s,13*s,2.6*s,1.6*s,'#8F8C9E');
  txt(g,13*s,-12*s,'z',{fill:'#FFFFFF','font-size':9*s,'font-weight':900,'font-family':'Arial Rounded MT Bold,Arial'});
  txt(g,19*s,-20*s,'z',{fill:'#FFFFFF','font-size':11*s,'font-weight':900,'font-family':'Arial Rounded MT Bold,Arial'});}

function can(g: SVGGElement, s: number){const c=el('g',{transform:`translate(${1*s} ${-1*s}) rotate(32)`},g);
  el('rect',{x:-10*s,y:-15*s,width:20*s,height:28*s,rx:2.5*s,fill:'#EE6B6E'},c);el('rect',{x:-10*s,y:-15*s,width:6*s,height:28*s,fill:'#F58B8B'},c);
  el('rect',{x:5*s,y:-15*s,width:5*s,height:28*s,fill:'#DA5A5E'},c);
  el('circle',{cx:0,cy:-1*s,r:5.6*s,fill:'none',stroke:'#FCE3E0','stroke-width':1.8*s},c);el('circle',{cx:0,cy:-1*s,r:2*s,fill:'#FCE3E0'},c);
  ell(c,0,-15*s,10*s,3.4*s,'#C9C7D3');ell(c,0,-15*s,7*s,2*s,'#E3E1EA');ell(c,2*s,-15.5*s,2.4*s,.9*s,'#A9A6B8');
  clumps(g,s,[[-12,16,9,5.5],[6,17,13,6]]);}

function nugget(g: SVGGElement, s: number){
  pth(g,`M${-15*s} ${13*s} C${-15*s} ${-6*s} ${-8*s} ${-12*s} ${0} ${-12*s} C${8*s} ${-12*s} ${15*s} ${-6*s} ${15*s} ${13*s}Z`,'#F2B731');
  pth(g,`M${-15*s} ${13*s} C${-15*s} ${3*s} ${-13*s} ${-2*s} ${-10*s} ${-5*s} C${-4*s} ${0} ${6*s} ${1*s} ${15*s} ${2*s} C${15.5*s} ${6*s} ${15*s} ${10*s} ${15*s} ${13*s}Z`,'#F9CE47');
  pth(g,`M${-15*s} ${13*s} C${-15*s} ${8*s} ${-14.5*s} ${6*s} ${-14*s} ${5*s} C${-6*s} ${8*s} ${6*s} ${8*s} ${15*s} ${7*s} C${15*s} ${10*s} ${15*s} ${11*s} ${15*s} ${13*s}Z`,'#E9A527');
  for(const [x1,y1,x2,y2] of [[-8,-17,-10.5,-22],[0,-19,0,-25],[8,-17,10.5,-22]])ray(g,x1*s,y1*s,x2*s,y2*s,'#F9CE47',2.4*s);
  clumps(g,s,[[-15,16,8,5],[13,16,11,5.5]]);}

function rock(g: SVGGElement, s: number){
  pth(g,`M${-17*s} ${13*s} C${-18*s} ${-3*s} ${-9*s} ${-12*s} ${1*s} ${-12*s} C${11*s} ${-12*s} ${17*s} ${-2*s} ${16*s} ${13*s}Z`,'#8E8B9C');
  pth(g,`M${-16.5*s} ${6*s} C${-15*s} ${-4*s} ${-8*s} ${-12*s} ${1*s} ${-12*s} C${9*s} ${-12*s} ${14*s} ${-5*s} ${15.5*s} ${2*s} C${5*s} ${-2*s} ${-6*s} ${0} ${-16.5*s} ${6*s}Z`,'#A3A0B1');
  sprout(g,14*s,13*s,s);clumps(g,s,[[-13,16,8,4.5]]);}

function mushroom(g: SVGGElement, s: number){
  const one=(x: number,y: number,k: number,c: string,c2: string)=>{pth(g,`M${x-3.6*k} ${y+12*k} C${x-3.6*k} ${y+4*k} ${x-3*k} ${y} ${x-2.6*k} ${y} L${x+2.6*k} ${y} C${x+3*k} ${y} ${x+3.6*k} ${y+4*k} ${x+3.6*k} ${y+12*k}Z`,'#F6EEDD');
    pth(g,`M${x-12*k} ${y+1*k} C${x-12*k} ${y-9*k} ${x-6*k} ${y-13*k} ${x} ${y-13*k} C${x+6*k} ${y-13*k} ${x+12*k} ${y-9*k} ${x+12*k} ${y+1*k} Q${x} ${y-1*k} ${x-12*k} ${y+1*k}Z`,c);
    pth(g,`M${x-12*k} ${y+1*k} Q${x} ${y-1*k} ${x+12*k} ${y+1*k} Q${x} ${y+3*k} ${x-12*k} ${y+1*k}Z`,c2);
    for(const [dx,dy,r] of [[-6,-5,2.2],[1,-9,2],[6,-3,1.8]])el('circle',{cx:x+dx*k,cy:y+dy*k,r:r*k,fill:'#FFFFFF'},g);};
  one(-4*s,-1*s,1.1*s,'#EE6B6E','#D95A5E');one(11*s,6*s,.68*s,'#F59A7E','#E07E62');
  sprout(g,-15*s,13*s,.8*s);clumps(g,s,[[-11,16,8,4.5],[16,16,6,4]]);}

function snail(g: SVGGElement, s: number){
  pth(g,`M${-18*s} ${12*s} C${-20*s} ${2*s} ${-17*s} ${-3*s} ${-12*s} ${-3*s} C${-8*s} ${-3*s} ${-7*s} ${4*s} ${-4*s} ${7*s} L${16*s} ${9*s} Q${20*s} ${11*s} ${16*s} ${13*s}Z`,'#F3E4C2');
  ray(g,-15*s,-3*s,-18*s,-12*s,'#F3E4C2',1.8*s);ray(g,-10*s,-3*s,-9*s,-12*s,'#F3E4C2',1.8*s);
  el('circle',{cx:-18*s,cy:-12.5*s,r:2*s,fill:'#F3E4C2'},g);el('circle',{cx:-9*s,cy:-12.5*s,r:2*s,fill:'#F3E4C2'},g);
  pth(g,`M${-15.5*s} ${2*s} q${1.3*s} ${1.3*s} ${2.6*s} 0 M${-11.5*s} ${2*s} q${1.3*s} ${1.3*s} ${2.6*s} 0`,'none',{stroke:'#5B4A44','stroke-width':1.1*s,'stroke-linecap':'round'});
  pth(g,`M${-14*s} ${5.5*s} q${1.5*s} ${1.2*s} ${3*s} 0`,'none',{stroke:'#5B4A44','stroke-width':1*s,'stroke-linecap':'round'});
  el('circle',{cx:5*s,cy:-1*s,r:12*s,fill:'#E9965E'},g);el('circle',{cx:4*s,cy:-2*s,r:10.5*s,fill:'#F2AA72'},g);
  pth(g,`M${5*s} ${-1*s} a${2.5*s} ${2.5*s} 0 1 1 ${2.5*s} ${2.5*s} a${5.5*s} ${5.5*s} 0 1 1 ${-7*s} ${-5.5*s} a${8*s} ${8*s} 0 1 1 ${10.5*s} ${8.5*s}`,'none',{stroke:'#D27E48','stroke-width':1.6*s,'stroke-linecap':'round'});
  clumps(g,s,[[-14,16,7,4],[14,17,9,4.5]]);}

function bone(g: SVGGElement, s: number){const b=el('g',{transform:`translate(${1*s} ${1*s}) rotate(-35)`},g);
  const end=(x: number)=>{el('circle',{cx:x,cy:-4*s,r:5*s,fill:'#F4E6CB'},b);el('circle',{cx:x,cy:4*s,r:5*s,fill:'#F4E6CB'},b);};
  end(-16*s);end(16*s);el('rect',{x:-16*s,y:-3.6*s,width:32*s,height:7.2*s,fill:'#F4E6CB'},b);
  el('rect',{x:-14*s,y:1.2*s,width:28*s,height:2.4*s,fill:'#E4D1AE'},b);
  clumps(g,s,[[-12,16,10,5],[10,16,11,5]]);}

function crystal(g: SVGGElement, s: number){
  const gem=(x: number,y: number,w: number,hh: number,a: number,c1: string,c2: string)=>{const q=el('g',{transform:`translate(${x*s} ${y*s}) rotate(${a})`},g);
    pth(q,`M${-w*s} 0 L${-w*s} ${-hh*s} L0 ${-(hh+w*1.2)*s} L${w*s} ${-hh*s} L${w*s} 0Z`,c1);pth(q,`M0 0 L0 ${-(hh+w*1.2)*s} L${w*s} ${-hh*s} L${w*s} 0Z`,c2);};
  gem(-8,14,4.5,10,-22,'#A9E3F6','#86CFEB');gem(9,14,4.5,9,20,'#A9E3F6','#86CFEB');gem(1,14,6,17,4,'#BDEBF9','#93D6EE');
  ray(g,-10*s,-14*s,-13*s,-18*s,'#8FD3F4',2.2*s);ray(g,-5*s,-17*s,-5.5*s,-22*s,'#8FD3F4',2.2*s);
  clumps(g,s,[[-11,16,9,5],[11,16,10,5]]);}

function gear(g: SVGGElement, s: number){const q=el('g',{transform:`translate(0 ${-1*s})`},g);
  for(let k=0;k<8;k++)el('rect',{x:-3.8*s,y:-17*s,width:7.6*s,height:8*s,rx:1.5*s,fill:'#9E9BAD',transform:`rotate(${k*45+22.5})`},q);
  el('circle',{r:12*s,fill:'#9E9BAD'},q);pth(q,`M${-12*s} 0 A${12*s} ${12*s} 0 0 1 ${12*s} 0 Z`,'#B1AEBF');
  el('circle',{r:5*s,fill:'#4E3836'},q);
  clumps(g,s,[[-10,16,10,5],[12,16,9,5]]);}

function duck(g: SVGGElement, s: number){shadow(g,s);ell(g,3*s,6*s,15*s,9*s,'#F6CF4A');pth(g,`M${-4*s} ${3*s} Q${6*s} ${-1*s} ${17*s} ${1*s} Q${16*s} ${8*s} ${6*s} ${8*s}Z`,'#F9DC6C');
  pth(g,`M${10*s} ${2*s} Q${18*s} ${-6*s} ${19*s} ${2*s}Z`,'#F6CF4A');C_(g,-6*s,-6*s,8.5*s,'#F6CF4A');C_(g,-8*s,-8*s,5*s,'#F9DC6C');
  pth(g,`M${-13*s} ${-6*s} Q${-21*s} ${-6*s} ${-20*s} ${-2*s} Q${-16*s} ${-1*s} ${-12*s} ${-3*s}Z`,'#F39A4A');sleepy(g,s,-6,-8);ell(g,-9.5*s,-3.5*s,2*s,1.2*s,'#F4AFBE');zz(g,s,6,-12);}

function soap(g: SVGGElement, s: number){shadow(g,s);const q=el('g',{transform:'rotate(-8)'},g);R_(q,-16*s,-2*s,32*s,15*s,7*s,'#E98FA8');R_(q,-16*s,-4*s,32*s,12*s,6*s,'#F4AFBE');R_(q,-9*s,-1*s,10*s,3*s,1.5*s,'#F9CBD7');
  for(const [x,y,r] of [[-8,-11,4.5],[1,-15,3.2],[8,-10,5],[14,-17,2.4]]){C_(g,x*s,y*s,r*s,'rgba(255,255,255,.75)');C_(g,(x-r*.35)*s,(y-r*.35)*s,r*.3*s,'#fff');}}

function brush(g: SVGGElement, s: number){shadow(g,s,.8);const q=el('g',{transform:`translate(${4*s} 0) rotate(14)`},g);R_(q,-2.2*s,-24*s,4.4*s,26*s,2.2*s,'#6CC6F0');R_(q,-3.4*s,-26*s,6.8*s,6*s,1.5*s,'#F4F3F8');
  for(let i=0;i<3;i++)R_(q,(-3+i*2.3)*s,-29*s,1.4*s,4*s,.7*s,'#E3E1EA');
  pth(g,`M${-11*s} ${-4*s} L${11*s} ${-4*s} L${9*s} ${14*s} L${-9*s} ${14*s}Z`,'#8DB8C9');pth(g,`M${-11*s} ${-4*s} L${-4*s} ${-4*s} L${-4*s} ${14*s} L${-9*s} ${14*s}Z`,'#A6CCDA');R_(g,-12*s,-6*s,24*s,4*s,2*s,'#B7D7E3');}

function sponge(g: SVGGElement, s: number){shadow(g,s);const q=el('g',{transform:'rotate(-6)'},g);R_(q,-16*s,-2*s,32*s,15*s,4*s,'#F6CF4A');R_(q,-16*s,-9*s,32*s,9*s,4*s,'#86C764');R_(q,-16*s,-9*s,32*s,4*s,2*s,'#9AD47A');
  for(const [x,y,r] of [[-9,4,1.8],[-2,8,1.4],[5,3,2],[11,8,1.3],[-12,9,1.2]])C_(q,x*s,y*s,r*s,'#E3B53A');}

function roll(g: SVGGElement, s: number){shadow(g,s);R_(g,-15*s,-10*s,24*s,24*s,0,'#EDEDF2');ell(g,-15*s,2*s,6*s,12*s,'#F7F7FA');ell(g,-15*s,2*s,2.4*s,5*s,'#B9B6C3');ell(g,9*s,2*s,6*s,12*s,'#E3E3EA');
  pth(g,`M${9*s} ${10*s} L${18*s} ${11*s} L${18*s} ${14*s} L${5*s} ${14*s}Z`,'#F7F7FA');R_(g,-9*s,-10*s,3*s,24*s,0,'#F7F7FA');}

function shampoo(g: SVGGElement, s: number){shadow(g,s,.8);R_(g,-9*s,-12*s,18*s,26*s,6*s,'#B39AF0');R_(g,-9*s,-12*s,7*s,26*s,4*s,'#C4B0F5');R_(g,-4.5*s,-19*s,9*s,8*s,2*s,'#8C74D9');R_(g,-2*s,-23*s,9*s,4*s,1.5*s,'#8C74D9');
  R_(g,-6*s,-3*s,12*s,9*s,2.5*s,'#F4F3F8');C_(g,0,1.5*s,2.2*s,'#F4AFBE');}

function manhole(g: SVGGElement, s: number){ell(g,0,4*s,19*s,11*s,'#5A5862');ell(g,0,2*s,18*s,10*s,'#8E8B9C');ell(g,0,2*s,14*s,7.5*s,'#7A7787');
  for(const y of [-2,2,6])pth(g,`M${-11*s} ${(y)*s} L${11*s} ${y*s}`,'none',{stroke:'#8E8B9C','stroke-width':1.6*s,'stroke-linecap':'round'});pth(g,`M${-8*s} ${-3*s} A${16*s} ${8.5*s} 0 0 1 ${6*s} ${-5.5*s}`,'none',{stroke:'#A3A0B1','stroke-width':1.6*s,'stroke-linecap':'round'});}

function cone(g: SVGGElement, s: number){shadow(g,s);R_(g,-15*s,9*s,30*s,6*s,2*s,'#E9863E');pth(g,`M${-10*s} ${10*s} L${-3*s} ${-18*s} Q0 ${-21*s} ${3*s} ${-18*s} L${10*s} ${10*s}Z`,'#F39A4A');
  pth(g,`M${-6.7*s} ${-3*s} L${6.7*s} ${-3*s} L${7.8*s} ${2*s} L${-7.8*s} ${2*s}Z`,'#F7F3EC');pth(g,`M${-4.5*s} ${-12*s} L${4.5*s} ${-12*s} L${5.3*s} ${-8.5*s} L${-5.3*s} ${-8.5*s}Z`,'#F7F3EC');
  pth(g,`M${-10*s} ${10*s} L${-3*s} ${-18*s} L${-1*s} ${-18.5*s} L${-5*s} ${10*s}Z`,'rgba(255,255,255,.2)');}

function pigeon(g: SVGGElement, s: number){shadow(g,s);pth(g,`M${-15*s} ${6*s} Q${-14*s} ${-8*s} ${0} ${-9*s} Q${15*s} ${-9*s} ${18*s} ${2*s} L${24*s} ${4*s} L${16*s} ${9*s} Q${0} ${15*s} ${-15*s} ${6*s}Z`,'#9E9BAD');
  pth(g,`M${-2*s} ${-2*s} Q${8*s} ${-6*s} ${16*s} ${2*s} Q${6*s} ${6*s} ${-2*s} ${-2*s}Z`,'#8A8799');C_(g,-10*s,-6*s,8*s,'#8A8799');ell(g,-11*s,1*s,7*s,4*s,'#8BB8A8');ell(g,-12*s,2*s,5*s,2.6*s,'#B39AC9');
  pth(g,`M${-17*s} ${-6*s} L${-21*s} ${-4.5*s} L${-17*s} ${-3.5*s}Z`,'#F39A4A');sleepy(g,s,-11,-7);R_(g,-4*s,9*s,1.6*s,5*s,.8*s,'#E9863E');R_(g,2*s,9*s,1.6*s,5*s,.8*s,'#E9863E');zz(g,s,8,-12);}

function brick(g: SVGGElement, s: number){shadow(g,s,1.05);pth(g,`M${-17*s} ${-1*s} L${-11*s} ${-8*s} L${18*s} ${-8*s} L${12*s} ${-1*s}Z`,'#D47A62');R_(g,-17*s,-1*s,29*s,14*s,1.5*s,'#C0644E');pth(g,`M${12*s} ${-1*s} L${18*s} ${-8*s} L${18*s} ${6*s} L${12*s} ${13*s}Z`,'#A65443');
  for(const x of [-10,-2.5,5])ell(g,x*s,-4.5*s,2.4*s,1.3*s,'#8E4536');R_(g,-15*s,1*s,10*s,2.4*s,1.2*s,'#D47A62');}

function bottle(g: SVGGElement, s: number){shadow(g,s);const q=el('g',{transform:'rotate(-20)'},g);R_(q,-16*s,-6*s,22*s,13*s,5*s,'#7CC28E');pth(q,`M${6*s} ${-4*s} Q${10*s} ${-3*s} ${11*s} ${-2.5*s} L${11*s} ${2.5*s} Q${10*s} ${3*s} ${6*s} ${5*s}Z`,'#7CC28E');
  R_(q,11*s,-3*s,4*s,6*s,1*s,'#4F9EC8');R_(q,-14*s,-4*s,18*s,3*s,1.5*s,'#A6DDB4');R_(q,-9*s,-6*s,7*s,13*s,0,'#F4F3F8');}

function leafDry(g: SVGGElement, s: number){shadow(g,s);const q=el('g',{transform:'rotate(-25)'},g);pth(q,`M${-17*s} 0 Q${-6*s} ${-14*s} ${14*s} ${-2*s} Q${-2*s} ${12*s} ${-17*s} 0Z`,'#E59A4E');pth(q,`M${-17*s} 0 Q${-6*s} ${-14*s} ${14*s} ${-2*s} Q${-2*s} ${-2*s} ${-17*s} 0Z`,'#EEAE66');
  pth(q,`M${-21*s} ${1*s} L${12*s} ${-1.5*s} M${-6*s} ${-0.5*s} l${4*s} ${-5*s} M${2*s} ${-1*s} l${4*s} ${-5*s} M${-4*s} 0 l${4*s} ${4.5*s}`,'none',{stroke:'#B96E33','stroke-width':1.2*s,'stroke-linecap':'round'});}

function mug(g: SVGGElement, s: number){shadow(g,s);pth(g,`M${10*s} ${-4*s} a${6*s} ${6*s} 0 1 1 0 ${11*s}`,'none',{stroke:'#E3E1EA','stroke-width':3.4*s});R_(g,-12*s,-8*s,23*s,22*s,5*s,'#F4F3F8');R_(g,-12*s,-8*s,7*s,22*s,3.5*s,'#FFFFFF');
  pth(g,`M0 ${7*s} C${-6*s} ${2*s} ${-4*s} ${-3*s} 0 ${0} C${4*s} ${-3*s} ${6*s} ${2*s} 0 ${7*s}Z`,'#EE6B6E');ell(g,0,-8*s,11.5*s,2.6*s,'#9C6B4E');
  for(const x of [-5,2])pth(g,`M${x*s} ${-12*s} q${-3*s} ${-4*s} 0 ${-8*s} q${3*s} ${-4*s} 0 ${-8*s}`,'none',{stroke:'rgba(255,255,255,.6)','stroke-width':1.8*s,'stroke-linecap':'round'});}

function tomato(g: SVGGElement, s: number){shadow(g,s);ell(g,0,1*s,16*s,13.5*s,'#EE6B6E');ell(g,-5*s,-3*s,8*s,6*s,'#F58B8B');ell(g,-8*s,-5*s,2.5*s,1.6*s,'#FBC2C2');
  pth(g,`M0 ${-11*s} L${-7*s} ${-14*s} L${-2*s} ${-10*s} L${-5*s} ${-6*s} L0 ${-9*s} L${5*s} ${-6*s} L${2*s} ${-10*s} L${7*s} ${-14*s}Z`,'#6FB24E');R_(g,-1*s,-17*s,2.2*s,6*s,1*s,'#5E9450');}

function egg(g: SVGGElement, s: number){pth(g,`M${-17*s} ${4*s} C${-19*s} ${-6*s} ${-8*s} ${-10*s} ${-1*s} ${-8*s} C${6*s} ${-12*s} ${18*s} ${-6*s} ${16*s} ${3*s} C${15*s} ${11*s} ${4*s} ${13*s} ${-3*s} ${11*s} C${-10*s} ${13*s} ${-16*s} ${10*s} ${-17*s} ${4*s}Z`,'#F7F3EC');
  pth(g,`M${-15*s} ${6*s} C${-8*s} ${11*s} ${8*s} ${12*s} ${15.5*s} ${4*s} C${15*s} ${11*s} ${4*s} ${13*s} ${-3*s} ${11*s} C${-10*s} ${13*s} ${-15*s} ${10*s} ${-15*s} ${6*s}Z`,'#E3DDD0');
  C_(g,1*s,0,7*s,'#F2B731');C_(g,-1*s,-2*s,4.5*s,'#F9CE47');C_(g,-2.5*s,-3.2*s,1.4*s,'#FDE7A2');}

function cheese(g: SVGGElement, s: number){shadow(g,s);pth(g,`M${-16*s} ${0} L${14*s} ${-10*s} L${16*s} ${0}Z`,'#F9DC6C');pth(g,`M${-16*s} 0 L${16*s} 0 L${16*s} ${13*s} L${-16*s} ${13*s}Z`,'#F2C14E');
  pth(g,`M${14*s} ${-10*s} L${16*s} 0 L${16*s} ${13*s}`,'none');for(const [x,y,r] of [[-9,6,2.6],[0,9,1.8],[6,4,3],[12,10,1.6]])C_(g,x*s,y*s,r*s,'#DDA63A');ell(g,3*s,-3*s,2.4*s,1*s,'#E9C04F');}

function cookie(g: SVGGElement, s: number){shadow(g,s);C_(g,0,1*s,15*s,'#C98A52');C_(g,-1.5*s,-0.5*s,13*s,'#DDA066');for(const [x,y] of [[-6,-5],[3,-7],[7,1],[-2,3],[-8,4],[4,8]])pth(g,`M${x*s} ${(y-1.8)*s} l${2*s} ${1.4*s} l${-.6*s} ${2.4*s} l${-2.6*s} ${0} l${-.6*s} ${-2.4*s}Z`,'#6E4532');
  C_(g,-6*s,-8*s,1.5*s,'#EBB884');}

function spoon(g: SVGGElement, s: number){shadow(g,s,1.1);const q=el('g',{transform:'rotate(-30)'},g);R_(q,-20*s,-2.2*s,26*s,4.4*s,2.2*s,'#C98A52');ell(q,12*s,0,9*s,6*s,'#C98A52');ell(q,12*s,-.5*s,6.5*s,4*s,'#B57843');R_(q,-18*s,-2.2*s,20*s,1.6*s,.8*s,'#DDA066');}

function nut(g: SVGGElement, s: number){shadow(g,s);const hex=(r: number,y: number)=>Array.from({length:6},(_,k)=>{const a=(k*60+30)*Math.PI/180;return `${(Math.cos(a)*r)*s} ${(Math.sin(a)*r*0.75+y)*s}`;}).join(' L');
  pth(g,`M${hex(15,6)}Z`,'#7E7B8C');pth(g,`M${hex(15,0)}Z`,'#A3A0B1');ell(g,0,0,6.5*s,4.8*s,'#5A5862');ell(g,0,1*s,6.5*s,3.4*s,'#3C4046');pth(g,`M${-12*s} ${-5*s} L${-6*s} ${-9.5*s}`,'none',{stroke:'#BEBBCB','stroke-width':1.8*s,'stroke-linecap':'round'});}

function box(g: SVGGElement, s: number){shadow(g,s,1.05);R_(g,-15*s,-5*s,24*s,19*s,1.5*s,'#C99A63');pth(g,`M${9*s} ${-5*s} L${16*s} ${-11*s} L${16*s} ${8*s} L${9*s} ${14*s}Z`,'#B4844F');pth(g,`M${-15*s} ${-5*s} L${-8*s} ${-11*s} L${16*s} ${-11*s} L${9*s} ${-5*s}Z`,'#DDB079');
  pth(g,`M${-3*s} ${-11*s} L${3.5*s} ${-11*s} L${-2.5*s} ${-5*s} L${-9*s} ${-5*s}Z`,'#E9D3A8');R_(g,-9*s,-5*s,6.5*s,7*s,0,'#E9D3A8');pth(g,`M${-12*s} ${6*s} h${6*s} M${-12*s} ${9*s} h${4*s}`,'none',{stroke:'#A87A47','stroke-width':1.2*s,'stroke-linecap':'round'});}

function spider(g: SVGGElement, s: number){shadow(g,s);for(const k of [-1,1])for(const [a,b,c2,d2] of [[6,0,15,-7],[6,3,17,0],[6,6,16,8],[5,8,12,13]])pth(g,`M${k*a*s} ${b*s} Q${k*(c2-2)*s} ${(d2-6)*s} ${k*c2*s} ${(d2+5)*s}`,'none',{stroke:'#5A5070','stroke-width':2*s,'stroke-linecap':'round'});
  ell(g,0,4*s,11*s,9*s,'#6E6488');ell(g,-2*s,1*s,6*s,4*s,'#857BA0');C_(g,0,-6*s,6.5*s,'#6E6488');sleepy(g,s,-2.6,-6,2.2,'#F4F3F8');sleepy(g,s,2.6,-6,2.2,'#F4F3F8');ell(g,-4.5*s,-3.5*s,1.4*s,.8*s,'#F4AFBE');ell(g,4.5*s,-3.5*s,1.4*s,.8*s,'#F4AFBE');zz(g,s,9,-12);}

function bulb(g: SVGGElement, s: number){shadow(g,s);const q=el('g',{transform:'rotate(-60)'},g);pth(q,`M${-5*s} ${4*s} C${-5*s} ${0} ${-10*s} ${-2*s} ${-10*s} ${-8*s} A${10*s} ${10*s} 0 0 1 ${10*s} ${-8*s} C${10*s} ${-2*s} ${5*s} ${0} ${5*s} ${4*s}Z`,'#F9DC6C');
  pth(q,`M${-6*s} ${-10*s} A${6*s} ${6*s} 0 0 1 ${-1*s} ${-15*s}`,'none',{stroke:'#FDF0BE','stroke-width':2*s,'stroke-linecap':'round'});R_(q,-5.5*s,4*s,11*s,4*s,1.5*s,'#B9B6C3');R_(q,-5*s,8*s,10*s,3.5*s,1.5*s,'#A3A0B1');R_(q,-2.5*s,11.5*s,5*s,2.5*s,1*s,'#5A5862');}

function paint(g: SVGGElement, s: number){shadow(g,s);R_(g,-13*s,-8*s,26*s,22*s,2*s,'#6CA8D9');R_(g,-13*s,-8*s,8*s,22*s,2*s,'#86BBE6');ell(g,0,-8*s,13*s,3.5*s,'#B9B6C3');ell(g,0,-8*s,10*s,2.4*s,'#5C93D6');
  pth(g,`M${4*s} ${-8*s} Q${5*s} ${-3*s} ${4.5*s} ${0} a${1.6*s} ${1.6*s} 0 0 0 ${3.2*s} 0 Q${7.5*s} ${-4*s} ${8*s} ${-7*s}Z`,'#5C93D6');R_(g,-9*s,0,18*s,7*s,1.5*s,'#F4F3F8');pth(g,`M${-12*s} ${-6*s} Q0 ${-22*s} ${12*s} ${-6*s}`,'none',{stroke:'#9E9BAD','stroke-width':1.4*s});}

function screw(g: SVGGElement, s: number){shadow(g,s);const q=el('g',{transform:'rotate(-40)'},g);R_(q,-3*s,-6*s,6*s,24*s,1*s,'#A3A0B1');for(let i=0;i<5;i++)pth(q,`M${-3.5*s} ${(-3+i*4.4)*s} L${3.5*s} ${(-1+i*4.4)*s}`,'none',{stroke:'#7E7B8C','stroke-width':1.4*s,'stroke-linecap':'round'});
  pth(q,`M${-3*s} ${18*s} L0 ${22*s} L${3*s} ${18*s}Z`,'#A3A0B1');R_(q,-8*s,-11*s,16*s,6*s,3*s,'#BEBBCB');pth(q,`M${-4*s} ${-8*s} h${8*s}`,'none',{stroke:'#7E7B8C','stroke-width':1.6*s,'stroke-linecap':'round'});}

/** Casillas ocupadas por id (config.ts), con su tierrita alrededor. */
const DRAW: Record<string, (g: SVGGElement, s: number) => void> = {
  ratita: mouse, lata: can, pepita: nugget, piedra: rock, setas: mushroom, caracol: snail, hueso: bone, cristal: crystal, engranaje: gear,
  patito: duck, jabon: soap, cepillo: brush, esponja: sponge, papel: roll, champu: shampoo,
  alcantarilla: manhole, cono: cone, palomita: pigeon, ladrillo: brick, botella: bottle, hoja: leafDry,
  taza: mug, tomate: tomato, huevo: egg, queso: cheese, galleta: cookie, cuchara: spoon,
  tuerca: nut, caja: box, arana: spider, foco: bulb, pintura: paint, tornillo: screw,
};
/** Las del jardín ya traen su tierra; a las demás se les añade. */
const OWN_DIRT = new Set(['lata', 'pepita', 'piedra', 'setas', 'caracol', 'hueso', 'cristal', 'engranaje']);
export function drawObject(g: SVGGElement, object: string, s: number, dirt: string): void {
  setDirt(dirt);
  DRAW[object]?.(g, s);
  if (!OWN_DIRT.has(object)) clumps(g, s, [[-14, 16, 9, 5], [12, 16, 11, 5.5]]);
}


// ——— Fuentes y destinos ———

function pump(g: SVGGElement, s: number, color = 'azul'){
  el('rect',{x:-28*s,y:16*s,width:56*s,height:13*s,rx:3*s,fill:'#BDB9C7'},g);el('rect',{x:-28*s,y:16*s,width:56*s,height:7*s,rx:3*s,fill:'#D4D2DB'},g);
  el('path',{d:`M${-4*s} ${-24*s} C${-4*s} ${-48*s} ${-34*s} ${-50*s} ${-38*s} ${-28*s}`,fill:'none',stroke:'#5E9450','stroke-width':6*s,'stroke-linecap':'round'},g);
  el('circle',{cx:-38*s,cy:-27*s,r:4.5*s,fill:'#5E9450'},g);
  el('rect',{x:-12*s,y:-22*s,width:24*s,height:40*s,rx:3*s,fill:'#6FA55E'},g);el('rect',{x:-12*s,y:-22*s,width:9*s,height:40*s,rx:3*s,fill:'#85BA72'},g);
  el('rect',{x:-16*s,y:-28*s,width:32*s,height:9*s,rx:4*s,fill:'#5E9450'},g);el('ellipse',{cx:0,cy:-28*s,rx:13*s,ry:3.6*s,fill:'#4A7A3F'},g);
  el('ellipse',{cx:0,cy:-28.5*s,rx:9*s,ry:2.4*s,fill:WATER[color][0]},g);el('path',{d:`M${-2*s} ${-31*s} q${2*s} ${-6*s} ${4*s} 0z`,fill:WATER[color][0]},g);
  el('rect',{x:-16*s,y:8*s,width:32*s,height:7*s,rx:3*s,fill:'#5E9450'},g);
}

function cat(g: SVGGElement, x: number, y: number, s: number, coat: string[], flip: boolean, happy: boolean){const c=el('g',{transform:`translate(${x} ${y}) scale(${flip?-s:s} ${s})`},g);
  el('path',{d:'M8 18 C20 20 24 10 20 2',fill:'none',stroke:coat[1],'stroke-width':4.5,'stroke-linecap':'round'},c);
  el('path',{d:'M-10 19 C-12 6 -7 -3 0 -3 C8 -3 12 6 10 19Z',fill:coat[0]},c);el('ellipse',{cx:-1,cy:11,rx:5,ry:7,fill:coat[2]},c);
  el('path',{d:'M-13 -13 L-12 -25 L-3 -18Z M13 -13 L12 -25 L3 -18Z',fill:coat[0]},c);el('path',{d:'M-11 -15 L-10.5 -21.5 L-6 -18Z M11 -15 L10.5 -21.5 L6 -18Z',fill:'#F2B3BE'},c);
  el('ellipse',{cx:0,cy:-10,rx:13.5,ry:11,fill:coat[0]},c);el('ellipse',{cx:0,cy:-5,rx:8,ry:5.5,fill:coat[2]},c);
  if(coat[3])for(const dx of [-4,0,4])el('path',{d:`M${dx} -20 v4`,stroke:coat[3],'stroke-width':2,'stroke-linecap':'round'},c);
  for(const ex of [-5.5,5.5])el('path',{d:happy?`M${ex-2.6} -10 q2.6 -3 5.2 0`:`M${ex} -10 m-1.6 0 a1.6 1.9 0 1 0 3.2 0 a1.6 1.9 0 1 0 -3.2 0`,fill:happy?'none':'#3B3340',stroke:happy?'#3B3340':'none','stroke-width':1.6,'stroke-linecap':'round'},c);
  el('path',{d:'M-1.5 -6.5 h3 l-1.5 1.6z',fill:'#E58E9E'},c);el('path',{d:'M0 -5 q-2 2 -3.6 .6 M0 -5 q2 2 3.6 .6',fill:'none',stroke:'#3B3340','stroke-width':1},c);
  el('ellipse',{cx:-8.5,cy:-6,rx:2.4,ry:1.4,fill:'#F2B3BE'},c);el('ellipse',{cx:8.5,cy:-6,rx:2.4,ry:1.4,fill:'#F2B3BE'},c);
  el('ellipse',{cx:-5,cy:19,rx:3.6,ry:2.2,fill:coat[2]},c);el('ellipse',{cx:5,cy:19,rx:3.6,ry:2.2,fill:coat[2]},c);}

function bowl(g: SVGGElement, s: number, full: boolean, color = 'azul', compact = false){const orange=['#F2A766','#D98747','#FBE3C9','#D98747'],grey=['#B8B5C3','#9C99A8','#EEEDF2',''];
  if(!compact){cat(g,-31*s,-5*s,1.05*s,orange,false,full);cat(g,31*s,-5*s,1.05*s,grey,true,full);}
  el('ellipse',{cy:17*s,rx:22*s,ry:4*s,fill:'rgba(40,24,20,.3)'},g);
  el('path',{d:`M${-20*s} ${1*s} L${-15*s} ${16*s} Q0 ${19*s} ${15*s} ${16*s} L${20*s} ${1*s}Z`,fill:'#5C93D6'},g);
  el('path',{d:`M${-20*s} ${1*s} L${-17*s} ${10*s} Q0 ${13*s} ${17*s} ${10*s} L${20*s} ${1*s}Z`,fill:'#6FA6E4'},g);
  el('ellipse',{cy:1*s,rx:20*s,ry:5*s,fill:'#8DBAEE'},g);el('ellipse',{cy:1.5*s,rx:16*s,ry:3.6*s,fill:full?WATER[color][0]:'#4E5B78'},g);
  if(full){el('ellipse',{cx:-5*s,cy:.8*s,rx:5*s,ry:1*s,fill:WATER[color][1]},g);
    for(const [x,y,r] of [[-9,-7,1.8],[-3,-11,2.2],[6,-9,1.7],[10,-5,1.3]])el('circle',{cx:x*s,cy:y*s,r:r*s,fill:WATER[color][0]},g);
    for(const [x1,y1,x2,y2] of [[-8,-17,-10,-22],[0,-19,0,-25],[8,-17,10,-22]])el('path',{d:`M${x1*s} ${y1*s} L${x2*s} ${y2*s}`,stroke:'#F5C84C','stroke-width':2.2*s,'stroke-linecap':'round'},g);}
  const p=el('g',{transform:`translate(0 ${10*s})`,fill:'#FFFFFF'},g);el('ellipse',{cy:.8*s,rx:2.8*s,ry:2.2*s},p);for(const [x,y] of [[-3.4,-2],[-1.1,-3.4],[1.1,-3.4],[3.4,-2]])el('circle',{cx:x*s,cy:y*s,r:1*s},p);}

function faucetWall(g: SVGGElement, s: number){R_(g,-30*s,-20*s,12*s,22*s,3*s,chrome[1]);R_(g,-26*s,-14*s,30*s,10*s,5*s,chrome[0]);R_(g,-26*s,-14*s,30*s,4*s,2*s,chrome[2]);
  R_(g,-6*s,-14*s,12*s,40*s,5*s,chrome[0]);R_(g,-6*s,-14*s,4*s,40*s,2*s,chrome[2]);R_(g,-8*s,22*s,16*s,6*s,2*s,chrome[1]);
  for(const [x,c] of [[-20,'#EE6B6E'],[14,'#6CC6F0']] as [number,string][]){R_(g,(x-1.5)*s,-26*s,3*s,10*s,1.5*s,chrome[1]);R_(g,(x-7)*s,-30*s,14*s,5*s,2.5*s,chrome[0]);C_(g,x*s,-27.5*s,2*s,c);}
  R_(g,6*s,-12*s,10*s,6*s,2*s,chrome[1]);}

function hydrant(g: SVGGElement, s: number){R_(g,-18*s,20*s,36*s,8*s,3*s,'#C9504F');R_(g,-12*s,-14*s,24*s,36*s,5*s,'#EE6B6E');R_(g,-12*s,-14*s,8*s,36*s,4*s,'#F58B8B');
  pth(g,`M${-14*s} ${-14*s} Q${-14*s} ${-28*s} 0 ${-28*s} Q${14*s} ${-28*s} ${14*s} ${-14*s}Z`,'#E35A5D');R_(g,-3*s,-33*s,6*s,6*s,2*s,'#C9504F');R_(g,-16*s,-16*s,32*s,5*s,2.5*s,'#C9504F');
  for(const k of [-1,1]){R_(g,(k>0?12:-20)*s,-4*s,8*s,10*s,2*s,'#E35A5D');C_(g,k*20*s,1*s,3*s,'#C9504F');}C_(g,0,4*s,5*s,'#C9504F');C_(g,0,4*s,2.2*s,'#F58B8B');}

function faucetKitchen(g0: SVGGElement, s: number){const g=el('g',{transform:`translate(${-12*s} 0)`},g0);R_(g,-30*s,22*s,60*s,7*s,2*s,'#9C7353');R_(g,-30*s,20*s,60*s,4*s,2*s,'#B78A63');
  pth(g,`M${-20*s} ${20*s} V${-20*s} A${16*s} ${16*s} 0 0 1 ${12*s} ${-20*s} V${-8*s}`,'none',{stroke:chrome[1],'stroke-width':7*s,'stroke-linecap':'round'});
  pth(g,`M${-21.5*s} ${18*s} V${-20*s} A${14.5*s} ${14.5*s} 0 0 1 ${10.5*s} ${-21*s}`,'none',{stroke:chrome[2],'stroke-width':2*s,'stroke-linecap':'round'});
  R_(g,-27*s,10*s,14*s,10*s,3*s,chrome[0]);R_(g,-31*s,4*s,10*s,4*s,2*s,chrome[1]);R_(g,8*s,-10*s,8*s,6*s,2*s,chrome[0]);
  pth(g,`M${12*s} ${-4*s} V${16*s}`,'none',{stroke:WATER.azul[0],'stroke-width':4*s,'stroke-linecap':'round'});}

function boiler(g: SVGGElement, s: number){R_(g,-22*s,-40*s,44*s,62*s,14*s,'#9E9BAD');R_(g,-22*s,-40*s,14*s,62*s,8*s,'#B1AEBF');ell(g,0,-36*s,20*s,5*s,'#B1AEBF');
  for(const y of [-24,8])R_(g,-22*s,y*s,44*s,3*s,0,'#8A8799');C_(g,8*s,-10*s,8*s,'#E3E1EA');C_(g,8*s,-10*s,6*s,'#F4F3F8');pth(g,`M${8*s} ${-10*s} L${11*s} ${-14*s}`,'none',{stroke:'#EE6B6E','stroke-width':1.6*s,'stroke-linecap':'round'});
  R_(g,-6*s,20*s,12*s,8*s,2*s,chrome[1]);R_(g,-16*s,22*s,6*s,6*s,1.5*s,'#7E7B8C');R_(g,10*s,22*s,6*s,6*s,1.5*s,'#7E7B8C');}

function sink(g: SVGGElement, s: number, full: boolean, color = 'azul', compact = false){R_(g,-6*s,10*s,12*s,40*s,3*s,'#DCDBE3');pth(g,`M${-30*s} ${-6*s} H${30*s} Q${30*s} ${18*s} 0 ${18*s} Q${-30*s} ${18*s} ${-30*s} ${-6*s}Z`,'#ECEBF1');
  pth(g,`M${-30*s} ${-6*s} H${-18*s} Q${-16*s} ${14*s} 0 ${18*s} Q${-30*s} ${18*s} ${-30*s} ${-6*s}Z`,'#F7F7FA');R_(g,-32*s,-10*s,64*s,6*s,3*s,'#F7F7FA');
  ell(g,0,-4*s,24*s,3.5*s,full?WATER[color][0]:'#C9C7D3');if(full){ell(g,-8*s,-4.6*s,6*s,1*s,WATER[color][1]);for(const [x,y,r] of [[-8,-12,1.8],[4,-15,2.2],[12,-11,1.5]])C_(g,x*s,y*s,r*s,WATER[color][0]);}
  // patito sobre el borde y vaso
  if(compact)return;const d=el('g',{transform:`translate(${24*s} ${-14*s}) scale(${.42*s})`},g);duck(d,1);R_(g,-30*s,-22*s,9*s,12*s,2*s,'#8DB8C9');R_(g,-28*s,-30*s,2.4*s,10*s,1.2*s,'#F39A4A');}

function dogBowl(g: SVGGElement, s: number, full: boolean, color = 'azul', compact = false){// perrito (no se dibuja en la versión compacta)
  const c=el('g',{transform:`translate(${-30*s} ${-6*s}) scale(${1.05*s})`},compact?undefined:g);
  el('path',{d:'M8 18 C16 16 18 8 16 4',fill:'none',stroke:'#B07A52','stroke-width':4.5,'stroke-linecap':'round'},c);el('path',{d:'M-10 19 C-12 6 -7 -3 0 -3 C8 -3 12 6 10 19Z',fill:'#D9A06E'},c);ell(c,-1,11,5,7,'#F3DCC0');
  ell(c,0,-10,13,11,'#D9A06E');ell(c,0,-4,8,6,'#F3DCC0');pth(c,'M-12 -16 Q-20 -10 -15 0 Q-10 -4 -9 -12Z','#9C6A44');pth(c,'M12 -16 Q20 -10 15 0 Q10 -4 9 -12Z','#9C6A44');
  for(const ex of [-5,5])el('path',{d:full?`M${ex-2.6} -10 q2.6 -3 5.2 0`:`M${ex} -10 m-1.6 0 a1.6 1.9 0 1 0 3.2 0 a1.6 1.9 0 1 0 -3.2 0`,fill:full?'none':'#3B3340',stroke:full?'#3B3340':'none','stroke-width':1.6,'stroke-linecap':'round'},c);
  ell(c,0,-5.5,2.6,2,'#3B3340');if(full)pth(c,'M-1.5 -2 q1.5 4 3 0Z','#EE8FA0');ell(c,-8.5,-6,2.4,1.4,'#F2B3BE');ell(c,8.5,-6,2.4,1.4,'#F2B3BE');ell(c,-5,19,3.6,2.2,'#F3DCC0');ell(c,5,19,3.6,2.2,'#F3DCC0');
  ell(g,0,17*s,22*s,4*s,'rgba(0,0,0,.3)');pth(g,`M${-20*s} ${1*s} L${-15*s} ${16*s} Q0 ${19*s} ${15*s} ${16*s} L${20*s} ${1*s}Z`,'#EE6B6E');ell(g,0,1*s,20*s,5*s,'#F58B8B');ell(g,0,1.5*s,16*s,3.6*s,full?WATER[color][0]:'#5A5862');
  if(full)for(const [x,y,r] of [[-6,-8,1.8],[3,-11,2.2],[10,-6,1.5]])C_(g,x*s,y*s,r*s,WATER[color][0]);
  const p=el('g',{transform:`translate(0 ${10*s})`,fill:'#FFFFFF'},g);ell(p,0,.8*s,2.8*s,2.2*s,'#fff');for(const [x,y] of [[-3.4,-2],[-1.1,-3.4],[1.1,-3.4],[3.4,-2]])C_(p,x*s,y*s,1*s,'#fff');}

function pot(g: SVGGElement, s: number, full: boolean, color = 'azul'){R_(g,-36*s,22*s,72*s,10*s,2*s,'#5A5862');for(const x of [-18,18])ell(g,x*s,22*s,10*s,2.4*s,'#3C4046');
  pth(g,`M${-24*s} ${-4*s} H${24*s} V${14*s} Q${24*s} ${22*s} ${16*s} ${22*s} H${-16*s} Q${-24*s} ${22*s} ${-24*s} ${14*s}Z`,'#EE6B6E');pth(g,`M${-24*s} ${-4*s} H${-14*s} V${22*s} H${-16*s} Q${-24*s} ${22*s} ${-24*s} ${14*s}Z`,'#F58B8B');
  for(const k of [-1,1])R_(g,(k>0?24:-32)*s,0,8*s,5*s,2.5*s,'#C9504F');R_(g,-26*s,-7*s,52*s,5*s,2.5*s,'#F58B8B');ell(g,0,-5*s,22*s,2.6*s,full?WATER[color][0]:'#8E3B3D');
  if(full)for(const x of [-10,0,10])pth(g,`M${x*s} ${-12*s} q${-3*s} ${-4*s} 0 ${-8*s} q${3*s} ${-4*s} 0 ${-8*s}`,'none',{stroke:'rgba(255,255,255,.55)','stroke-width':2*s,'stroke-linecap':'round'});
  C_(g,8*s,8*s,2.4*s,'#F9CBD7');}

function washer(g: SVGGElement, s: number, full: boolean, color = 'azul'){R_(g,-30*s,-12*s,60*s,58*s,6*s,'#E3E1EA');R_(g,-30*s,-12*s,60*s,12*s,6*s,'#F4F3F8');R_(g,-30*s,-4*s,60*s,4*s,0,'#F4F3F8');
  R_(g,-24*s,-8*s,16*s,4*s,2*s,'#B9B6C3');C_(g,14*s,-6*s,3*s,'#86C764');C_(g,22*s,-6*s,3*s,'#B9B6C3');
  C_(g,0,22*s,17*s,'#B9B6C3');C_(g,0,22*s,13*s,'#4E5B78');if(full){
    // Agua subiendo en el tambor
    pth(g,`M${-13*s} ${28*s} Q${-6*s} ${22*s} 0 ${26*s} T${13*s} ${25*s} A${13*s} ${13*s} 0 0 1 ${-13*s} ${28*s}Z`,WATER[color][0]);
    pth(g,`M${-11*s} ${26*s} Q${-4*s} ${21*s} 0 ${24*s} T${11*s} ${23*s} A${11*s} ${11*s} 0 0 1 ${-11*s} ${26*s}Z`,WATER[color][1] || WATER[color][0]);
    for(const [x,y,r] of [[-4,29,2.2],[5,31,1.6],[2,26,1.2],[-7,32,1.2]])C_(g,x*s,y*s,r*s,'rgba(255,255,255,.8)');
  }pth(g,`M${-8*s} ${14*s} A${10*s} ${10*s} 0 0 1 ${3*s} ${11*s}`,'none',{stroke:'rgba(255,255,255,.35)','stroke-width':2.4*s,'stroke-linecap':'round'});}

export { bush, flower, daisy, leafP, R_, C_, pump, bowl, faucetWall, hydrant, faucetKitchen, boiler, sink, dogBowl, pot, washer };
