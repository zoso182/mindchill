import type { EnvironmentId } from '../config';
import { boiler, bowl, bush, C_, daisy, dogBowl, el, ell, faucetKitchen, faucetWall, flower, hydrant, leafP, pot, pth, pump, R_, sink, washer } from './art';

/**
 * Fondos de cada ambiente: pared arriba (hasta y≈112), suelo con el marco
 * del tablero y una franja de adorno abajo. Ancho fijo de 370; el alto
 * cambia con la pantalla.
 */

/** Marco del tablero (con su margen). */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export interface Scenery {
  /** Color de la tierrita de las casillas ocupadas. */
  dirt: string;
  /** Oscurecido extra del fondo (para que no haya tanto salto entre ambientes). */
  dim: number;
  /** Color de las casillas del tablero. */
  tile: string;
  bg(sc: SVGGElement, SW: number, SH: number, F: Frame): void;
  src(g: SVGGElement, s: number, color: string): void;
  dst(g: SVGGElement, s: number, full: boolean, color: string, compact: boolean): void;
  front(sc: SVGGElement, SW: number, SH: number): void;
  front2?(sc: SVGGElement, SW: number, SH: number): void;
}

export const SCENERY: Record<EnvironmentId, Scenery> = {
 jardin:{dirt:'#7A5242',dim:0,tile:'#4E3836',
  bg(sc,SW,SH,F){el('rect',{width:SW,height:SH,fill:'#6B4D49'},sc);
   for(let r=0;r<5;r++)for(let c=-1;c<9;c++){const x=c*48+(r%2?24:0),y=r*20+2;el('rect',{x:x+2,y,width:44,height:17,rx:4,fill:(r+c)%3?'#7A5853':'#74534E'},sc);}
   for(const [x,y,a,l,c] of [[30,0,70,26,'#7BA35E'],[40,0,110,22,'#8DB56C'],[120,0,80,20,'#7BA35E'],[175,0,100,24,'#8DB56C'],[190,0,60,18,'#7BA35E'],[250,0,95,20,'#7BA35E']] as [number,number,number,number,string][])leafP(sc,x,y,a,l,c);
   bush(sc,330,72,1.5);flower(sc,318,58,12);flower(sc,352,46,10);flower(sc,345,78,8);
   el('path',{d:'M0 96 Q30 88 60 96 T120 96 T180 96 T240 96 T300 96 T370 96 V116 H0Z',fill:'#7BA35E'},sc);for(let i=0;i<26;i++){const x=i*15+4;el('path',{d:`M${x} 100 l3 -8 l3 8z`,fill:'#8DB56C'},sc);}
   el('path',{d:`M0 110 H${SW} V${SH} H0Z`,fill:'#7A5652'},sc);R_(sc,F.x,F.y,F.w,F.h,F.r,'#5E4340');
   for(const [x,y,r] of [[30,200,3],[340,260,2.5],[26,420,2.6],[345,480,3],[180,555,2.4]])if(y<SH)C_(sc,x,y,r,'#8A6460');},
  src:(g,s,color)=>pump(g,s,color),dst:bowl,
  front(sc,_SW,SH){el('path',{d:`M0 ${SH-40} Q40 ${SH-52} 80 ${SH-40} T160 ${SH-40} T240 ${SH-40} T320 ${SH-40} T400 ${SH-40} V${SH} H0Z`,fill:'#7BA35E'},sc);},
  front2(sc,SW,SH){bush(sc,30,SH-34,1.1);bush(sc,SW-26,SH-30,1);daisy(sc,64,SH-22,7);daisy(sc,96,SH-14,6);daisy(sc,SW-80,SH-16,6.5);}},
 bano:{dirt:'#68747F',dim:0.3,tile:'#4A5662',
  bg(sc,SW,SH,F){el('rect',{width:SW,height:SH,fill:'#B9C1CB'},sc);for(let r=0;r<5;r++)for(let c=0;c<14;c++)R_(sc,c*28+1,r*22+1,26,20,4,(r+c)%2?'#C7CED7':'#C1C8D2');
   R_(sc,250,26,90,6,3,'#B9B6C3');R_(sc,262,30,44,50,6,'#E9A9B9');R_(sc,262,30,16,50,6,'#F2BFCB');for(const y of [64,70])R_(sc,262,y,44,3,0,'#D98FA2');
   R_(sc,120,40,80,6,3,'#E3E1EA');R_(sc,128,24,10,16,3,'#86C764');R_(sc,144,20,12,20,4,'#B39AF0');R_(sc,162,30,16,10,4,'#F4AFBE');
   R_(sc,0,98,SW,14,0,'#9AA4B0');el('path',{d:`M0 110 H${SW} V${SH} H0Z`,fill:'#6B7683'},sc);for(let r=0;112+r*40<SH;r++)for(let c=0;c<10;c++)R_(sc,c*40+1,112+r*40+1,38,38,4,(r+c)%2?'#6F7A87':'#67727F');
   R_(sc,F.x,F.y,F.w,F.h,F.r,'#5A6571');},
  src:(g,s)=>faucetWall(g,s),dst:sink,
  front(sc,SW,SH){R_(sc,0,SH-44,SW,44,0,'#7E8996');R_(sc,30,SH-34,90,30,10,'#8DB8C9');for(let i=0;i<7;i++)R_(sc,36+i*12,SH-30,6,22,3,'#A6CCDA');}},
 calle:{dirt:'#5E5E67',dim:0.12,tile:'#3F3F46',
  bg(sc,SW,SH,F){el('rect',{width:SW,height:SH,fill:'#9D8F86'},sc);for(let r=0;r<4;r++)R_(sc,0,r*18+8,SW,2,0,'#93857C');
   for(const x of [120,250]){R_(sc,x,10,58,46,4,'#7E726B');R_(sc,x+4,14,50,38,3,'#8FB8CF');R_(sc,x+4,14,50,14,3,'#A6CCDA');R_(sc,x+27,14,4,38,0,'#7E726B');pth(sc,`M${x-4} 8 H${x+62} L${x+56} 0 H${x+2}Z`,'#EE6B6E');}
   R_(sc,0,72,SW,40,0,'#A8A8B1');for(let i=0;i<10;i++)R_(sc,i*42,72,2,40,0,'#9898A2');R_(sc,0,106,SW,8,0,'#85858F');
   R_(sc,340,0,6,104,3,'#5A5862');pth(sc,'M343 4 Q343 -4 330 -2','none',{stroke:'#5A5862','stroke-width':5});
   el('path',{d:`M0 114 H${SW} V${SH} H0Z`,fill:'#55555D'},sc);R_(sc,F.x,F.y,F.w,F.h,F.r,'#4A4A52');
   for(let i=0;128+i*46<SH;i++){R_(sc,5,128+i*46,4,24,2,'#E8E5DC');R_(sc,SW-9,128+i*46,4,24,2,'#E8E5DC');}},
  src:(g,s)=>hydrant(g,s),dst:dogBowl,
  front(sc,SW,SH){R_(sc,0,SH-48,SW,6,0,'#85858F');R_(sc,0,SH-42,SW,42,0,'#A8A8B1');for(let i=0;i<10;i++)R_(sc,i*42,SH-42,2,42,0,'#9898A2');
   const t=el('g',{transform:`translate(40 ${SH-30})`},sc);R_(t,-14,0,28,26,4,'#B07A52');bush(t,0,-12,.9);const t2=el('g',{transform:`translate(${SW-40} ${SH-30})`},sc);R_(t2,-14,0,28,26,4,'#B07A52');bush(t2,0,-12,.9);}},
 cocina:{dirt:'#7A6352',dim:0.18,tile:'#513F34',
  bg(sc,SW,SH,F){el('rect',{width:SW,height:SH,fill:'#A3BCB0'},sc);for(let r=0;r<5;r++)for(let c=0;c<16;c++)R_(sc,c*24+1,r*24-6,22,22,3,(r+c)%2?'#AFC6BA':'#A8C1B4');
   R_(sc,140,34,120,7,3,'#9C7353');for(const [x,c,hh] of [[150,'#F2C14E',22],[176,'#EE6B6E',18],[200,'#86C764',24],[226,'#F4F3F8',20]] as [number,string,number][]){R_(sc,x,34-hh,18,hh,4,'rgba(255,255,255,.55)');R_(sc,x+2,34-hh*0.65,14,hh*0.65-2,3,c);R_(sc,x-1,34-hh-4,20,5,2,'#C98A52');}
   C_(sc,320,40,16,'#5A5862');C_(sc,320,40,12,'#6E6E78');R_(sc,334,36,26,6,3,'#5A5862');
   R_(sc,0,94,SW,20,3,'#B78A63');R_(sc,0,94,SW,6,3,'#C99B72');
   el('path',{d:`M0 112 H${SW} V${SH} H0Z`,fill:'#6E5747'},sc);for(let i=0;112+i*36<SH;i++){R_(sc,0,112+i*36,SW,2,0,'#64503F');R_(sc,(i*97)%SW,112+i*36,2,36,0,'#64503F');}
   R_(sc,F.x,F.y,F.w,F.h,F.r,'#5F4A3D');},
  src:(g,s)=>faucetKitchen(g,s),dst:pot,
  front(sc,SW,SH){R_(sc,0,SH-46,SW,46,0,'#7A6150');R_(sc,0,SH-46,SW,5,0,'#86705F');R_(sc,22,SH-30,60,24,12,'#C9504F');for(let i=0;i<4;i++)R_(sc,28+i*14,SH-30,7,24,0,'#D9655E');}},
 sotano:{dirt:'#575C64',dim:0,tile:'#383C42',
  bg(sc,SW,SH,F){el('rect',{width:SW,height:SH,fill:'#5F636B'},sc);for(let r=0;r<5;r++)for(let c=-1;c<8;c++)R_(sc,c*56+(r%2?28:0)+2,r*22+2,52,19,3,(r+c)%3?'#676B73':'#62666E');
   R_(sc,150,14,70,36,4,'#4B4F57');R_(sc,154,18,62,28,3,'#8FB8CF');R_(sc,154,18,62,10,3,'#A6CCDA');R_(sc,183,18,4,28,0,'#4B4F57');pth(sc,'M154 46 L130 112 H250 L216 46Z','rgba(166,204,218,.10)');
   R_(sc,0,60,SW,9,4,'#B87A55');R_(sc,0,60,SW,3,1.5,'#CF9470');for(const x of [70,290])R_(sc,x,56,10,17,3,'#9C6446');
   pth(sc,'M300 0 V28','none',{stroke:'#3C4046','stroke-width':2});C_(sc,300,40,24,'rgba(249,220,108,.12)');R_(sc,295,26,10,6,2,'#9E9BAD');C_(sc,300,38,7,'#F9DC6C');
   R_(sc,0,98,SW,14,0,'#52565E');el('path',{d:`M0 110 H${SW} V${SH} H0Z`,fill:'#4B4F57'},sc);for(const [x,y,w] of [[30,180,40],[300,300,30],[60,500,26]])R_(sc,x,y,w,2,1,'#565A62');
   R_(sc,F.x,F.y,F.w,F.h,F.r,'#42464D');},
  src:(g,s)=>boiler(g,s),dst:washer,
  front(sc,SW,SH){R_(sc,0,SH-46,SW,46,0,'#52565E');ell(sc,60,SH-20,34,8,'rgba(62,193,238,.25)');const b=el('g',{transform:`translate(${SW-46} ${SH-34})`},sc);pth(b,'M-14 0 H14 L11 26 H-11Z','#F2C14E');R_(b,-15,-2,30,5,2,'#E3B53A');R_(b,-2,-34,4,34,2,'#C98A52');R_(b,-8,-38,16,6,3,'#9E9BAD');}},
};
