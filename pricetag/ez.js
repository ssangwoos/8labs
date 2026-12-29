/* 에이트 전자가격표 — 공통 코드 (그리기 · 기기 통신 데이터 · 저장소)
   EZ Sign 통신 형식 참고: alt-core/nfc-eink, niw/EPaperNFCSwift, xyx0no646/EZSignWriter (모두 MIT) */
(function(){
'use strict';
const CFG={apiKey:"AIzaSyD1LHBaYbxaHfZTOQwZrYqDoNNcJkq-Z_8",authDomain:"promptmarket-c3c3a.firebaseapp.com",projectId:"promptmarket-c3c3a",storageBucket:"promptmarket-c3c3a.firebasestorage.app",messagingSenderId:"235384803267",appId:"1:235384803267:web:ae44b6158c6ce31ebe3776"};
const SDK='https://www.gstatic.com/firebasejs/10.12.2/';
const OWNER='8_beauty@naver.com';
const PS=32,TS=16;                         // 상품/기기를 나눠 담는 문서 수 (1만 개도 32번만 읽음)
const DEFCFG={store:'EIGHT PHARMACY',barcode:true,qr:true,en:true,spec:true,nameSize:1,mirror:false,rot180:false,method:'raw'};

/* ───────── 도구 ───────── */
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const won=n=>(n===''||n==null||isNaN(n))?'':Number(n).toLocaleString('ko-KR');
const num=v=>{const t=String(v==null?'':v).replace(/[^\d.-]/g,'');if(t===''||isNaN(t))return '';return Math.max(0,Math.round(+t))};
const fnv=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h>>>0};
const hex=a=>Array.from(a,b=>(b&255).toString(16).padStart(2,'0')).join('').toUpperCase();
const unhex=s=>{const o=new Uint8Array(s.length>>1);for(let i=0;i<o.length;i++)o[i]=parseInt(s.substr(i*2,2),16);return o};
const okCode=c=>{c=String(c==null?'':c).trim();return c&&c.length<=80&&!/^__.*__$/.test(c)?c:''};

/* ───────── 표시 내용 ───────── */
const TPL={auto:'자동',basic:'기본',sale:'할인',event:'행사',big:'큰 가격'};
const isCt=t=>/^c[0-9a-z]{4,12}$/.test(t||'');           // 직접 만든 양식
const tpls=cfg=>Object.assign({},TPL,cfg&&cfg.tpls);
function tplOf(p){if(p.t&&p.t!=='auto'&&(TPL[p.t]||isCt(p.t)))return p.t;if(p.m)return 'event';if(+p.o>+p.p&&p.p!=='')return 'sale';return 'basic'}
const layKeys=(c,t)=>Object.keys(c.lay||{}).filter(k=>k.split('@')[0]===t).sort();
function hashOf(p,cfg){const c=Object.assign({},DEFCFG,cfg);
  return fnv(JSON.stringify([p.n,c.en?p.e:'',c.spec?p.s:'',p.o,p.p,p.m,p.x,tplOf(p),c.barcode?(p.b||p.c):'',c.store,c.nameSize,c.qr?p.q:''].concat(layKeys(c,tplOf(p)).map(k=>[k,c.lay[k],p.c])))).toString(36)}

/* 0 검정 1 흰색 2 노랑 3 빨강 — 글자 가장자리가 번지지 않게 색별로 따로 찍는다 */
const PAL=[[24,24,26],[250,250,246],[246,200,20],[200,28,28]];
const FB='"Pretendard EZ","Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
let sc=null,sx=null;
function Panel(W,H){
  if(!sc){sc=document.createElement('canvas');sx=null}
  if(sc.width!==W||sc.height!==H||!sx){sc.width=W;sc.height=H;sx=sc.getContext('2d',{willReadFrequently:true})}
  const px=new Uint8Array(W*H).fill(1);
  const me={W,H,px,
    rect(x,y,w,h,c){x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);
      for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)px.fill(c,j*W+Math.max(0,x),j*W+Math.min(W,Math.max(0,x+w)))},
    font(sz,wt){sx.font=(wt||800)+' '+sz+'px '+FB},
    width(t,sz,wt){me.font(sz,wt);return sx.measureText(t).width},
    text(t,x,y,sz,c,o){o=o||{};if(!t)return;sx.clearRect(0,0,W,H);me.font(sz,o.wt);sx.fillStyle='#000';sx.textAlign=o.al||'left';sx.textBaseline='alphabetic';sx.fillText(t,x,y);
      const y0=Math.max(0,Math.floor(y-sz*1.2)),y1=Math.min(H,Math.ceil(y+sz*.5));if(y1<=y0)return;
      const d=sx.getImageData(0,y0,W,y1-y0).data;for(let i=0,n=(y1-y0)*W;i<n;i++)if(d[i*4+3]>=118)px[y0*W+i]=c}};
  return me}
function wrap(P,t,sz,max,wt){const out=[];let line='';
  for(const w of String(t).trim().split(/\s+/)){
    const tr=line?line+' '+w:w;
    if(P.width(tr,sz,wt)<=max){line=tr;continue}
    if(line){out.push(line);line=''}
    if(P.width(w,sz,wt)<=max){line=w;continue}
    for(const ch of w){if(P.width(line+ch,sz,wt)<=max)line+=ch;else{out.push(line);line=ch}}}
  if(line)out.push(line);return out}
function fit(P,t,sz,max,wt,min){while(sz>(min||9)&&P.width(t,sz,wt)>max)sz--;return sz}
function clip(P,t,sz,max,wt){t=String(t);if(P.width(t,sz,wt)<=max)return t;while(t&&P.width(t+'…',sz,wt)>max)t=t.slice(0,-1);return t+'…'}

const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],
 PAR=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
function ean13(s){if(!/^\d{13}$/.test(s))return null;let k=0;for(let i=0;i<12;i++)k+=+s[i]*(i%2?3:1);if((10-k%10)%10!==+s[12])return null;
  const R=x=>L[x].replace(/./g,c=>c==='1'?'0':'1'),G=x=>R(x).split('').reverse().join('');let b='101';
  for(let i=1;i<7;i++)b+=PAR[+s[0]][i-1]==='L'?L[+s[i]]:G(+s[i]);b+='01010';for(let i=7;i<13;i++)b+=R(+s[i]);return b+'101'}

const QURL='https://8pharmacy.kr/product.html?id=';
function qrOf(id){if(!id||!window.qrcode)return null;const q=qrcode(0,'L');q.addData(QURL+id);q.make();return q}
/* ── 직접 만든 레이아웃 ── 칸: f 종류, x y w h 위치, s 글자 크기(넘치면 자동으로 줄어듦), wt 굵기, al 가로, v 세로, c 색, t 글 */
const offOf=p=>(+p.o>+p.p&&p.p!=='')?Math.round((1-p.p/p.o)*100):0;
function valOf(e,p,cfg){const o=offOf(p);switch(e.f){case 'name':return p.n;case 'en':return p.e;case 'spec':return p.s;case 'sub':return [p.e,p.s].filter(Boolean).join('  ·  ');
  case 'price':return p.p===''||p.p==null?'':won(p.p);case 'orig':return o>0?won(p.o)+'원':'';case 'off':return o>0?o+'%':'';case 'promo':return p.m||(o>0?o+'% 할인':'');
  case 'memo':return p.x;case 'store':return cfg.store;case 'code':return p.b||p.c;case 'text':return e.t;default:return ''}}
function drawLay(els,p,cfg,W,H){const P=Panel(W,H);
  for(const e of els){const c=e.c||0,wt=e.wt||800,al=e.al||'left';
    if(e.f==='rect'){P.rect(e.x,e.y,e.w,e.h,c);continue}
    if(e.f==='qr'){const Q=qrOf(p.q);if(!Q)continue;const n=Q.getModuleCount(),u=Math.max(1,Math.floor(Math.min(e.w,e.h)/n));for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(Q.isDark(j,i))P.rect(e.x+i*u,e.y+j*u,u,u,0);continue}
    if(e.f==='bar'){const b=ean13(String(p.b||p.c||''));if(!b)continue;const u=Math.max(1,Math.floor(e.w/95));for(let i=0;i<95;i++)if(b[i]==='1')P.rect(e.x+i*u,e.y,u,e.h,0);continue}
    const v=String(valOf(e,p,cfg)||'');if(!v)continue;let sz=e.s||20,ls=[v],un=0;const price=e.f==='price';
    if(price){for(;sz>10;sz--){un=Math.max(9,Math.round(sz*.33));if(P.width(v,sz,wt)+P.width('원',un,wt)+sz*.06<=e.w&&sz*.95<=e.h)break}}
    else for(;;sz--){ls=wrap(P,v,sz,e.w,wt);if(ls.length*sz*1.18<=e.h+sz*.2||sz<=9)break}
    const mx=Math.max(1,Math.floor((e.h+sz*.2)/(sz*1.18)));if(ls.length>mx){ls=ls.slice(0,mx);ls[mx-1]=clip(P,ls[mx-1]+' …',sz,e.w,wt)}
    const bh=price?sz*.95:ls.length*sz*1.18,y0=e.y+(e.v==='b'?e.h-bh:e.v==='m'?(e.h-bh)/2:0),X=al==='right'?e.x+e.w:al==='center'?e.x+e.w/2:e.x;
    if(price){const g=sz*.06,uw=P.width('원',un,wt),pw=P.width(v,sz,wt),full=pw+g+uw,L0=al==='right'?X-full:al==='center'?X-full/2:X,by=Math.round(y0+sz*.76);P.text(v,Math.round(L0),by,sz,c,{wt});P.text('원',Math.round(L0+pw+g),by,un,c,{wt});continue}
    ls.forEach((l,i)=>{const by=Math.round(y0+sz*(.94+i*1.18));P.text(l,Math.round(X),by,sz,c,{wt,al});
      if(e.f==='orig'){const w=P.width(l,sz,wt),lx=al==='right'?X-w:al==='center'?X-w/2:X;P.rect(lx-2,by-sz*.38,w+4,Math.max(1,sz*.08),c)}})}
  return P}
function defLay(t,W,H){const big=H>=260,band=t==='sale'||t==='event',a=[],R=W-(big?16:10);
  if(band){a.push({f:'rect',x:0,y:0,w:W,h:big?52:22,c:t==='sale'?3:2},{f:'promo',x:big?16:10,y:big?6:2,w:W-(big?120:70),h:big?40:18,s:big?32:14,c:t==='sale'?1:0,v:'m'});
    if(t==='event')a.push({f:'off',x:W-(big?100:58),y:big?6:2,w:big?84:48,h:big?40:18,s:big?32:14,c:3,al:'right',v:'m'})}
  if(big){a.push({f:'name',x:16,y:band?62:14,w:W-32,h:84,s:36},{f:'sub',x:16,y:band?146:100,w:W-32,h:20,s:16,wt:600});
    if(band)a.push({f:'orig',x:120,y:165,w:R-120,h:24,s:21,wt:600,al:'right'});
    a.push({f:'price',x:120,y:t==='big'?125:band?185:167,w:R-120,h:t==='big'?112:band?54:72,s:t==='big'?118:band?58:76,c:band?3:0,al:'right',v:'b'},{f:'memo',x:120,y:243,w:R-120,h:17,s:14,wt:600},{f:'rect',x:120,y:262,w:R-120,h:1,c:0},{f:'qr',x:16,y:197,w:87,h:87},{f:'store',x:120,y:268,w:R-120,h:16,s:13,al:'right'})}
  else{a.push({f:'name',x:10,y:band?25:7,w:W-20,h:band?30:44,s:band?16:20});if(band)a.push({f:'orig',x:78,y:52,w:R-78,h:14,s:12,wt:600,al:'right'});
    a.push({f:'price',x:78,y:band?65:t==='big'?50:58,w:R-78,h:band?36:t==='big'?50:42,s:band?38:t==='big'?54:44,c:band?3:0,al:'right',v:'b'},{f:'rect',x:78,y:103,w:R-78,h:1,c:0},{f:'qr',x:10,y:62,w:58,h:58},{f:'store',x:78,y:107,w:R-78,h:14,s:11,al:'right'})}
  return a}
function draw(p,cfg,W,H){
  cfg=Object.assign({},DEFCFG,cfg);const my=(cfg.lay||{})[tplOf(p)+'@'+W+'x'+H];if(my)return drawLay(my,p,cfg,W,H);
  const P=Panel(W,H),k=Math.max(.42,H/300),m=Math.round(16*Math.max(.6,k)),t=tplOf(p),iw=W-m*2;
  const R=v=>Math.round(v);let top=m;
  const off=(+p.o>+p.p&&p.p!=='')?Math.round((1-p.p/p.o)*100):0;
  /* 위 띠 */
  let band='',bc=3,tc=1;
  if(t==='event'){band=p.m||'행사';bc=2;tc=0}else if(t==='sale'){band=p.m||(off>0?off+'% 할인':'할인')}
  if(band){const bh=R(52*k),bs=fit(P,band,R(32*k),iw,800,10);P.rect(0,0,W,bh,bc);P.text(band,m,R(bh/2+bs*.36),bs,tc);
    if(t==='event'&&off>0){const o=off+'%';if(P.width(band,bs)+P.width(o,bs)+20<iw)P.text(o,W-m,R(bh/2+bs*.36),bs,3,{al:'right'})}
    top=bh+R(12*k)}
  /* QR — 왼쪽 아래. 나머지 아래쪽 내용은 그 오른쪽에 놓는다 */
  let bot=H-m,x0=m,qtop=bot;const Q=cfg.qr?qrOf(p.q):null;
  if(Q){const n=Q.getModuleCount(),u=H>=260?3:2,z=n*u;qtop=bot-z;for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(Q.isDark(j,i))P.rect(m+i*u,qtop+j*u,u,u,0);x0=m+z+R(18*k)}
  const cw=W-m-x0;
  /* 아래 줄: 바코드 · 매장명 */
  const code=String(p.b||(Q?'':p.c)||''),bars=cfg.barcode&&H>=200?ean13(code):null,mw=cw>=360?2:1;
  if(bars||cfg.store||(cfg.barcode&&code)){
    const fs=Math.max(10,R(13*k)),fh=bars?R(38*k):fs;
    P.rect(x0,bot-fh-R(9*k),cw,Math.max(1,R(1.4*k)),0);
    if(bars){for(let i=0;i<95;i++)if(bars[i]==='1')P.rect(x0+i*mw,bot-fh,mw,fh-fs,0);P.text(code,x0,bot,fs,0,{wt:600})}
    else if(cfg.barcode&&code)P.text(clip(P,code,fs,cw*.5,600),x0,bot,fs,0,{wt:600});
    if(cfg.store)P.text(clip(P,cfg.store,fs,cw*(code&&cfg.barcode?.46:1),800),W-m,bot,fs,0,{al:'right'});
    bot-=fh+R(18*k)}
  /* 안내 문구 */
  if(p.x){const s=Math.max(11,R(17*k));P.text(clip(P,p.x,s,cw,600),x0,bot,s,0,{wt:600});bot-=R(s*1.45)}
  /* 가격 — 상품명이 읽힐 자리를 먼저 남기고 남는 만큼 크게 */
  const subs=[];if(cfg.en&&p.e)subs.push(p.e);if(cfg.spec&&p.s)subs.push(p.s);
  const ss=Math.max(11,R(18*k)),sub=subs.join('  ·  '),name=p.n||'(이름 없음)';
  const pc=(t==='sale'||t==='event')&&off>0?3:0;
  if(p.p!==''&&p.p!=null){const pt=won(p.p),ot=off>0?won(p.o)+'원':'',os=Math.max(12,R(23*k)),ow=ot?P.width(ot,os,600):0;
    const mn=Math.max(13,R(27*k)),nh=Math.min(2,wrap(P,name,mn,iw).length)*mn*1.18+(sub?ss*1.35:0)+8*k;
    let ps=R((t==='big'?122:92)*k),ws,u,pw,side;
    for(;;ps--){ws=Math.max(11,R(ps*.33));u=P.width('원',ws)+5*k;pw=P.width(pt,ps)+u;side=!ot||pw+ow+14*k<cw;
      if((pw<=cw&&Math.min(bot-ps*.94-(side?0:os*1.15),Q?qtop:1e4)-top>=Math.min(nh,(Q?qtop:1e4)-top))||ps<=R(40*k))break}
    while(pw>cw&&ps>14){ps--;pw=P.width(pt,ps)+u}
    const by=bot-R(ps*(pt.includes(',')?.19:.04));
    P.text('원',W-m,by,ws,pc,{al:'right'});P.text(pt,W-m-u,by,ps,pc,{al:'right'});bot=by-R(ps*.75);
    if(ot){let ox=x0,oy=by;if(!side){ox=W-m-ow;oy=bot-R(os*.25);bot=oy-R(os*.8)}
      P.text(ot,ox,oy,os,0,{wt:600});P.rect(ox-2,oy-R(os*.38),ow+4,Math.max(1,R(2*k)),0)}}
  if(Q)bot=Math.min(bot,qtop);
  /* 이름 */
  let room=bot-R(8*k)-top-(sub?ss*1.35:0);
  let ns=R([28,36,44][cfg.nameSize==null?1:cfg.nameSize]*k),lines;
  for(;;ns--){lines=wrap(P,name,ns,iw);if(lines.length*ns*1.18<=room&&lines.length<=(ns<24*k?3:2)||ns<=Math.max(12,R(22*k)))break}
  const maxL=Math.max(1,Math.floor(room/(ns*1.18)));
  if(lines.length>maxL){lines=lines.slice(0,maxL);lines[maxL-1]=clip(P,lines[maxL-1]+' …',ns,iw)}
  let y=top+ns*.92;for(const l of lines){P.text(l,m,R(y),ns,0);y+=ns*1.18}
  if(sub&&room>0)P.text(clip(P,sub,ss,iw,600),m,R(y-ns*1.18+ss*1.45),ss,0,{wt:600});
  return P}
function paint(cv,p,cfg,W,H,colors){W=W||400;H=H||300;const P=draw(p,cfg,W,H);cv.width=W;cv.height=H;const x=cv.getContext('2d'),im=x.createImageData(W,H);
  for(let i=0;i<P.px.length;i++){let c=P.px[i];if(colors===2)c=c===2?1:c===3?0:c;const q=PAL[c];im.data[i*4]=q[0];im.data[i*4+1]=q[1];im.data[i*4+2]=q[2];im.data[i*4+3]=255}x.putImageData(im,0,0)}
let fontP=null;
function fonts(){return fontP||(fontP=Promise.all([[800,'ExtraBold'],[600,'SemiBold']].map(([w,n])=>{const f=new FontFace('Pretendard EZ','url(fonts/Pretendard-'+n+'.woff2)',{weight:String(w)});return f.load().then(x=>document.fonts.add(x))})).catch(()=>{}))}

/* ───────── 기기 통신 데이터 ───────── */
function parseInfo(h){const d=unhex(h),r={};let i=0;const tl={};
  while(i+2<=d.length){const t=d[i],n=d[i+1];i+=2;if(i+n>d.length)break;tl[t]=d.subarray(i,i+n);i+=n}
  const a=tl[0xA0];if(!a||a.length<7)throw Error('기기 정보를 읽지 못했어요');
  r.bpp=a[1]===7?2:1;r.colors=1<<r.bpp;let H=((a[3]<<8)|a[4])/r.bpp,W=(a[5]<<8)|a[6];
  const sw=W<H;if(sw){const q=W;W=H;H=q}r.W=W;r.H=H;
  r.rot=(W===296||W===250)&&H===128;r.hflip=sw&&!r.rot;r.vflip=W===250&&H===128;
  const nm=tl[0xC0]?Array.from(tl[0xC0]).filter(c=>c>32&&c<127).map(c=>String.fromCharCode(c)).join(''):'';
  r.id=(nm||'EZ')+(tl[0xC1]?'-'+hex(tl[0xC1]):'');r.named=!!(nm||tl[0xC1]);
  r.size=({400:'4.2인치',296:'2.9인치',250:'2.13인치'})[W]||W+'×'+H;return r}
function pack(px,I,cfg){cfg=cfg||{};let W=I.W,H=I.H,a=px;
  if(I.colors===2)a=a.map(c=>c===2?1:c===3?0:c);
  if(cfg.rot180)a=Uint8Array.from(a).reverse();
  if(I.rot){const o=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)o[x*H+(H-1-y)]=a[y*W+x];a=o;const q=W;W=H;H=q}
  if(!!I.hflip!==!!cfg.mirror){const o=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)o[y*W+W-1-x]=a[y*W+x];a=o}
  if(I.vflip){const o=new Uint8Array(W*H);for(let y=0;y<H;y++)o.set(a.subarray(y*W,y*W+W),(H-1-y)*W);a=o}
  const b=I.bpp,n=8/b,rb=Math.ceil(W/n),out=new Uint8Array(rb*H);
  for(let y=0;y<H;y++)for(let g=0;g<rb;g++){const s=(rb-1-g)*n;let v=0;for(let i=0;i<n;i++)v|=(s+i<W?a[y*W+s+i]:0)<<(i*b);out[y*rb+g]=v}
  return out}
/* LZO1X 형식의 "무압축" 블록 */
function lzo(b){const n=b.length,h=[];if(n<=238)h.push(17+n);else{let r=n-18;h.push(0);while(r>255){h.push(0);r-=255}h.push(r)}
  const o=new Uint8Array(h.length+n+3);o.set(h);o.set(b,h.length);o.set([0x11,0,0],h.length+n);return o}
function planRaw(d){const o=[];for(let i=0,s=0;i<d.length;i+=250,s++){const c=d.subarray(i,i+250);if(s>255)throw Error('화면이 너무 커요');o.push('F0D200'+hex([s,c.length])+hex(c))}return o}
function planLzo(d){const o=[];for(let b=0;b*2000<d.length;b++){const z=lzo(d.subarray(b*2000,b*2000+2000));for(let i=0,f=0;i<z.length;i+=250,f++){const c=z.subarray(i,i+250);o.push('F0D300'+(i+250>=z.length?'01':'00')+hex([c.length+2,b,f])+hex(c))}}return o}
function plan(p,I,cfg){cfg=Object.assign({},DEFCFG,cfg);const d=pack(draw(p,cfg,I.W,I.H).px,I,cfg);let a=[planRaw(d),planLzo(d)];if(cfg.method==='lzo')a.reverse();
  return {plans:a,refresh:'F0D4850000',refreshMs:70000}}

/* ───────── 저장소 ───────── */
const S={mode:'',products:new Map(),tags:new Map(),cfg:Object.assign({},DEFCFG),users:[],user:null,role:'',ready:false,cbs:[],
  on(f){this.cbs.push(f)},emit(w){if(this._q)return void(this._w.add(w));this._w=new Set([w]);this._q=setTimeout(()=>{this._q=0;const s=this._w;this.cbs.forEach(f=>f(s))},30)},
  canEdit(){return this.role==='owner'||this.role==='edit'}};
let F=null,un=[];
function clean(p){const s=(v,n)=>String(v==null?'':v).trim().slice(0,n);return{c:okCode(p.c),b:s(p.b,40),n:s(p.n,120),e:s(p.e,120),s:s(p.s,60),o:num(p.o),p:num(p.p),m:s(p.m,40),x:s(p.x,80),t:TPL[p.t]||isCt(p.t)?p.t:'auto',g:s(p.g,40),q:/^[\w-]{1,40}$/.test(p.q||'')?p.q:''}}
function slim(p){const o={};for(const k in p)if(k!=='c'&&p[k]!==''&&!(k==='t'&&p[k]==='auto'))o[k]=p[k];return JSON.stringify(o)}
function fat(c,j){try{return clean(Object.assign(JSON.parse(j),{c}))}catch(e){return null}}
const sid=(k,n)=>'s'+String(fnv(k)%n).padStart(2,'0');

async function load(){if(F)return F;const [a,u,f]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]);
  const app=a.initializeApp(CFG);let db;try{db=f.initializeFirestore(app,{localCache:f.persistentLocalCache({tabManager:f.persistentMultipleTabManager()})})}catch(e){db=f.getFirestore(app)}
  return F={u,f,auth:u.getAuth(app),db}}
function stop(){un.forEach(f=>f());un=[];S.products=new Map();S.tags=new Map();S.users=[];S.ready=false}
async function init(cb){ // cb(state,msg): 'login' | 'verify' | 'denied' | 'ok'
  await load();F.u.onAuthStateChanged(F.auth,async user=>{stop();S.user=user;S.role='';
    if(!user)return cb('login');
    const em=(user.email||'').toLowerCase();
    if(em===OWNER)S.role='owner';
    else{if(!user.emailVerified)return cb('verify');
      try{const r=await F.f.getDoc(F.f.doc(F.db,'ez_users',em));if(r.exists())S.role=r.data().role==='edit'?'edit':'send'}catch(e){}
      if(!S.role)return cb('denied')}
    S.mode='cloud';listen(cb);cb('ok')})}
function listen(cb){const f=F.f,bad=e=>{console.error(e);cb('rules',e.code||'')};
  const col=(name,map,fld,dec)=>{const shards={};let first=true;un.push(f.onSnapshot(f.collection(F.db,name),sn=>{
    sn.docChanges().forEach(ch=>{const id=ch.doc.id,now=ch.type==='removed'?{}:(ch.doc.data()[fld]||{}),old=shards[id]||{};
      for(const k in old)if(!(k in now))S[map].delete(k);
      for(const k in now)if(now[k]!==old[k]){const v=dec(k,now[k]);if(v)S[map].set(k,v)}shards[id]=now});
    if(first){first=false;if(map==='products')S.ready=true}S.emit(map)},bad))};
  col('ez_products','products','p',fat);col('ez_tags','tags','t',(k,j)=>{try{return JSON.parse(j)}catch(e){return null}});
  un.push(f.onSnapshot(f.doc(F.db,'ez_config','main'),d=>{S.cfg=Object.assign({},DEFCFG,d.exists()?d.data():{});S.emit('cfg')},bad));
  if(S.role==='owner')un.push(f.onSnapshot(f.collection(F.db,'ez_users'),sn=>{S.users=sn.docs.map(d=>Object.assign({id:d.id},d.data()));S.emit('users')},bad))}
async function put(name,fld,n,ent){ // ent: [key, string|null(삭제)]
  const by={};for(const[k,v]of ent)(by[sid(k,n)]=by[sid(k,n)]||{})[k]=v===null?F.f.deleteField():v;
  await Promise.all(Object.entries(by).map(([id,o])=>F.f.setDoc(F.f.doc(F.db,name,id),{[fld]:o},{merge:true})))}
S.saveProducts=async a=>{a=a.map(clean).filter(p=>p.c);await put('ez_products','p',PS,a.map(p=>[p.c,slim(p)]));return a.length};
S.delProducts=async cs=>{await put('ez_products','p',PS,cs.map(c=>[c,null]))};
S.saveTag=async(id,t)=>{S.tags.set(id,t);S.emit('tags');await put('ez_tags','t',TS,[[id,JSON.stringify(t)]])};
S.delTag=async id=>{await put('ez_tags','t',TS,[[id,null]])};
S.saveCfg=async c=>{S.cfg=Object.assign({},DEFCFG,c);await F.f.setDoc(F.f.doc(F.db,'ez_config','main'),S.cfg)};
S.saveUser=(em,role)=>F.f.setDoc(F.f.doc(F.db,'ez_users',em),{role});
S.delUser=em=>F.f.deleteDoc(F.f.doc(F.db,'ez_users',em));
/* 8pharmacy.kr 상품 목록(공개 페이지와 같은 데이터)에서 이름·가격·QR용 ID만 읽는다 */
S.pull8=async on=>{const B='https://firestore.googleapis.com/v1/projects/pharmacy-productlist/databases/(default)/documents/products?pageSize=300&mask.fieldPaths=name&mask.fieldPaths=price';
  let tk='',got=[];do{const x=await fetch(B+(tk?'&pageToken='+encodeURIComponent(tk):''));if(!x.ok)throw Error('8pharmacy '+x.status);const j=await x.json();
    for(const d of j.documents||[]){const f=d.fields||{},v=f.price||{};got.push({id:d.name.split('/').pop(),n:(f.name||{}).stringValue||'',p:num(v.integerValue??v.doubleValue??v.stringValue)})}
    tk=j.nextPageToken||'';if(on)on(got.length)}while(tk);
  const out=[];let nw=0,ch=0;for(const g of got){if(!okCode(g.id)||!g.n)continue;const e=S.products.get(g.id);
    if(!e){nw++;out.push({c:g.id,q:g.id,n:g.n,p:g.p});continue}
    const x=Object.assign({},e,{q:g.id,n:g.n});if(e.o!==''&&e.p!==''&&e.p<e.o)x.o=g.p;else x.p=g.p; // 할인 중이면 정가만 갱신
    if(slim(clean(x))!==slim(e)){ch++;out.push(x)}}
  if(out.length)await S.saveProducts(out);return{total:got.length,nw,ch}};
/* 기기 상태: ok 최신 / old 교체 필요 / gone 상품 삭제됨 */
S.tagState=t=>{const p=S.products.get(t.c);return !p?'gone':t.h===hashOf(p,S.cfg)?'ok':'old'};
S.tagsBy=()=>{const m=new Map();for(const[id,t]of S.tags){if(!m.has(t.c))m.set(t.c,[]);m.get(t.c).push(Object.assign({id},t))}return m};
const A={login:(e,p)=>F.u.signInWithEmailAndPassword(F.auth,e,p),
  join:async(e,p)=>{const r=await F.u.createUserWithEmailAndPassword(F.auth,e,p);await F.u.sendEmailVerification(r.user)},
  reset:e=>F.u.sendPasswordResetEmail(F.auth,e),out:()=>F.u.signOut(F.auth),reload:async()=>{await F.auth.currentUser.reload();await F.auth.currentUser.getIdToken(true);location.reload()}};
const ERR={'auth/invalid-credential':'메일이나 비밀번호가 맞지 않아요','auth/wrong-password':'비밀번호가 맞지 않아요','auth/user-not-found':'없는 계정이에요','auth/invalid-email':'메일 주소를 확인해 주세요','auth/email-already-in-use':'이미 있는 계정이에요. 로그인해 주세요','auth/weak-password':'비밀번호는 6자 이상이어야 해요','auth/too-many-requests':'잠시 뒤 다시 시도해 주세요','auth/network-request-failed':'인터넷 연결을 확인해 주세요'};

/* 로그인 화면 (PC·폰 공용) */
function gate(box,app){let md='in';
  const show=(h)=>{box.hidden=false;app.hidden=true;box.innerHTML='<div class="gate">'+h+'</div>'};
  const form=()=>{show('<h1>에이트 전자가격표</h1><p>'+(md==='in'?'관리자 또는 등록된 직원 계정으로 로그인하세요.':'관리자가 등록해 준 메일로 계정을 만드세요.')+'</p><form><label>메일<input name="e" type="email" autocomplete="username" required></label><label>비밀번호<input name="p" type="password" autocomplete="'+(md==='in'?'current-password':'new-password')+'" required></label><div class="er" role="alert"></div><button class="pri">'+(md==='in'?'로그인':'계정 만들기')+'</button></form><div class="lk"><button data-m>'+(md==='in'?'계정 만들기':'로그인으로')+'</button><button data-r>비밀번호 재설정</button></div>');
    const q=s=>box.querySelector(s),er=q('.er'),fm=q('form');
    fm.onsubmit=async ev=>{ev.preventDefault();er.textContent='';const b=q('.pri');b.disabled=true;try{await A[md==='in'?'login':'join'](fm.e.value.trim(),fm.p.value)}catch(e){er.textContent=ERR[e.code]||'로그인하지 못했어요 ('+(e.code||e.message)+')'}b.disabled=false};
    q('[data-m]').onclick=()=>{md=md==='in'?'up':'in';form()};
    q('[data-r]').onclick=async()=>{const e=fm.e.value.trim();if(!e){er.textContent='메일 칸을 먼저 채워 주세요';return}try{await A.reset(e);er.textContent='재설정 메일을 보냈어요'}catch(x){er.textContent=ERR[x.code]||'보내지 못했어요'}};};
  const msg=(t,d,b,fn)=>{show('<h1>'+t+'</h1><p>'+d+'</p>'+(b?'<button class="pri" data-g>'+b+'</button>':'')+'<div class="lk"><button data-o>다른 계정으로</button></div>');if(b)box.querySelector('[data-g]').onclick=fn;box.querySelector('[data-o]').onclick=()=>A.out();};
  show('<h1>에이트 전자가격표</h1><p>연결하는 중…</p>');
  init((st,c)=>{if(st==='ok'){box.hidden=true;app.hidden=false;S.emit('all')}
    else if(st==='login')form();
    else if(st==='verify')msg('메일 확인이 필요해요',esc(S.user.email)+'로 보낸 확인 메일의 링크를 누른 뒤 아래 버튼을 누르세요.','확인했어요',A.reload);
    else if(st==='denied')msg('아직 등록되지 않은 계정이에요','관리자에게 '+esc(S.user.email)+' 등록을 요청하세요.','다시 확인',()=>location.reload());
    else if(st==='rules')msg('저장소를 열 권한이 없어요','등록이 취소됐거나 권한이 바뀌었을 수 있습니다. ('+esc(c)+')','다시 연결',()=>location.reload())
  }).catch(e=>{console.error(e);show('<h1>에이트 전자가격표</h1><p>서버에 연결하지 못했어요. 인터넷을 확인해 주세요.</p><button class="pri" data-g>다시 연결</button>');box.querySelector('[data-g]').onclick=()=>location.reload();})}
let tt;function toast(m){let e=document.getElementById('toast');if(!e){e=document.createElement('div');e.id='toast';e.setAttribute('role','status');document.body.append(e)}e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2600)}
window.EZ={QURL,tpls,valOf,defLay,qrOf,S,A,TPL,DEFCFG,esc,won,num,okCode,clean,tplOf,hashOf,draw,paint,fonts,parseInfo,pack,plan,planRaw,planLzo,lzo,hex,unhex,gate,toast,ean13};
})();
