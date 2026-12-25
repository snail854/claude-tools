/* ==== snail-fx: Claude가 일하는 동안 대화창 뒤에서 움직이는 연출 ====
   apply.py가 확장의 webview/index.js 끝에 이 파일을 덧붙인다(원본은 index.js.orig).
   짝 디자인: fx/연출.css (newLook.css 끝에 함께 붙음)
   - 왼쪽 위 버튼 → 목록에서 모닥불·타자 불꽃·하이퍼스페이스·오로라·번개 폭풍·심해·대장간·끄기 고르기
   - Claude가 일하는 중인지는 보내기 버튼 자리의 정지 아이콘이 있는지로 안다
   - 창을 열 때마다 일곱 가지를 차례로 돌려 붙인다(창마다 다르게) */
;(() => {
try {
if (window.IS_SESSION_LIST_ONLY || window.__snailFx) return;
window.__snailFx = true;

const D = document, HTML = D.documentElement;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const R = Math.random;
const GLY = '가나다라마바사아자차카타파하CPLMetaAB0123{}<>/=;#'.split('');
const RAMP = 40;          // 이 초만큼 일하면 '전력'
const FINISH = 3.5;       // 마무리 장면 길이(초)
const FADE = 1.4;         // 마무리 뒤 사라지는 시간(초)
const QUIET = 1.2;        // 정지 아이콘이 이만큼 안 보여야 일이 끝난 것으로 봄(초)

function spr(r, g, b) {
  const c = D.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(.22, `rgba(${r},${g},${b},.5)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c;
}
const SP = { w: spr(255, 255, 255), y: spr(255, 214, 140), o: spr(255, 132, 44), r: spr(210, 52, 16), b: spr(150, 180, 255), c: spr(110, 230, 255), v: spr(190, 140, 255) };

const HEAD = `precision highp float;
uniform vec2 uR;uniform float uT,uL,uD,uO,uF,uB;uniform vec2 uX;
float h21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(1.7,9.2);a*=.5;}return s;}
float fbm3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(1.7,9.2);a*=.5;}return s;}
`;
/* uB = 입력창 위 끝의 높이(아래에서 잰 비율). 시안은 .15 기준으로 짰음 */

/* ---------- 1. 모닥불 ---------- */
const FIRE = {
  scale: .7, acc: '#ff9a4a',
  icon: ['M12 3c.8 3.2 4.6 4.9 4.6 9.4A4.6 4.6 0 0 1 12 17a4.6 4.6 0 0 1-4.6-4.6c0-2 1-3.3 2.1-4.3.3 1.6 1 2.5 2 2.7C11 8.4 11.4 5.5 12 3z', 'M6 21h12'],
  fs: `
vec3 fcol(float f){vec3 c=vec3(0.);c=mix(c,vec3(.5,.05,.01),smoothstep(.02,.2,f));c=mix(c,vec3(1.,.3,.03),smoothstep(.16,.42,f));c=mix(c,vec3(1.,.64,.18),smoothstep(.38,.68,f));c=mix(c,vec3(1.,.93,.72),smoothstep(.66,.98,f));return c;}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h);}
float flame(vec2 q,float H,float t,float s){
 vec2 r=q/H;
 if(r.y<-.3||r.y>1.7||abs(r.x)>1.) return 0.;
 float n=fbm(vec2(r.x*2.8+s,r.y*2.2-t*2.6))*.7+fbm3(vec2(r.x*6.5-s,r.y*5.-t*4.2))*.45;
 vec2 e=vec2(r.x*(1.35+max(r.y,0.)*2.6),(r.y-.2)*.9);
 float f=length(e)-n*max(0.,r.y+.32)*1.1;
 float c=clamp(1.-8.*max(0.,f),0.,1.)*clamp(1.25-r.y*.8,0.,1.);
 return c*(.32+.85*n+.3*smoothstep(.55,0.,r.y));
}
void main(){
 vec2 uv=gl_FragCoord.xy/uR;float asp=uR.x/uR.y;
 vec2 p=vec2((uv.x-.5)*asp,uv.y);float t=uT;
 float base=uB+.035;
 float life=uO*(1.-smoothstep(0.,.75,uD));
 float H=mix(.17,.42,uL)*(.2+.8*life)+.001;
 float fl=.86+.14*vn(vec2(t*8.,2.7));
 vec3 col=mix(vec3(.03,.012,.008),vec3(.006,.005,.008),smoothstep(0.,.9,uv.y));
 vec2 gp=(p-vec2(0.,base+H*.3))*vec2(1.,1.3);
 col+=vec3(1.,.36,.08)*exp(-length(gp)*3.)*(.15+.6*life)*fl*.6;
 float ground=smoothstep(base+.01,base-.035,p.y);
 vec3 gc=vec3(.025,.014,.01)+vec3(.7,.25,.06)*exp(-abs(p.x)*3.5)*(.08+.45*life)*fl*smoothstep(base-.2,base,p.y);
 col=mix(col,gc,ground);
 float L1=seg(p,vec2(-.21,base-.012),vec2(.16,base+.036))-.026;
 float L2=seg(p,vec2(.21,base-.016),vec2(-.15,base+.044))-.024;
 float L3=seg(p,vec2(-.03,base),vec2(.07,base+.07))-.017;
 float Ld=min(min(L1,L2),L3);
 float bark=fbm(p*55.);
 vec3 lc=vec3(.05,.026,.016)*(.6+.8*bark);
 float near=exp(-length(p-vec2(0.,base+.03))*6.);
 lc+=vec3(1.,.42,.12)*smoothstep(-.012,0.,Ld)*near*(.25+.9*life)*fl;
 float spots=smoothstep(.66,.76,vn(p*48.+3.))*smoothstep(-.003,-.014,Ld);
 lc+=vec3(1.,.33,.05)*spots*(.5+.5*vn(vec2(p.x*9.,t*.7)))*(.4+1.4*near);
 col=mix(col,lc,smoothstep(.002,-.002,Ld));
 vec2 q=p-vec2(0.,base+.015);
 float d=flame(q,H,t,0.);
 d=max(d,.85*flame(q-vec2(.22*H,-.004),H*.76,t*1.07,3.1));
 d=max(d,.82*flame(q+vec2(.25*H,.004),H*.68,t*1.03,7.3));
 d=max(d,.65*flame(q-vec2(.45*H,0.),H*.44,t*1.2,11.));
 d=max(d,.65*flame(q+vec2(.48*H,0.),H*.4,t*1.15,17.));
 d*=fl*smoothstep(0.,.15,life);
 col+=fcol(d)*1.05;
 float sm=fbm(vec2(p.x*2.2+t*.05,p.y*1.6-t*.45));
 float mask=smoothstep(base+H*.5,base+H*1.05+.08,p.y)*(1.-smoothstep(.78,1.02,uv.y))*exp(-abs(p.x+(sm-.5)*.25)*3.5);
 float puff=smoothstep(.05,.35,uD)*(1.-smoothstep(.6,1.,uD));
 col+=vec3(.17,.14,.13)*sm*sm*mask*(.5*life+1.2*puff);
 col*=1.-.32*length(uv-vec2(.5,.35));
 col=(1.-exp(-col*1.25))*uO;
 gl_FragColor=vec4(col,1.);
}`,
  init(k) { k.p = []; k.ac = 0; },
  reset(k) { k.p = []; },
  done(k) { for (let i = 0; i < 46; i++) k.p.push(this.ember(k, 1.9, 1)); },
  ember(k, pw, lv) {
    return { x: k.W / 2 + (R() - .5) * k.H * .17, y: k.ey - k.H * .05 - R() * k.H * .05, vx: (R() - .5) * 34 * pw, vy: -(48 + R() * 95) * pw * (.75 + .5 * lv), a: 0, l: 1.2 + R() * 2.3, s: 1 + R() * 1.6, ph: R() * 7 };
  },
  step(k, s) {
    const { W, H, x } = k, dt = s.dt;
    const life = s.on * (1 - sm(0, .75, s.dn));
    const fl = .86 + .14 * Math.sin(k.t * 9.1) * Math.sin(k.t * 5.3 + 1);
    Object.assign(k.u, { L: s.lv, D: s.dn, O: s.on });
    k.ac += (10 + 70 * s.lv) * life * dt;
    while (k.ac > 1) { k.ac--; if (k.p.length < 500) k.p.push(this.ember(k, 1, s.lv)); }
    x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    k.p = k.p.filter(e => {
      e.a += dt; if (e.a > e.l) return false;
      e.vx += (Math.sin(k.t * 2.3 + e.ph) * 34 + (R() - .5) * 70) * dt; e.vx *= .985;
      e.x += e.vx * dt; e.y += e.vy * dt;
      const T = 1 - e.a / e.l, z = e.s * (.5 + .5 * T);
      const al = Math.min(1, T * 1.6) * (.6 + .4 * Math.sin(k.t * 25 + e.ph)) * Math.max(s.on, .001);
      x.globalAlpha = al * .55; x.drawImage(T > .6 ? SP.y : T > .3 ? SP.o : SP.r, e.x - z * 5, e.y - z * 5, z * 10, z * 10);
      x.globalAlpha = al; x.fillStyle = T > .6 ? '#fff3c4' : T > .3 ? '#ffb04a' : '#ff5a1f'; x.fillRect(e.x - z / 2, e.y - z / 2, z, z);
      return true;
    });
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    k.lit = [255, 140, 60, (.08 + .36 * life) * fl];
  }
};

/* ---------- 2. 타자 불꽃 ---------- */
const TYPE = {
  scale: .45, acc: '#ffb35c',
  icon: ['M12 3l1.7 5.1L19 10l-5.3 1.8L12 17l-1.7-5.2L5 10l5.3-1.9z', 'M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z'],
  fs: `
void main(){
 vec2 uv=gl_FragCoord.xy/uR;float asp=uR.x/uR.y;vec2 p=vec2(uv.x*asp,uv.y);
 vec3 col=vec3(.012,.011,.014);
 float heat=uX.x,d=uv.y-uB;
 float n=fbm(vec2(p.x*3.,p.y*2.2-uT*.5));
 float haze=exp(-max(d,0.)*4.5)*smoothstep(-.01,.02,d);
 col+=vec3(1.,.36,.08)*haze*(.1+.4*heat)*(.4+.9*n);
 col+=vec3(.9,.3,.05)*smoothstep(.02,-.06,d)*(.05+.28*heat)*(.6+.4*n);
 float s=fbm(vec2(p.x*1.6+uT*.03,p.y*1.2-uT*.25));
 col+=vec3(.07,.06,.06)*s*s*smoothstep(.1,.6,uv.y)*(.3+.7*uL);
 col*=1.-.4*length(uv-vec2(.5,.4));
 gl_FragColor=vec4(col*uO,1.);
}`,
  init(k) {
    k.sp = []; k.gl = []; k.sm = []; k.heat = new Float32Array(48); k.cur = .1; k.next = 0;
    k.bk = Array.from({ length: 9 }, () => ({ x: R(), y: R(), r: 16 + R() * 40, vx: (R() - .5) * 6, vy: -(2 + R() * 6), h: R() }));
  },
  reset(k) { k.sp = []; k.gl = []; k.sm = []; k.heat.fill(0); },
  done(k) {
    for (let i = 0; i < 16; i++) k.sm.push({ x: k.ix0 + 6 + R() * (k.ix1 - k.ix0 - 12), y: k.ey - 2, r: 6 + R() * 9, a: 0, d: R() * 1.4, l: 2 + R() * 1.6, vx: (R() - .5) * 8, vy: -(14 + R() * 22) });
  },
  key(k, s) {
    const ey = k.ey, span = k.ix1 - k.ix0;
    k.cur += .035 + R() * .05; if (k.cur > .92) k.cur = .08 + R() * .1;
    const cx = k.ix0 + span * k.cur;
    const big = s.lv > .45 && R() < .08 + .1 * s.lv;
    const n = big ? 34 : 5 + Math.round(9 * s.lv + R() * 3);
    for (let i = 0; i < n && k.sp.length < 700; i++) {
      const a = -Math.PI / 2 + (R() - .5) * (big ? 2.2 : 1.5), v = (150 + R() * 260) * (big ? 1.4 : .8 + .45 * s.lv);
      k.sp.push({ x: cx + (R() - .5) * 6, y: ey - 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 0, l: .5 + R() * .9, w: 1 + R() * 1.1, b: 0 });
    }
    const bi = Math.floor(k.cur * 48);
    for (let j = -2; j <= 2; j++) { const q = bi + j; if (q >= 0 && q < 48) k.heat[q] += (big ? .9 : .3) * (1 - Math.abs(j) * .3); }
    if (s.lv > .5 && R() < s.lv - .3) {
      const x2 = k.ix0 + span * (.1 + R() * .8);
      for (let i = 0; i < 6 && k.sp.length < 700; i++) { const a = -Math.PI / 2 + (R() - .5) * 1.3, v = 140 + R() * 200; k.sp.push({ x: x2, y: ey - 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 0, l: .4 + R() * .7, w: .8 + R() * .8, b: 0 }); }
    }
    if (R() < .45 + .3 * s.lv) k.gl.push({ ch: GLY[Math.floor(R() * GLY.length)], x: cx, y: ey - 4, vx: (R() - .5) * 30, vy: -(55 + R() * 70), r: (R() - .5) * 1.4, a: 0, l: 1 + R() * .6 });
  },
  step(k, s) {
    const { W, H, x } = k, dt = s.dt, ey = k.ey, bw = (k.ix1 - k.ix0) / 48;
    if (s.work) { k.next -= dt; if (k.next <= 0) { k.next = lerp(.4, .075, s.lv) * (.55 + R() * .9); this.key(k, s); } }
    let hs = 0;
    for (let i = 0; i < 48; i++) { k.heat[i] *= Math.exp(-dt / (s.work ? 1.4 : 1.1)); hs += k.heat[i]; }
    const heat = clamp(hs / 48 * 3);
    Object.assign(k.u, { L: s.lv, D: s.dn, O: s.on, X0: heat });
    x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    for (const b of k.bk) {
      b.x += b.vx * dt / W; b.y += b.vy * dt / H; if (b.y < -.1) { b.y = 1.05; b.x = R(); }
      x.globalAlpha = .12 * s.on * (.5 + s.lv); x.drawImage(b.h > .5 ? SP.o : SP.y, b.x * W - b.r, b.y * H * .82 - b.r, b.r * 2, b.r * 2);
    }
    for (let i = 0; i < 48; i++) {
      const h = Math.min(1, k.heat[i]); if (h < .02) continue;
      const cx = k.ix0 + bw * (i + .5);
      x.globalAlpha = h * .9; x.drawImage(h > .6 ? SP.y : h > .3 ? SP.o : SP.r, cx - bw * 2.4, ey - bw * 1.7, bw * 4.8, bw * 3.4);
    }
    x.lineCap = 'round';
    k.sp = k.sp.filter(p => {
      p.a += dt; if (p.a > p.l) return false;
      p.vy += 820 * dt; p.vx *= .992; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > ey && p.vy > 0 && p.b < 2) {
        p.y = ey; p.vy *= -.32; p.vx *= .55; p.b++;
        const q = Math.floor((p.x - k.ix0) / bw); if (q >= 0 && q < 48) k.heat[q] += .05;
        if (p.w > 1.2 && R() < .6) k.sp.push({ x: p.x, y: ey - 1, vx: (R() - .5) * 120, vy: -(60 + R() * 120), a: p.a, l: p.l, w: p.w * .55, b: 1 });
      }
      if (p.y > ey + 4) return false;
      const T = 1 - p.a / p.l;
      const col = T > .7 ? '255,250,225' : T > .45 ? '255,205,110' : T > .2 ? '255,130,40' : '220,60,20';
      x.globalAlpha = Math.min(1, T * 1.5); x.strokeStyle = `rgb(${col})`; x.lineWidth = p.w;
      x.beginPath(); x.moveTo(p.x - p.vx * .022, p.y - p.vy * .022); x.lineTo(p.x, p.y); x.stroke();
      x.globalAlpha = T * .35; x.drawImage(T > .45 ? SP.y : SP.o, p.x - 6, p.y - 6, 12, 12);
      return true;
    });
    x.font = '600 13px system-ui,sans-serif'; x.textAlign = 'center';
    k.gl = k.gl.filter(g => {
      g.a += dt;
      if (g.a > g.l) { for (let i = 0; i < 4; i++) k.sp.push({ x: g.x, y: g.y, vx: (R() - .5) * 80, vy: -(20 + R() * 60), a: .3, l: .9, w: .8, b: 2 }); return false; }
      g.x += g.vx * dt; g.y += g.vy * dt; g.vy *= .985;
      const f = g.a / g.l;
      x.save(); x.translate(g.x, g.y); x.rotate(g.r * f); x.scale(1 + .5 * f, 1 + .5 * f);
      x.globalAlpha = (1 - f) * Math.min(1, f * 10); x.fillStyle = f < .4 ? '#fff1cf' : '#ffa24a';
      x.shadowColor = 'rgba(255,120,30,.9)'; x.shadowBlur = 10; x.fillText(g.ch, 0, 4); x.restore();
      return true;
    });
    x.globalCompositeOperation = 'source-over';
    k.sm = k.sm.filter(m => {
      m.a += dt; if (m.a < m.d) return true;
      const f = (m.a - m.d) / m.l; if (f > 1) return false;
      m.x += (m.vx + Math.sin(k.t * 1.3 + m.r) * 6) * dt; m.y += m.vy * dt;
      const r = m.r * (1 + f * 3.2);
      x.globalAlpha = .2 * Math.sin(Math.PI * f) * s.on; x.drawImage(SP.w, m.x - r, m.y - r, r * 2, r * 2);
      return true;
    });
    x.globalAlpha = 1;
    k.lit = [255, 150, 70, .05 + .25 * heat];
    k.heatCss = heat;
  }
};

/* ---------- 3. 하이퍼스페이스 ---------- */
const WARP = {
  scale: .5, acc: '#9db8ff',
  icon: ['M12 12L4 7M12 12l8-5M12 12l-8 5M12 12l8 5M12 12V4M12 12v8'],
  fs: `
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*uR)/uR.y;
 vec2 c=uv-vec2(0.,-.05);
 float r=length(c);vec2 dir=c/(r+1e-4);
 float spd=uX.x;
 float z=.35/(r+.06)+uT*(.08+.9*spd);
 float n=fbm(dir*1.7+vec2(z*.35,-z*.21));
 float n2=fbm(dir*3.1-vec2(z*.5,z*.3)+4.);
 vec3 neb=mix(vec3(.32,.1,.55),vec3(.05,.42,.62),n2);
 neb=mix(neb,vec3(.9,.35,.6),smoothstep(.6,.85,n)*.35);
 float dens=pow(n,2.2)*smoothstep(.02,.35,r)*(1.-smoothstep(.9,1.6,r));
 vec3 col=vec3(.004,.006,.014)+neb*dens*(.35+.85*spd);
 col+=vec3(.55,.7,1.)*exp(-r*7.)*(.1+.55*spd+uX.y*1.2);
 float rise=smoothstep(0.,1.,uD);
 if(uD>0.){
  vec2 pc=vec2(.12,-.95+.55*rise);float pr=.4;
  vec2 pp=(uv-pc)/pr;float pd=length(pp);
  if(pd<1.){
   vec3 nr=vec3(pp,sqrt(1.-pd*pd));vec3 L=normalize(vec3(-.7,.55,.45));
   float dif=clamp(dot(nr,L),0.,1.);
   float bands=fbm(vec2(nr.y*7.+fbm(nr.xy*3.)*1.5,nr.x*2.+uT*.02));
   vec3 pcol=mix(vec3(.08,.2,.42),vec3(.35,.7,.85),bands);
   pcol=mix(pcol,vec3(.9,.95,1.),smoothstep(.72,.8,bands)*.6);
   vec3 pl=pcol*(dif*1.1+.03)+vec3(.35,.6,1.)*pow(1.-nr.z,3.)*.8*dif;
   col=mix(col,pl,smoothstep(1.,.985,pd));
  }
  float side=clamp(dot(pp/(pd+1e-4),normalize(vec2(-.7,.55)))*.5+.6,0.,1.);
  col+=vec3(.3,.55,1.)*exp(-max(pd-1.,0.)*14.)*smoothstep(.97,1.,pd)*side*.7*rise;
 }
 gl_FragColor=vec4(col*uO,1.);
}`,
  star(full) { const a = R() * 6.283, r = .05 + Math.pow(R(), .6) * 1.4; return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: full ? R() : 1, c: R() }; },
  init(k) { k.st = Array.from({ length: 700 }, () => this.star(true)); k.v = .03; k.jump = 0; },
  start(k) { k.jump = 1; },
  step(k, s) {
    const { W, H, x } = k, dt = s.dt;
    const tgt = s.work ? .2 + 1.7 * Math.pow(s.lv, 1.2) + k.jump * 2.2 : .02;
    k.v += (tgt - k.v) * (1 - Math.exp(-dt * (s.work ? 2.4 : 1.3)));
    k.jump *= Math.exp(-dt * 1.6);
    Object.assign(k.u, { L: s.lv, D: s.dn, O: s.on, X0: clamp(k.v / 1.9), X1: k.jump });
    x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    const cx = W / 2, cy = H / 2 + .05 * H, f = H * .12;
    const rise = sm(0, 1, s.dn), PX = W / 2 + .12 * H, PY = H / 2 - (-.95 + .55 * rise) * H, PR = .4 * H;
    for (const st of k.st) {
      st.z -= (k.v * .45 + .004) * dt;
      if (st.z < .03) Object.assign(st, this.star(false));
      const z2 = Math.min(1.2, st.z + k.v * .05 + .002);
      const x1 = cx + st.x / st.z * f, y1 = cy + st.y / st.z * f;
      if (x1 < -20 || x1 > W + 20 || y1 < -20 || y1 > H + 20) { Object.assign(st, this.star(false)); continue; }
      if (s.dn > 0 && Math.hypot(x1 - PX, y1 - PY) < PR) continue;
      const x0 = cx + st.x / z2 * f, y0 = cy + st.y / z2 * f;
      const a = Math.min(1, (1.05 - st.z) * 1.4) * s.on;
      x.strokeStyle = st.c < .7 ? `rgba(205,222,255,${a})` : st.c < .85 ? `rgba(170,150,255,${a})` : `rgba(120,230,255,${a})`;
      x.lineWidth = .4 + (1 - st.z) * 1.8;
      x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1 + .01, y1); x.stroke();
    }
    const g = H * .28; x.globalAlpha = clamp((.12 + .35 * k.v / 1.9 + k.jump * .8) * s.on);
    x.drawImage(SP.b, cx - g, cy - g, g * 2, g * 2);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    k.lit = [150, 180, 255, (.04 + .16 * clamp(k.v / 1.9) + k.jump * .3) * s.on];
  }
};

/* ---------- 4. 오로라 ---------- */
const AUR = {
  scale: .85, acc: '#5cf0b0',
  icon: ['M3 15c3-4 6-4 9 0s6 4 9 0', 'M3 9c3-4 6-4 9 0s6 4 9 0'],
  fs: `
vec3 aur(vec2 p,float t,float lv,float sh){
 vec3 a=vec3(0.);
 for(int i=0;i<4;i++){
  float fi=float(i);
  float edge=.44+sh*.6+fi*.06+(fbm3(vec2(p.x*2.+fi*3.1,t*.3+fi*1.7))-.5)*.4+sin(p.x*2.3+t*.4+fi*1.3)*.045;
  float x=p.x*1.7+fi*1.9;
  float d=p.y-edge;
  float rise=smoothstep(-.012,.012,d)*exp(-max(d,0.)*(6.5-fi*.9));
  float tex=fbm3(vec2(x*1.4,t*.25+fi));
  float rays=.35+.65*vn(vec2(x*16.+tex*6.,t*.5+fi*3.));
  float fold=.45+.55*sin(x*2.6+t*1.1+fi*2.1+tex*5.);
  vec3 c=mix(vec3(.12,1.,.5),vec3(.1,.8,.9),fi/3.);
  c=mix(c,mix(vec3(.5,.3,1.),vec3(.95,.3,.75),fi/3.),smoothstep(.02,.26,d));
  a+=c*rise*rays*fold*(.55-fi*.08);
  a+=vec3(1.,.3,.55)*exp(-abs(d)*90.)*lv*rays*fold*.45;
 }
 return a;
}
vec3 sky(float y){return mix(vec3(.02,.07,.09),vec3(.004,.007,.02),smoothstep(.15,.85,y));}
void main(){
 vec2 uv=gl_FragCoord.xy/uR;float asp=uR.x/uR.y;vec2 p=vec2(uv.x*asp,uv.y);
 float sh=uB-.15;
 float t=uT*(.35+.75*uL);
 float br=(.3+1.*uL)*uO;
 float sw=exp(-pow((p.x-mix(-.3,asp+.3,uD))*3.5,2.))*step(.001,uD)*(1.-uD*.5);
 float m1=.27+sh+(fbm(vec2(p.x*1.8,4.))-.5)*.2;
 float m2=.2+sh+(fbm(vec2(p.x*3.2+7.,9.))-.5)*.13;
 float lake=.12+sh;
 vec3 col;
 if(uv.y>=lake){
  col=sky(uv.y);
  vec2 sg=p*95.;vec2 id=floor(sg);float hs=h21(id);
  col+=vec3(.85,.9,1.)*step(.99,hs)*smoothstep(.3,.04,length(fract(sg)-.5))*(.55+.45*sin(uT*1.7+hs*60.))*.75;
  vec3 a=aur(p,t,uL,sh)*(1.+sw*2.2)*br;
  col+=a;
  float ss=clamp((uD-.35)/.35,0.,1.);
  if(ss>0.&&ss<1.){vec2 A=vec2(asp*.85,.92),B=vec2(asp*.25,.66);vec2 P=mix(A,B,ss);vec2 dr=normalize(B-A);vec2 rel=p-P;float al=dot(rel,-dr);float pe=length(rel+dr*al);col+=vec3(.9,.95,1.)*step(0.,al)*exp(-al*14.)*exp(-pe*900.)*(1.-ss)*1.4*uO;}
  col=mix(col,vec3(.035,.07,.085)+a*.1,smoothstep(m1+.002,m1-.002,uv.y));
  col=mix(col,vec3(.008,.016,.022)+a*.04,smoothstep(m2+.002,m2-.002,uv.y));
 } else {
  float ry=2.*lake-uv.y;
  vec2 rp=vec2(p.x+sin(uv.y*160.+uT*2.)*.004,ry);
  vec3 rc=sky(ry)+aur(rp,t,uL,sh)*(1.+sw*2.2)*br;
  rc=mix(rc,vec3(.035,.07,.085),smoothstep(m1+.002,m1-.002,ry));
  rc=mix(rc,vec3(.008,.016,.022),smoothstep(m2+.002,m2-.002,ry));
  col=rc*.42*(.85+.15*sin(uv.y*300.+uT*3.));
 }
 gl_FragColor=vec4(col*min(1.,uO*1.5),1.);
}`,
  init() {},
  step(k, s) {
    Object.assign(k.u, { L: s.lv, D: s.dn, O: s.on });
    k.x.clearRect(0, 0, k.W, k.H);
    k.lit = [90, 240, 170, (.04 + .14 * s.lv) * s.on];
  }
};

/* ---------- 5. 번개 폭풍 ---------- */
const STORM = {
  scale: .6, acc: '#b9c6ff',
  icon: ['M13 2L4.5 13.5H11L10 22l8.5-11.5H12z'],
  fs: `
void main(){
 vec2 uv=gl_FragCoord.xy/uR;float asp=uR.x/uR.y;vec2 p=vec2(uv.x*asp,uv.y);float t=uT;
 float clear=uX.y,sh=uB-.15;
 vec3 sk=mix(vec3(.02,.025,.04),vec3(.035,.045,.075),uv.y);
 vec2 mp=vec2(asp*.7,.55);float md=length(p-mp);
 float moon=smoothstep(.052,.046,md);
 sk=mix(sk,vec3(.85,.9,1.)*(.78+.22*fbm3(p*40.)),moon*clear)+vec3(.4,.5,.8)*exp(-md*7.)*.35*clear;
 vec2 sg=p*80.;vec2 id=floor(sg);
 sk+=step(.988,h21(id))*smoothstep(.35,0.,length(fract(sg)-.5))*clear*.7*(1.-moon);
 vec2 q=p*vec2(1.3,2.)+vec2(t*.035,0.);
 vec2 w=vec2(fbm(q+vec2(0.,t*.02)),fbm(q+vec2(5.2,1.3)));
 float c=fbm(q*1.4+w*1.6-vec2(t*.05,0.));
 float cl=smoothstep(mix(.22,.62,clear),mix(.62,.95,clear),c)*smoothstep(.22+sh,.55+sh,uv.y);
 vec3 cc=mix(vec3(.05,.055,.075),vec3(.2,.21,.27),smoothstep(.35,.85,c))*(.6+.4*uL);
 float fl=uF*(exp(-abs(p.x-uX.x*asp)*2.5)*.9+.25);
 cc+=vec3(.6,.65,1.)*fl*(.25+.55*c);
 vec3 col=mix(sk,cc,cl);
 col+=vec3(.3,.35,.55)*uF*.08;
 col+=vec3(.04,.05,.07)*(1.-uv.y)*(1.-clear)*.6;
 float bx=floor(p.x*24.);
 float bh=.1+sh+.15*h21(vec2(bx,3.1))*h21(vec2(bx,7.7))+step(.86,h21(vec2(bx,5.3)))*.09;
 if(uv.y<bh){
  vec3 b=vec3(.01,.012,.02)+vec3(.2,.22,.35)*uF*.25;
  vec2 wg=vec2(p.x*120.,uv.y*120.);vec2 wi=floor(wg);vec2 wf=fract(wg);
  float lit=step(.74,h21(wi+vec2(bx*3.,0.)))*step(.25,wf.x)*step(wf.x,.75)*step(.3,wf.y)*step(wf.y,.8)*step(.02,bh-uv.y);
  b+=vec3(1.,.78,.42)*lit*.5*step(.03,h21(wi+floor(t*.3)));
  col=b;
 }
 gl_FragColor=vec4(col*uO,1.);
}`,
  init(k) {
    k.rf = Array.from({ length: 170 }, () => this.drop(k, true, .55));
    k.rn = Array.from({ length: 70 }, () => this.drop(k, true, 1));
    k.spl = []; k.bolt = null; k.nb = 1.5; k.ns = 3; k.sheet = null; k.bx = .5;
  },
  reset(k) { k.bolt = null; k.sheet = null; k.spl = []; },
  drop(k, any, d) { return { x: R() * (k.W + 80) - 80, y: any ? R() * k.H : -R() * k.H * .3, v: (700 + R() * 400) * d, l: (10 + R() * 14) * d }; },
  make(x0, y0, x1, y1, disp, depth, out, bp) {
    let pts = [[x0, y0], [x1, y1]];
    for (let it = 0; it < 7; it++) {
      const np = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        np.push([(ax + bx) / 2 + (R() - .5) * disp, (ay + by) / 2 + (R() - .5) * disp * .25], [bx, by]);
      }
      pts = np; disp *= .55;
    }
    out.push({ pts, w: depth === 0 ? 1 : .55 / depth });
    if (depth < 2) for (let i = 4; i < pts.length - 4; i++) if (R() < bp) {
      const [bx, by] = pts[i], len = (y1 - y0) * (.22 + R() * .3) / (depth + 1), an = (R() < .5 ? -1 : 1) * (.4 + R() * .6);
      this.make(bx, by, bx + Math.sin(an) * len, by + Math.cos(an) * len, disp * 6, depth + 1, out, bp * .5);
    }
    return out;
  },
  env(a) { return a < .05 ? 1 : a < .09 ? .15 : a < .16 ? .85 : a < .5 ? .85 * Math.pow(1 - (a - .16) / .34, 2) : 0; },
  step(k, s) {
    const { W, H, x } = k, dt = s.dt, ey = k.ey;
    if (s.work) {
      k.nb -= dt; k.ns -= dt;
      if (k.nb <= 0) {
        k.nb = lerp(4.5, 1.1, s.lv) * (.6 + R() * .8);
        const bx = W * (.15 + R() * .7);
        k.bx = bx / W;
        k.bolt = { segs: this.make(bx, H * (.06 + R() * .1), bx + (R() - .5) * W * .3, ey - H * .12 - R() * H * .06, W * .32, 0, [], .035), a: 0 };
      }
      if (k.ns <= 0) { k.ns = 1.5 + R() * 2.5; k.sheet = { a: 0, p: .25 + R() * .2 }; if (!k.bolt) k.bx = R(); }
    }
    let F = 0;
    if (k.bolt) { k.bolt.a += dt; F = Math.max(F, this.env(k.bolt.a) * .9); if (k.bolt.a > .55) k.bolt = null; }
    if (k.sheet) { k.sheet.a += dt; F = Math.max(F, this.env(k.sheet.a) * k.sheet.p); if (k.sheet.a > .55) k.sheet = null; }
    const clear = sm(0, .8, s.dn);
    Object.assign(k.u, { L: s.lv, D: s.dn, O: s.on, F: F * s.on, X0: k.bx, X1: clear });
    x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    const rain = s.on * (s.work ? .35 + .65 * s.lv : 1 - sm(0, .55, s.dn));
    for (const [arr, st, lw] of [[k.rf, 'rgba(170,190,230,.2)', .8], [k.rn, 'rgba(205,218,255,.33)', 1.3]]) {
      const n = Math.floor(arr.length * rain);
      x.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const d = arr[i]; d.y += d.v * dt; d.x += d.v * .2 * dt;
        if (d.y > ey) {
          if (lw > 1 && i < n && R() < .5) for (let j = 0; j < 2; j++) k.spl.push({ x: d.x, y: ey - 1, vx: (R() - .5) * 70, vy: -(40 + R() * 80), a: 0 });
          Object.assign(d, this.drop(k, false, lw > 1 ? 1 : .55));
        }
        if (i < n) { x.moveTo(d.x, d.y); x.lineTo(d.x - d.l * .2, d.y - d.l); }
      }
      x.strokeStyle = st; x.lineWidth = lw; x.stroke();
    }
    x.fillStyle = 'rgba(210,225,255,.6)';
    k.spl = k.spl.filter(p => { p.a += dt; if (p.a > .32) return false; p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; x.globalAlpha = 1 - p.a / .32; x.fillRect(p.x, p.y, 1.2, 1.2); return true; });
    x.globalAlpha = 1;
    if (k.bolt) {
      const e = this.env(k.bolt.a); x.lineJoin = x.lineCap = 'round';
      for (const [lw, al, c] of [[12, .07, '150,170,255'], [5, .22, '180,195,255'], [1.6, 1, '255,255,255']]) {
        for (const sg of k.bolt.segs) {
          x.beginPath(); sg.pts.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py));
          x.strokeStyle = `rgba(${c},${al * e * sg.w})`; x.lineWidth = lw * Math.max(.45, sg.w); x.stroke();
        }
      }
    }
    x.globalCompositeOperation = 'source-over';
    k.lit = [205, 215, 255, F * .75 * s.on];
  }
};

/* ---------- 6. 심해 ---------- */
const SEA = {
  scale: .6, acc: '#6fe3ff',
  icon: ['M5 12a7 7 0 0 1 14 0z', 'M8 12c0 3-1 4-1 7M12 12v8M16 12c0 3 1 4 1 7'],
  fs: `
void main(){
 vec2 uv=gl_FragCoord.xy/uR;float asp=uR.x/uR.y;vec2 p=vec2(uv.x*asp,uv.y);float t=uT*(.6+.6*uL);
 vec3 col=mix(vec3(0.,.015,.04),vec3(.02,.2,.3),pow(uv.y,1.6));
 float sx=p.x+(1.-uv.y)*.45;
 float rays=(pow(vn(vec2(sx*6.,t*.18)),3.)*.8+pow(vn(vec2(sx*11.+3.,t*.27+5.)),4.)*.6)*smoothstep(-.1,1.,uv.y)*(.4+.6*uL);
 col+=vec3(.35,.8,.9)*rays*.42;
 vec2 cp=p*5.;
 float n1=fbm3(cp+vec2(t*.25,t*.15)),n2=fbm3(cp*1.25-vec2(t*.2,-t*.12)+3.);
 col+=vec3(.5,.95,1.)*pow(clamp(1.-abs(n1-n2)*3.5,0.,1.),5.)*smoothstep(.62,1.,uv.y)*.24;
 float bed=.1+(uB-.15)+(fbm(vec2(p.x*3.,1.))-.5)*.1+.04*sin(p.x*7.);
 col=mix(col,vec3(0.,.02,.035),smoothstep(bed+.004,bed-.004,uv.y)*.85);
 col+=vec3(.1,.85,.95)*exp(-pow((uv.y-mix(-.15,1.2,uD))*6.,2.))*step(.001,uD)*.14;
 col*=1.-.35*length(uv-vec2(.5,.6));
 gl_FragColor=vec4(col*uO,1.);
}`,
  init(k) {
    k.sn = Array.from({ length: 90 }, () => ({ x: R(), y: R(), s: .6 + R() * 1.2, v: 3 + R() * 8, ph: R() * 7 }));
    k.pk = Array.from({ length: 60 }, () => ({ x: R(), y: .1 + R() * .85, s: 5 + R() * 9, ph: R() * 7, d: .3 + R() * .7 }));
    k.bb = []; k.ac = 0;
    k.jf = [{ x: .3, y: .62, s: 1.35, hue: 188, sp: 1, ph: 0, a: 1 }, { x: .76, y: .46, s: .8, hue: 275, sp: 1.25, ph: 2.1, a: .8 }];
  },
  reset(k) { k.bb = []; },
  jelly(x, j, t, W, H, A) {
    const pu = (Math.sin(t * 1.9 * j.sp + j.ph) + 1) / 2, s = j.s;
    const bw = 30 * s * (1 - .14 * pu), bh = 24 * s * (1 + .12 * pu);
    x.save(); x.translate(j.x * W, j.y * H); x.globalCompositeOperation = 'lighter';
    x.lineWidth = s;
    for (let n = 0; n < 8; n++) {
      const ox = (n / 7 - .5) * bw * 1.6; x.beginPath(); x.moveTo(ox, 0);
      for (let i = 1; i <= 12; i++) x.lineTo(ox * (1 - i * .03) + Math.sin(t * 1.5 + i * .5 + n * .9) * i * .8 * s, i * 7.5 * s);
      x.strokeStyle = `hsla(${j.hue},95%,72%,${.16 * A})`; x.stroke();
    }
    x.lineWidth = 3.2 * s;
    for (let n = 0; n < 3; n++) {
      const ox = (n - 1) * bw * .22; x.beginPath(); x.moveTo(ox, 0);
      for (let i = 1; i <= 7; i++) x.lineTo(ox + Math.sin(t * 1.2 + i * .7 + n * 2) * i * 1.4 * s, i * 6 * s);
      x.strokeStyle = `hsla(${j.hue + 20},90%,70%,${.12 * A})`; x.stroke();
    }
    const g = x.createRadialGradient(0, -bh * .55, 1, 0, -bh * .3, bw * 1.1);
    g.addColorStop(0, `hsla(${j.hue},100%,88%,${.55 * A})`); g.addColorStop(.55, `hsla(${j.hue},95%,62%,${.25 * A})`); g.addColorStop(1, `hsla(${j.hue},95%,55%,0)`);
    x.beginPath(); x.moveTo(-bw, 0); x.bezierCurveTo(-bw, -bh * 1.38, bw, -bh * 1.38, bw, 0);
    const st = 2 * bw / 6;
    for (let i = 0; i < 6; i++) { const xa = bw - i * st, xb = xa - st; x.quadraticCurveTo((xa + xb) / 2, bh * .18, xb, 0); }
    x.closePath(); x.fillStyle = g; x.fill();
    x.strokeStyle = `hsla(${j.hue},100%,80%,${.35 * A})`; x.lineWidth = .8; x.stroke();
    x.globalAlpha = Math.min(1, .25 * A); x.drawImage(j.hue > 230 ? SP.v : SP.c, -bw * 2, -bh * 2.2, bw * 4, bh * 4);
    x.restore();
  },
  step(k, s) {
    const { W, H, x } = k, dt = s.dt, ey = k.ey;
    Object.assign(k.u, { L: s.lv, D: s.dn, O: s.on });
    x.clearRect(0, 0, W, H);
    const cur = 4 + 22 * s.lv, by = H * (1 - lerp(-.15, 1.2, s.dn));
    const boost = y => s.dn > 0 ? Math.exp(-(((y - by) / (H * .09)) ** 2)) * 2.2 : 0;
    x.fillStyle = '#bfe9ff';
    for (const n of k.sn) {
      n.y += n.v * dt / H; n.x += (cur * .3 + Math.sin(k.t * .4 + n.ph) * 3) * dt / W;
      if (n.y > 1) n.y = 0; if (n.x > 1) n.x = 0;
      x.globalAlpha = .22 * s.on; x.fillRect(n.x * W, n.y * H, n.s, n.s);
    }
    x.globalCompositeOperation = 'lighter';
    for (const p of k.pk) {
      p.x += cur * p.d * dt / W; p.y += Math.sin(k.t * .6 + p.ph) * 4 * dt / H; if (p.x > 1.03) p.x = -.03;
      const b = boost(p.y * H), I = ((.16 + .5 * s.lv) * (.6 + .4 * Math.sin(k.t * 2 + p.ph)) + b) * s.on, z = p.s * (1 + b * .4);
      x.globalAlpha = Math.min(1, I); x.drawImage(SP.c, p.x * W - z, p.y * H - z, z * 2, z * 2);
    }
    for (const j of k.jf) {
      const pu = (Math.sin(k.t * 1.9 * j.sp + j.ph) + 1) / 2;
      j.y -= (6 + 14 * s.lv) * (.3 + pu) * dt / H; j.x += Math.sin(k.t * .3 + j.ph) * 4 * dt / W;
      if (j.y < -.15) j.y = 1.05;
      this.jelly(x, j, k.t, W, H, j.a * s.on * (1 + boost(j.y * H) * .6));
    }
    if (s.work) { k.ac += (2 + 16 * s.lv) * dt; while (k.ac > 1) { k.ac--; k.bb.push({ x: k.ix0 + 4 + R() * (k.ix1 - k.ix0 - 8), y: ey - 2, r: 1.6 + R() * 3.4, vy: -(35 + R() * 60), ph: R() * 7, top: H * (.15 + R() * .4) }); } }
    x.globalCompositeOperation = 'source-over'; x.lineWidth = .8;
    k.bb = k.bb.filter(b => {
      b.y += b.vy * dt; b.x += Math.sin(k.t * 3 + b.ph) * 12 * dt; if (b.y < b.top) return false;
      const a = Math.min(1, (b.y - b.top) / 60) * .75 * s.on;
      x.globalAlpha = a; x.strokeStyle = '#bff0ff'; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 6.283); x.stroke();
      x.fillStyle = '#fff'; x.fillRect(b.x - b.r * .45, b.y - b.r * .55, 1, 1);
      return true;
    });
    x.globalAlpha = 1;
    k.lit = [110, 225, 255, (.05 + .12 * s.lv) * s.on + (s.dn > 0 ? .18 * Math.exp(-(((H * .3 - by) / (H * .2)) ** 2)) : 0)];
  }
};

/* ---------- 7. 대장간: 모루 위 쇳덩이를 망치로 내려침. 오래 일할수록 쇠가 달아오르고 불꽃이 많이 튐 ---------- */
const FORGE = {
  scale: .5, acc: '#ff8a3d',
  icon: ['M3 7h13a5 5 0 0 1-5 5H8A5 5 0 0 1 3 7z', 'M9 12v3.5', 'M14 12v3.5', 'M6.5 20h10l-1.5-4.5h-7z', 'M17 3.5l3.5 3.5'],
  fs: `
void main(){
 vec2 uv=gl_FragCoord.xy/uR;float asp=uR.x/uR.y;vec2 p=vec2(uv.x*asp,uv.y);float t=uT;
 float heat=uL,fl=uF;
 vec3 col=mix(vec3(.034,.017,.011),vec3(.008,.007,.01),smoothstep(0.,.95,uv.y));
 vec2 bw=vec2(p.x*8.,p.y*16.);bw.x+=step(1.,mod(floor(bw.y),2.))*.5;
 vec2 bf=fract(bw);
 float brick=smoothstep(0.,.05,bf.x)*smoothstep(1.,.95,bf.x)*smoothstep(0.,.09,bf.y)*smoothstep(1.,.91,bf.y)*(.55+.45*h21(floor(bw)))*(.7+.3*vn(p*40.));
 vec2 fm=vec2(.17*asp,uB+.3);
 float fi=(.4+.6*max(heat,.25))*(.86+.14*sin(t*7.3)*sin(t*3.1+1.));
 col+=brick*vec3(.11,.045,.028)*(.18+exp(-length(p-fm)*2.4)*fi*1.1+exp(-length(p-vec2(uX.x*asp,uX.y))*3.)*(heat*.8+fl*.6));
 vec2 q=(p-fm)/vec2(.15,.12);
 float arch=q.y<0.?max(abs(q.x)-1.,-q.y-.9):length(q)-1.;
 float inside=smoothstep(.06,-.06,arch);
 float fire=fbm(vec2(q.x*2.4,q.y*1.8-t*1.7))*.75+fbm3(vec2(q.x*5.+3.,q.y*4.-t*3.2))*.45;
 vec3 fc=mix(vec3(.55,.07,.01),vec3(1.,.6,.16),smoothstep(.35,1.,fire))*fire*smoothstep(1.,-.6,q.y)*1.5;
 col=mix(col,vec3(.05,.015,.008)+fc*fi,inside);
 col+=vec3(.06,.03,.02)*smoothstep(.1,0.,abs(arch-.08))*fi;
 col+=vec3(1.,.38,.08)*exp(-length((p-fm)*vec2(1.,1.5))*3.)*.32*fi;
 vec2 ip=vec2(uX.x*asp,uX.y);
 float dI=length((p-ip)*vec2(1.,1.3));
 col+=vec3(1.,.34,.06)*exp(-dI*6.5)*(.08+.55*heat*heat);
 col+=vec3(1.,.72,.38)*exp(-dI*4.)*fl*.55+vec3(.5,.3,.15)*fl*.05;
 float hz=pow(fbm(vec2(p.x*13.,p.y*9.-t*2.6)),3.)*exp(-abs(p.x-ip.x)*8.)*smoothstep(ip.y-.005,ip.y+.03,p.y)*exp(-max(p.y-ip.y,0.)*5.);
 col+=vec3(1.,.45,.12)*hz*heat*.9;
 col+=vec3(1.,.4,.1)*exp(-abs(uv.y-uB)*70.)*exp(-abs(p.x-ip.x)*3.)*(.1*heat+.2*fl);
 float sm=fbm(vec2(p.x*1.8+t*.04,p.y*1.4-t*.3));
 col+=vec3(.06,.05,.05)*sm*sm*smoothstep(.25,.8,uv.y)*(.3+.7*heat);
 col*=1.-.36*length(uv-vec2(.5,.38));
 col=(1.-exp(-col*1.3))*uO;
 gl_FragColor=vec4(col,1.);
}`,
  init(k) { k.sp = []; k.fk = []; k.st = []; k.em = []; k.heat = .2; k.ph = .3; k.P = 1.2; k.fl = 0; k.fin = 0; k.flat = 0; k.ea = 0; k.A = .9; },
  reset(k) { k.sp = []; k.fk = []; k.st = []; k.em = []; k.heat = .2; k.fin = 0; k.flat = 0; k.fl = 0; },
  start(k) { k.fin = 0; k.flat = 0; k.ph = .25; },
  done(k) { if (k.fin === 0) k.fin = 1; },
  /* 쇠 색: 식은 쇠 → 검붉음 → 체리색 → 주황 → 노랑 → 흰빛 */
  bb(T) {
    const st = [[0, 42, 42, 46], [.18, 92, 26, 14], [.38, 168, 34, 10], [.58, 236, 82, 14], [.78, 255, 164, 48], [1, 255, 240, 196]];
    T = clamp(T, 0, 1);
    for (let i = 1; i < st.length; i++) if (T <= st[i][0]) { const a = st[i - 1], b = st[i], f = (T - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f)]; }
    return st[5].slice(1);
  },
  geo(k) {
    const { W, H } = k, u = clamp(Math.min(W, H) * .25, 80, 210);
    const cx = W * .5 + u * .05, base = k.ey - 3, fy = base - u * .8;
    const iw = u * .64 * (1 + .22 * k.flat), ih = u * .12 * (1 - .25 * k.flat);
    const icx = cx + u * .08, iy = fy - ih;
    return { u, cx, base, fy, iw, ih, icx, iy, hl: u * .46, ht: u * .21, Lh: u * 1.3 };
  },
  strike(k, s, g, big) {
    const pw = big ? 2.4 : 1, hot = k.heat;
    const n = Math.round((8 + 60 * hot * hot + 14 * s.lv) * pw + R() * 4);
    for (let i = 0; i < n && k.sp.length < 900; i++) {
      const dir = R() < .5 ? -1 : 1, ang = .04 + R() * (big ? 1.25 : .85), v = (170 + R() * 480) * (.6 + .7 * hot) * (big ? 1.25 : 1);
      k.sp.push({ x: g.icx + (R() - .5) * g.iw * .5, y: g.iy - 1, vx: dir * Math.cos(ang) * v, vy: -Math.sin(ang) * v, a: 0, l: .35 + R() * .8 * (.6 + hot), w: .8 + R() * 1.4, b: 0 });
    }
    const nf = Math.round((2 + 5 * hot) * pw);
    for (let i = 0; i < nf; i++) k.fk.push({ x: g.icx + (R() - .5) * g.iw * .7, y: g.iy, vx: (R() - .5) * 220, vy: -(60 + R() * 160), r: R() * 6, vr: (R() - .5) * 18, z: 1.5 + R() * 2.5, a: 0, l: .9 + R() * .6 });
    k.fl = big ? 1.7 : .7 + .5 * hot;
    k.heat = Math.min(1, k.heat + (big ? .14 : .04 + .04 * s.lv));
    k.flat = Math.min(1, k.flat + .02);
  },
  /* 망치 각도: 0 = 쇳덩이 위에 닿음, 클수록 높이 듦 */
  swing(ph) {
    const ez = v => v * v * (3 - 2 * v);
    if (ph < .1) return .1 * Math.sin(Math.PI * ph / .1);
    if (ph < .2) return 0;
    if (ph < .62) return 1.35 * ez((ph - .2) / .42);
    if (ph < .82) return 1.35 + .05 * Math.sin(Math.PI * (ph - .62) / .2);
    const e = (ph - .82) / .18; return 1.35 * (1 - e * e);
  },
  step(k, s) {
    const { W, H, x } = k, dt = s.dt, g = this.geo(k);
    if (k.fin === 2) {
      k.A += (1.05 - k.A) * Math.min(1, dt * 4);
      k.heat *= Math.exp(-dt / 1.3);
      if (k.heat > .12 && R() < dt * 26 * k.heat) k.st.push({ x: g.icx + (R() - .5) * g.iw * .8, y: g.iy - 2, r: 5 + R() * 8, vx: (R() - .5) * 14, vy: -(28 + R() * 40), a: 0, l: 1.4 + R() * 1.4 });
    } else {
      k.ph += dt / k.P;
      if (k.ph >= 1) {
        k.ph -= 1; k.P = lerp(1.3, .46, s.lv) * (.92 + R() * .16);
        const big = k.fin === 1;
        this.strike(k, s, g, big);
        if (big) k.fin = 2;
      }
      k.A = this.swing(k.ph);
      const target = s.work ? .28 + .55 * s.lv : k.heat;
      k.heat += (target - k.heat) * Math.min(1, dt * .5);
    }
    k.fl *= Math.exp(-dt / .09);
    const hot = clamp(k.heat);
    Object.assign(k.u, { L: hot, D: s.dn, O: s.on, F: Math.min(1.5, k.fl), X0: g.icx / W, X1: 1 - (g.iy + g.ih / 2) / H });
    x.clearRect(0, 0, W, H);
    /* 화로에서 올라가는 불티 */
    x.globalCompositeOperation = 'lighter';
    k.ea += (3 + 10 * hot) * s.on * dt;
    while (k.ea > 1) { k.ea--; if (k.em.length < 80) k.em.push({ x: W * (.17 + (R() - .5) * .14), y: k.ey - H * (.27 + R() * .04), vx: (R() - .5) * 20, vy: -(30 + R() * 50), a: 0, l: 1.5 + R() * 2.5, ph: R() * 7 }); }
    k.em = k.em.filter(e => {
      e.a += dt; if (e.a > e.l) return false;
      e.vx += Math.sin(k.t * 2 + e.ph) * 20 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
      const T = 1 - e.a / e.l; x.globalAlpha = T * .7 * s.on; x.fillStyle = T > .5 ? '#ffc46a' : '#ff6a24'; x.fillRect(e.x, e.y, 1.6, 1.6);
      return true;
    });
    /* 모루 */
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = s.on;
    const { u, cx, base, fy } = g, ft = fy + .19 * u, wy = fy + .52 * u;
    x.beginPath();
    x.moveTo(cx - .6 * u, fy); x.lineTo(cx + .72 * u, fy); x.lineTo(cx + .72 * u, ft - .05 * u);
    x.quadraticCurveTo(cx + .7 * u, ft, cx + .58 * u, ft);
    x.quadraticCurveTo(cx + .32 * u, ft + .02 * u, cx + .3 * u, wy);
    x.quadraticCurveTo(cx + .36 * u, base - .12 * u, cx + .64 * u, base - .07 * u);
    x.lineTo(cx + .66 * u, base); x.lineTo(cx - .58 * u, base); x.lineTo(cx - .56 * u, base - .07 * u);
    x.quadraticCurveTo(cx - .3 * u, base - .12 * u, cx - .24 * u, wy);
    x.quadraticCurveTo(cx - .27 * u, ft + .02 * u, cx - .46 * u, ft);
    x.quadraticCurveTo(cx - .84 * u, ft + .01 * u, cx - 1.18 * u, fy + .055 * u);
    x.quadraticCurveTo(cx - .86 * u, fy - .004 * u, cx - .6 * u, fy);
    x.closePath();
    const ag = x.createLinearGradient(0, fy, 0, base);
    ag.addColorStop(0, '#34353b'); ag.addColorStop(.12, '#1d1e22'); ag.addColorStop(1, '#09090b');
    x.fillStyle = ag; x.fill();
    const glow = .12 + .7 * hot * hot + .5 * Math.min(1, k.fl);
    const rg = x.createRadialGradient(g.icx, fy, 0, g.icx, fy, u * 1.1);
    rg.addColorStop(0, `rgba(255,130,40,${(.45 * glow).toFixed(3)})`); rg.addColorStop(1, 'rgba(255,90,20,0)');
    x.save(); x.clip(); x.fillStyle = rg; x.fillRect(cx - 1.3 * u, fy, 2.2 * u, u); x.restore();
    x.strokeStyle = `rgba(255,190,120,${(.18 + .5 * glow).toFixed(3)})`; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(cx - 1.12 * u, fy + .05 * u); x.quadraticCurveTo(cx - .86 * u, fy - .004 * u, cx - .6 * u, fy); x.lineTo(cx + .72 * u, fy); x.stroke();
    x.strokeStyle = 'rgba(255,120,50,.14)'; x.beginPath(); x.moveTo(cx - .58 * u, base - .07 * u); x.quadraticCurveTo(cx - .3 * u, base - .12 * u, cx - .24 * u, wy); x.stroke();
    /* 쇳덩이 */
    const [r0, g0, b0] = this.bb(hot), [r1, g1, b1] = this.bb(Math.min(1, hot * 1.12 + .05));
    const ig = x.createLinearGradient(0, g.iy, 0, g.iy + g.ih);
    ig.addColorStop(0, `rgb(${r1 | 0},${g1 | 0},${b1 | 0})`); ig.addColorStop(1, `rgb(${r0 * .7 | 0},${g0 * .6 | 0},${b0 * .6 | 0})`);
    x.shadowColor = `rgba(255,${100 + 80 * hot | 0},40,${(.8 * hot).toFixed(2)})`; x.shadowBlur = 6 + 22 * hot;
    x.fillStyle = ig; x.beginPath(); x.roundRect(g.icx - g.iw / 2, g.iy, g.iw, g.ih, g.ih * .35); x.fill();
    x.shadowBlur = 0;
    x.globalCompositeOperation = 'lighter';
    x.globalAlpha = s.on * (.25 + .6 * hot * hot); x.drawImage(hot > .7 ? SP.y : SP.o, g.icx - g.iw * 1.1, g.iy - g.ih * 3, g.iw * 2.2, g.ih * 6.5);
    x.globalAlpha = s.on * Math.min(1, k.fl) * .9; x.drawImage(SP.y, g.icx - u * .45, g.iy - u * .45, u * .9, u * .9);
    x.globalAlpha = s.on * Math.min(1, k.fl * .6); x.drawImage(SP.w, g.icx - u * .16, g.iy - u * .16, u * .32, u * .32);
    /* 망치: 손(오른쪽)을 축으로 돔. 쉴 때는 자루가 가로, 머리가 세로로 쇳덩이 위 */
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = s.on;
    const lift = clamp(k.A / 1.35), hx = g.icx + g.Lh + u * .06 * lift, hy = g.iy - g.hl / 2 - u * .34 * lift;
    const th = Math.PI + k.A, hcx = hx + Math.cos(th) * g.Lh, hcy = hy + Math.sin(th) * g.Lh;
    x.save(); x.translate(hcx, hcy); x.rotate(th + Math.PI);
    const hw = u * .075, wg = x.createLinearGradient(0, -hw, 0, hw);
    wg.addColorStop(0, '#7a5232'); wg.addColorStop(.5, '#4a301c'); wg.addColorStop(1, '#24170d');
    x.fillStyle = wg; x.beginPath(); x.roundRect(g.ht * .3, -hw / 2, g.Lh - g.ht * .3 + u * .12, hw, hw * .4); x.fill();
    x.fillStyle = '#1a120c'; x.beginPath(); x.roundRect(g.Lh - u * .3, -hw * .62, u * .42, hw * 1.24, hw * .5); x.fill();
    const sg = x.createLinearGradient(-g.ht / 2, 0, g.ht / 2, 0);
    sg.addColorStop(0, '#5a5e68'); sg.addColorStop(.45, '#2c2f36'); sg.addColorStop(1, '#121317');
    x.fillStyle = sg; x.beginPath(); x.roundRect(-g.ht / 2, -g.hl / 2, g.ht, g.hl, u * .03); x.fill();
    x.fillStyle = '#2a2c32'; x.fillRect(-g.ht * .6, g.hl / 2 - u * .06, g.ht * 1.2, u * .06);
    x.fillRect(-g.ht * .6, -g.hl / 2, g.ht * 1.2, u * .05);
    const near = (1 - lift) * (.25 + .9 * hot) + Math.min(1, k.fl) * .5;
    x.fillStyle = `rgba(255,150,60,${(.55 * near).toFixed(3)})`; x.fillRect(-g.ht * .6, g.hl / 2 - u * .02, g.ht * 1.2, u * .02);
    x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-g.ht / 2 + 1, -g.hl / 2 + 3); x.lineTo(-g.ht / 2 + 1, g.hl / 2 - 3); x.stroke();
    x.restore();
    /* 불꽃 */
    x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    const faceL = cx - 1.1 * u, faceR = cx + .72 * u;
    k.sp = k.sp.filter(p => {
      p.a += dt; if (p.a > p.l) return false;
      p.vy += 1150 * dt; p.vx *= .993; p.x += p.vx * dt; p.y += p.vy * dt;
      const floor = p.x > faceL && p.x < faceR && p.y < fy + 4 ? fy : k.ey;
      if (p.y > floor && p.vy > 0 && p.b < 2) {
        p.y = floor; p.vy *= -.3; p.vx *= .6; p.b++;
        if (p.w > 1.3 && R() < .5) k.sp.push({ x: p.x, y: floor - 1, vx: (R() - .5) * 140, vy: -(50 + R() * 110), a: p.a, l: p.l, w: p.w * .5, b: 1 });
      }
      if (p.y > k.ey + 4) return false;
      const T = 1 - p.a / p.l;
      const c = T > .72 ? '255,250,228' : T > .45 ? '255,208,112' : T > .2 ? '255,132,40' : '210,58,18';
      x.globalAlpha = Math.min(1, T * 1.6) * s.on; x.strokeStyle = `rgb(${c})`; x.lineWidth = p.w;
      x.beginPath(); x.moveTo(p.x - p.vx * .02, p.y - p.vy * .02); x.lineTo(p.x, p.y); x.stroke();
      x.globalAlpha = T * .3 * s.on; x.drawImage(T > .45 ? SP.y : SP.o, p.x - 6, p.y - 6, 12, 12);
      return true;
    });
    /* 떨어지는 쇠 비늘 */
    x.globalCompositeOperation = 'source-over';
    k.fk = k.fk.filter(f => {
      f.a += dt; if (f.a > f.l) return false;
      f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vr * dt;
      if (f.y > k.ey) return false;
      const T = 1 - f.a / f.l; x.globalAlpha = T * s.on;
      x.fillStyle = T > .6 ? '#c2401a' : '#3a1a12';
      x.save(); x.translate(f.x, f.y); x.rotate(f.r); x.fillRect(-f.z / 2, -f.z / 3, f.z, f.z * .66); x.restore();
      return true;
    });
    /* 마무리: 식으며 오르는 김 */
    k.st = k.st.filter(m => {
      m.a += dt; const f = m.a / m.l; if (f > 1) return false;
      m.x += (m.vx + Math.sin(k.t * 1.5 + m.r) * 8) * dt; m.y += m.vy * dt;
      const r = m.r * (1 + f * 3);
      x.globalAlpha = .22 * Math.sin(Math.PI * f) * s.on; x.drawImage(SP.w, m.x - r, m.y - r, r * 2, r * 2);
      return true;
    });
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    k.lit = [255, 140, 60, .05 + .28 * hot * hot + .45 * Math.min(1, k.fl)];
  }
};

const SCENES = [
  { id: 'fire', name: '모닥불', o: FIRE },
  { id: 'type', name: '타자 불꽃', o: TYPE },
  { id: 'warp', name: '하이퍼스페이스', o: WARP },
  { id: 'aurora', name: '오로라', o: AUR },
  { id: 'storm', name: '번개 폭풍', o: STORM },
  { id: 'sea', name: '심해', o: SEA },
  { id: 'forge', name: '대장간', o: FORGE }
];

/* ---------- 판(캔버스)과 화면 효과 준비 ---------- */
const layer = D.createElement('div'); layer.id = 'snail-fx'; layer.setAttribute('aria-hidden', 'true');
const gc = D.createElement('canvas'), fc = D.createElement('canvas');
layer.append(gc, fc);
const ctx = fc.getContext('2d');
const gl = gc.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' });
const progs = {};
let vbuf = null;
function prog(sc) {
  if (!gl) return null;
  if (progs[sc.id] !== undefined) return progs[sc.id];
  const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn('[snail-fx]', gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + sc.o.fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[snail-fx]', gl.getProgramInfoLog(p)); return (progs[sc.id] = null); }
  if (!vbuf) { vbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); }
  const U = { a: gl.getAttribLocation(p, 'a') };
  ['uR', 'uT', 'uL', 'uD', 'uO', 'uF', 'uB', 'uX'].forEach(n => U[n] = gl.getUniformLocation(p, n));
  return (progs[sc.id] = { p, U });
}

/* ---------- 상태 ---------- */
let idx = -1;                 // 고른 연출 번호, -1 = 끔
let k = null;                 // 지금 연출의 움직이는 것들
let phase = 'idle';           // idle → work → done → fade → idle
let el = 0, dn = 0, on = 0, demo = 0, lastBusy = -1e9, raf = 0, lastT = 0, busyNow = false;
const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
let geo = { ey: innerHeight - 96, ix0: 10, ix1: innerWidth - 10 };

function size() {
  const W = innerWidth, H = innerHeight, r = dpr();
  if (fc.width !== Math.round(W * r) || fc.height !== Math.round(H * r)) { fc.width = Math.round(W * r); fc.height = Math.round(H * r); }
  ctx.setTransform(r, 0, 0, r, 0, 0);
  if (k) {
    const sc = Math.min(k.sc.scale * r, Math.sqrt(650000 / Math.max(1, W * H)));
    const gw = Math.max(1, Math.round(W * sc)), gh = Math.max(1, Math.round(H * sc));
    if (gc.width !== gw || gc.height !== gh) { gc.width = gw; gc.height = gh; }
    k.W = W; k.H = H;
  }
}

function pick(i) {
  idx = i;
  HTML.toggleAttribute('data-snail-fx', i >= 0);
  if (i < 0) { HTML.removeAttribute('data-snail-scene'); HTML.style.removeProperty('--snail-acc'); stop(); k = null; refreshBtn(); return; }
  const sc = SCENES[i];
  HTML.setAttribute('data-snail-scene', sc.id);
  HTML.style.setProperty('--snail-acc', sc.o.acc);
  k = { sc: sc.o, id: sc.id, W: innerWidth, H: innerHeight, x: ctx, u: {}, lit: [0, 0, 0, 0], t: R() * 50, heatCss: 0, ...geo };
  sc.o.init(k);
  size();
  refreshBtn();
}

function stop() {
  phase = 'idle'; el = 0; dn = 0; on = 0; demo = 0;
  layer.classList.remove('on'); HTML.removeAttribute('data-snail-run');
  HTML.style.setProperty('--snail-la', '0'); HTML.style.setProperty('--snail-heat', '0');
  clock.hidden = true;
  if (raf) cancelAnimationFrame(raf); raf = 0;
}

function startLoop() {
  if (raf || !k) return;
  layer.classList.add('on'); HTML.setAttribute('data-snail-run', '');
  lastT = performance.now();
  raf = requestAnimationFrame(frame);
}

function frame(now) {
  raf = 0;
  if (!k) return;
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  const busy = busyNow;
  if (demo > 0) { demo -= dt; if (demo <= 0 && !busy) { phase = 'done'; dn = 0; k.sc.done?.(k); } }
  if (phase === 'work' && !busy && demo <= 0) { phase = 'done'; dn = 0; k.sc.done?.(k); }
  if (phase !== 'work' && busy) { phase = 'work'; dn = 0; if (on < .05) el = 0; }
  if (phase === 'work') { el += dt; on = Math.min(1, on + dt / .9); }
  else if (phase === 'done') { dn += dt / FINISH; on = Math.min(1, on + dt / .9); if (dn >= 1) { dn = 1; phase = 'fade'; } }
  else if (phase === 'fade') { on -= dt / FADE; if (on <= 0) { k.sc.reset?.(k); stop(); return; } }
  k.t += dt;
  size();
  Object.assign(k, geo);
  const s = { work: phase === 'work', lv: demo > 0 ? .75 : sm(0, RAMP, el), dn: phase === 'work' ? 0 : dn, on: clamp(on), el, dt };
  k.u = {};
  k.sc.step(k, s);
  drawGL(s);
  const [r, g, b, a] = k.lit;
  HTML.style.setProperty('--snail-lit', `${r} ${g} ${b}`);
  HTML.style.setProperty('--snail-la', clamp(a).toFixed(2));
  HTML.style.setProperty('--snail-heat', (k.heatCss || 0).toFixed(2));
  if (phase === 'work' && demo <= 0) { const txt = Math.floor(el / 60) + ':' + String(Math.floor(el % 60)).padStart(2, '0'); if (clock.textContent !== txt) clock.textContent = txt; clock.hidden = false; }
  else clock.hidden = true;
  raf = requestAnimationFrame(frame);
}

function drawGL() {
  const P = prog(SCENES[idx]);
  if (!P) return;
  const U = P.U, u = k.u;
  gl.useProgram(P.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbuf); gl.enableVertexAttribArray(U.a); gl.vertexAttribPointer(U.a, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, gc.width, gc.height);
  gl.uniform2f(U.uR, gc.width, gc.height); gl.uniform1f(U.uT, k.t % 600);
  gl.uniform1f(U.uL, u.L || 0); gl.uniform1f(U.uD, u.D || 0); gl.uniform1f(U.uO, u.O || 0); gl.uniform1f(U.uF, u.F || 0);
  gl.uniform1f(U.uB, clamp((k.H - k.ey) / k.H, .02, .6));
  gl.uniform2f(U.uX, u.X0 || 0, u.X1 || 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* ---------- Claude가 일하는 중인지, 입력창 위치 ---------- */
function isBusy() {
  if (D.querySelector('[class*="stopIcon_"]')) lastBusy = performance.now();
  return performance.now() - lastBusy < QUIET * 1000;
}
function readGeo() {
  const f = D.querySelector('[class*="chatContainer_"] > [class*="inputContainer_"] fieldset[class*="inputContainer_"]') || D.querySelector('fieldset[class*="inputContainer_"]');
  if (f) { const r = f.getBoundingClientRect(); if (r.width > 40) geo = { ey: r.top, ix0: r.left + 6, ix1: r.right - 6 }; }
  else geo = { ey: innerHeight - 96, ix0: 10, ix1: innerWidth - 10 };
}
function clearCover() {
  const cc = D.querySelector('[class*="chatContainer_"]');
  for (let n = cc && cc.parentElement; n && n !== D.body; n = n.parentElement) if (!n.hasAttribute('data-snail-clear')) n.setAttribute('data-snail-clear', '');
}
setInterval(() => {
  if (idx < 0) return;
  readGeo(); clearCover();
  busyNow = isBusy();
  if (busyNow && phase === 'idle') { phase = 'work'; if (on < .05) el = 0; k && k.sc.start?.(k); startLoop(); }
}, 300);

/* ---------- 왼쪽 위 버튼과 고르는 목록 ---------- */
const NS = 'http://www.w3.org/2000/svg';
function icon(paths, sw = 1.8) {
  const s = D.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', String(sw)); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  for (const d of paths) { const p = D.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
}
const OFF_ICON = ['M12 3v8', 'M6.3 6.3a8 8 0 1 0 11.4 0'];
const btn = D.createElement('button'); btn.id = 'snail-fx-btn'; btn.type = 'button';
btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
const clock = D.createElement('span'); clock.id = 'snail-fx-clock'; clock.hidden = true;
const menu = D.createElement('div'); menu.id = 'snail-fx-menu'; menu.setAttribute('role', 'menu'); menu.hidden = true;
const head = D.createElement('div'); head.className = 'snail-fx-head'; head.textContent = '일하는 중 연출';
menu.append(head);
const items = [];
function item(i, name, paths, acc) {
  const b = D.createElement('button'); b.type = 'button'; b.className = 'snail-fx-item'; b.setAttribute('role', 'menuitemradio');
  const ic = icon(paths); if (acc) ic.style.color = acc;
  const n = D.createElement('span'); n.className = 'n'; n.textContent = name;
  const ck = D.createElement('span'); ck.className = 'ck'; ck.textContent = '✓';
  b.append(ic, n, ck);
  b.addEventListener('click', () => { pick(i); closeMenu(); if (i >= 0 && !busyNow) { demo = 4; phase = 'work'; el = 0; k.sc.start?.(k); startLoop(); } });
  items.push([i, b]); return b;
}
SCENES.forEach((sc, i) => menu.append(item(i, sc.name, sc.o.icon, sc.o.acc)));
const sep = D.createElement('div'); sep.className = 'snail-fx-sep'; menu.append(sep);
menu.append(item(-1, '끄기', OFF_ICON, 'rgba(255,255,255,.7)'));

function refreshBtn() {
  btn.replaceChildren(icon(idx >= 0 ? SCENES[idx].o.icon : OFF_ICON));
  const label = idx >= 0 ? `일하는 중 연출: ${SCENES[idx].name}. 바꾸기` : '일하는 중 연출: 꺼짐. 켜기';
  btn.setAttribute('aria-label', label); btn.title = label;
  for (const [i, b] of items) b.setAttribute('aria-checked', String(i === idx));
}
function openMenu() { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); (items.find(([i]) => i === idx) || items[0])[1].focus(); }
function closeMenu() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden ? openMenu() : closeMenu(); });
D.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn && !btn.contains(e.target)) closeMenu(); }, true);
menu.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); btn.focus(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const list = items.map(([, b]) => b), at = list.indexOf(D.activeElement);
    list[(at + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus();
  }
});

/* ---------- 시작: 창마다 다른 연출을 차례로 ---------- */
function mount() {
  if (!D.body) return setTimeout(mount, 50);
  D.body.append(layer, btn, clock, menu);
  let n = 0;
  /* 창끼리 기억이 이어지면 차례로, 처음이거나 기억을 못 쓰면 무작위로 */
  try { const v = localStorage.getItem('snailFx.next'); n = v === null ? Math.floor(R() * SCENES.length) : (parseInt(v, 10) || 0); localStorage.setItem('snailFx.next', String(n + 1)); } catch (e) { n = Math.floor(R() * SCENES.length); }
  const light = D.body.classList.contains('vscode-light') || D.body.classList.contains('vscode-high-contrast-light');
  pick(light ? -1 : n % SCENES.length);
  addEventListener('resize', () => { if (raf) size(); });
  /* 시험 화면용: 일한 시간을 건너뛰어 '전력' 장면을 바로 본다 */
  if (typeof window.__snailFxTest === 'function') window.__snailFxTest({ pick, skip: sec => { el = sec; on = 1; size(); Object.assign(k, geo); for (let i = 0; i < 240; i++) { k.t += 1 / 60; k.u = {}; k.sc.step(k, { work: true, lv: sm(0, RAMP, el), dn: 0, on: 1, el, dt: 1 / 60 }); } }, state: () => ({ idx, phase, el, on, busy: busyNow }) });
}
mount();
} catch (e) { console.warn('[snail-fx]', e); }
})();
