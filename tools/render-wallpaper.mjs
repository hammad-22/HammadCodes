// Renders the original HammadOS wallpapers with a small ray marcher.
// Only needed to regenerate assets/wallpapers; the site itself never runs this.
//   node tools/render-wallpaper.mjs <scene> <width> <height> <out.webp> [quality]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('@playwright/test')); } catch { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }

const [scene = 'meadow', W = 960, H = 540, out = '/tmp/w.webp', q = 0.9] = process.argv.slice(2);
const SCENES = {
  meadow: { sun: [-0.55, 0.62, -0.35], sunCol: [1.45, 1.33, 1.08], zen: [0.055, 0.25, 0.72], hor: [0.55, 0.79, 0.98], amb: [0.42, 0.56, 0.78], cover: 0.0, stars: 0, exp: 1.0, grass: 1 },
  golden: { sun: [0.55, 0.16, 0.8], sunCol: [2.1, 1.05, 0.45], zen: [0.16, 0.2, 0.46], hor: [1.0, 0.58, 0.28], amb: [0.36, 0.32, 0.46], cover: 0.02, stars: 0, exp: 1.0, grass: 0.8 },
  night: { sun: [-0.5, 0.5, 0.45], sunCol: [0.26, 0.34, 0.55], zen: [0.008, 0.016, 0.06], hor: [0.05, 0.1, 0.22], amb: [0.05, 0.08, 0.17], cover: -0.05, stars: 1, exp: 1.25, grass: 0.7 },
};
const S = SCENES[scene];
const vec = (a) => `vec3(${a.map((n) => n.toFixed(4)).join(',')})`;
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform vec2 R; uniform vec2 off;
const vec3 SUN=normalize(${vec(S.sun)}); const vec3 SC=${vec(S.sunCol)}; const vec3 ZEN=${vec(S.zen)}; const vec3 HOR=${vec(S.hor)}; const vec3 AMB=${vec(S.amb)};
uint hs(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;return v.x;}
float h3(vec3 p){return float(hs(uvec3(ivec3(p)+ivec3(20000)))&0xffffffu)/16777215.;}
float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float n2(vec2 p){return n3(vec3(p,7.));}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fbm3(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*n3(p);p=p*2.03+vec3(3.1,1.7,5.3);a*=.5;}return s;}
float g(float x){return exp(-x*x);}
// Terrain: one long hill cresting right of centre, a lower shoulder on the left, soft rises beyond.
float ter(vec2 p){float x=p.x,z=p.y;
 float h=7.6*g((x-13.-z*.12)/21.)*g((z-34.)/19.);
 h+=4.6*g((x+27.)/17.)*g((z-52.)/20.);
 h+=5.4*g((x-52.)/26.)*g((z-82.)/26.)+6.*g((x+20.)/40.)*g((z-125.)/30.);
 h+=.7*sin(x*.07+1.)*sin(z*.06); return h+.25*(fbm2(p*.09)-.5);}
vec3 nor(vec2 p,float e){return normalize(vec3(ter(p-vec2(e,0))-ter(p+vec2(e,0)),2.*e,ter(p-vec2(0,e))-ter(p+vec2(0,e))));}
float path(vec2 p){float z=p.y;float c=1.5+5.5*sin(z*.105+.35)+z*.23;float w=.34+.12*sin(z*.7);return smoothstep(w+.22,w-.08,abs(p.x-c+.3*(n2(p*1.3)-.5)));}
vec3 skyc(vec3 d){float t=pow(clamp(1.-d.y,0.,1.),3.2);vec3 c=mix(ZEN,HOR,t);float s=max(dot(d,SUN),0.);c+=SC*(.18*pow(s,8.)+.5*pow(s,90.));
 if(${S.stars}==1){vec3 q=d*230.;vec3 i=floor(q);float r=h3(i);float b=smoothstep(.42,.0,length(fract(q)-.5));c+=vec3(.85,.92,1.)*step(.9935,r)*b*(.4+1.6*fract(r*771.))*smoothstep(.02,.3,d.y);
  float m=smoothstep(.99935,.99952,dot(d,normalize(vec3(-.36,.36,1.))));float cr=1.-smoothstep(.99935,.99952,dot(d,normalize(vec3(-.347,.372,1.))));c+=vec3(1.1,1.08,.95)*m*cr;c+=vec3(.12,.15,.22)*pow(max(dot(d,normalize(vec3(-.36,.36,1.))),0.),220.);}
 return c;}
// Cumulus: puffy billows shaped by a hand-placed coverage map.
float cov(vec2 p){float c=-.36;
 c+=.62*g(length((p-vec2(-15.,46.))/vec2(11.,8.)));c+=.5*g(length((p-vec2(-3.,58.))/vec2(9.,7.)));
 c+=.56*g(length((p-vec2(25.,52.))/vec2(9.,7.)));c+=.46*g(length((p-vec2(6.,30.))/vec2(4.6,3.6)));c+=.42*g(length((p-vec2(-20.,27.))/vec2(4.6,3.4)));
 c+=.42*g(length((p-vec2(17.,27.))/vec2(3.6,2.6)));c+=.6*g((p.y-92.)/14.)*(fbm2(p*.07+3.)*1.7-.35);return c+${S.cover.toFixed(3)};}
const float B=8.2,T=15.;
float dens(vec3 p,int o){float h=(p.y-B)/(T-B);if(h<0.||h>1.)return 0.;float c=cov(p.xz);if(c<-.3)return 0.;
 float prof=smoothstep(0.,.08,h)*(1.-smoothstep(.25,1.,h));float bil=fbm3(p*.33+vec3(0,0,4.),o);
 return clamp((bil-.44+c*prof*.95-(1.-prof)*.34)*3.4,0.,1.);}
void main(){vec2 fc=gl_FragCoord.xy+off;vec2 uv=(fc-.5*R)/R.y; float asp=R.x/R.y; float zoom=asp<1.?1.18:1.28; if(asp<1.)uv.x+=.30;
 vec3 ro=vec3(0.,4.6,-6.);vec3 rd=normalize(vec3(uv.x,uv.y+.155,zoom)); vec3 col=skyc(rd);
 // clouds
 if(rd.y>.012){float t0=(B-ro.y)/rd.y,t1=(T-ro.y)/rd.y;t1=min(t1,190.);if(t0<170.){float dt=min((t1-t0)/90.,.55);float t=t0+dt*h3(vec3(fc,1.));float tr=1.;vec3 ac=vec3(0);float dm=0.,dw=0.;
  for(int i=0;i<150;i++){if(t>t1||tr<.01)break;vec3 p=ro+rd*t;float d=dens(p,6);if(d>.003){float s=0.;for(int j=1;j<=6;j++)s+=dens(p+SUN*(float(j)*float(j)*.13),4)*float(j)*.22;
    float ph=.75+.9*pow(max(dot(rd,SUN),0.),6.);float pw=1.-exp(-d*3.5);float li=(exp(-s*1.05)+.28*exp(-s*.25));vec3 c=SC*li*ph*mix(.75,1.05,pw)+AMB*(.55+.45*(p.y-B)/(T-B));
    float a=1.-exp(-d*dt*2.6);ac+=tr*a*c;dm+=tr*a*t;dw+=tr*a;tr*=1.-a;}t+=dt;}
  if(dw>0.){float D=dm/dw;float fg=exp(-D*.0085);vec3 hz=skyc(normalize(vec3(rd.x,.03,rd.z)));vec3 cl=ac+0.;cl=mix(hz*(1.-tr),cl,clamp(fg+.12,0.,1.));col=col*tr+cl;}}}
 // far ridges
 for(int k=0;k<3;k++){float f=float(k);float a=rd.x/rd.z;float y=.052-.012*f+.05*(fbm2(vec2(a*(3.2+f*1.4)+f*9.,f*3.))-.42);float e=rd.y/rd.z+0.;float m=smoothstep(y+.0012,y-.0012,e);
  vec3 c=mix(HOR*.80,vec3(.16,.34,.34)*(AMB+SC*.35),.26+.2*f);c*=.92+.16*fbm2(vec2(a*26.,e*70.));col=mix(col,c,m);}
 // ground
 float t=.5;bool hit=false;for(int i=0;i<420;i++){vec3 p=ro+rd*t;float d=p.y-ter(p.xz);if(d<.0006*t){hit=true;break;}t+=max(d*.42,.004*t);if(t>230.)break;}
 if(hit){vec3 p=ro+rd*t;vec3 n=nor(p.xz,.08+t*.004);float fade=exp(-t*.02);
  vec2 q=p.xz;float big=fbm2(q*.13),mid=fbm2(q*.8+5.),fine=fbm2(q*vec2(9.,5.)),bl=fbm2(q*vec2(46.,15.));float blade=fbm2(vec2(uv.x*R.y*.17,uv.y*R.y*.05)*(1080./R.y)*2.2);
  vec3 g1=vec3(.085,.285,.022),g2=vec3(.30,.53,.055),g3=vec3(.47,.60,.10);vec3 al=mix(g1,g2,smoothstep(.25,.72,big*.55+mid*.45));al=mix(al,g3,smoothstep(.52,.85,mid)*.4);
  al*=.72+.36*fine+.42*(bl-.5)*fade+.5*(blade-.47)*(.35+.65*fade)+.12;
  // wildflowers
  vec2 c=floor(q*5.5);float r=h3(vec3(c,3.));vec2 fp=fract(q*5.5)-.5-.3*(vec2(h3(vec3(c,5.)),h3(vec3(c,6.)))-.5);float fl=step(.965-.05*smoothstep(.5,.75,fbm2(q*.22+9.)),r)*smoothstep(.17,.07,length(fp))*smoothstep(48.,10.,t);
  al=mix(al,r>.985?vec3(.98,.80,.16):vec3(.97,.97,.92),fl*.9);
  float pa=path(q);al=mix(al,vec3(.62,.50,.31)*(.78+.45*fine),pa*.82);
  n=normalize(n+vec3((fbm2(q*3.)-.5),0.,(fbm2(q*3.+7.)-.5))*.35*fade);
  float dl=max(dot(n,SUN),0.);float sh=1.;float st=.6;for(int i=0;i<40;i++){vec3 s=p+vec3(0,.05,0)+SUN*st;float d=s.y-ter(s.xz);sh=min(sh,9.*d/st);if(sh<.01)break;st+=max(d*.6,.2);if(st>45.)break;}sh=clamp(sh,0.,1.);
  float cs=smoothstep(.42,.66,fbm2(q*.045+vec2(2.3,.6)));sh*=mix(1.,.45,cs);
  float tl=pow(max(dot(rd,SUN),0.),3.);vec3 lit=al*(SC*(dl*1.25+.35*tl)*sh+AMB*(.55+.45*n.y));lit*=${S.grass.toFixed(2)}+.0;
  float fg=1.-exp(-t*.0062);col=mix(lit,HOR*.92,fg);}
 col*=${S.exp.toFixed(2)};col=col/(1.+max(col-.72,0.)*.62);col=pow(clamp(col,0.,1.),vec3(1./1.75));float l=dot(col,vec3(.3,.59,.11));col=mix(vec3(l),col,1.17);
 col+=(h3(vec3(fc,2.))-.5)/255.;o=vec4(clamp(col,0.,1.),1.);}`;

const b = await chromium.launch();
const p = await b.newPage();
p.on('console', (m) => console.log(m.text()));
await p.setContent('<canvas id=g></canvas>');
await p.evaluate(({ FRAG, W, H }) => {
  const T = 240, c = document.getElementById('g'); c.width = c.height = T;
  const gl = c.getContext('webgl2', { preserveDrawingBuffer: true });
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.uniform2f(gl.getUniformLocation(pr, 'R'), W, H);
  const off = gl.getUniformLocation(pr, 'off');
  const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d');
  window.tile = (i, j) => { gl.uniform2f(off, i * T, j * T); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); x.drawImage(c, i * T, H - (j + 1) * T); };
  window.done = (q) => o.toDataURL('image/webp', q);
  window.T = T;
}, { FRAG, W: +W, H: +H });
for (let j = 0; j * 240 < +H; j++) for (let i = 0; i * 240 < +W; i++) await p.evaluate(([i, j]) => window.tile(i, j), [i, j]);
fs.writeFileSync(out, Buffer.from((await p.evaluate((q) => window.done(q), +q)).split(',')[1], 'base64'));
await b.close();
console.log(out, fs.statSync(out).size);
