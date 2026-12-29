/* 가격표 레이아웃 편집기 */
(function(){'use strict';
const F={name:'상품명',sub:'영문명 · 규격',en:'영문명',spec:'규격',price:'판매가',orig:'정가 (줄 그음)',off:'할인율 %',promo:'행사 문구',memo:'안내 문구',qr:'QR',bar:'바코드',code:'상품코드',store:'매장 이름',text:'직접 쓰는 글',rect:'색 띠 · 선'};
const COL=['검정','흰색','노랑','빨강'],HEX=['#18181a','#fafaf6','#f6c814','#c81c1c'],SZ={'400x300':'4.2인치','296x128':'2.9인치','250x128':'2.13인치'};
const EX={c:'8801234567893',b:'8801234567893',q:'JTitOB',n:'비타민C 1000 메가도스',e:'Vitamin C 1000',s:'60정',o:25000,p:19800,m:'',x:'하루 1정, 식후 섭취',t:'auto',g:''};
const esc=EZ.esc,cp=x=>JSON.parse(JSON.stringify(x));
let M,A,X,tpl='basic',size='400x300',D={},T=null,sel=-1,mine=false,undo=[],del=null; // D: 저장 전 레이아웃, T: 저장 전 양식 이름
const key=()=>tpl+'@'+size,wh=()=>size.split('x').map(Number),lays=()=>X.cfg().lay||{},names=()=>Object.assign({basic:'기본',sale:'할인',event:'행사',big:'큰 가격'},T||X.cfg().tpls);
const cur=()=>D[key()]||lays()[key()]||EZ.defLay(tpl,...wh());
const dirty=()=>Object.keys(D).length>0||!!T;
function edit(){if(!D[key()])D[key()]=cp(cur());return D[key()]}
function snap(){undo.push([key(),D[key()]?cp(D[key()]):null]);if(undo.length>60)undo.shift()}
function sample(){const p=mine&&X.product()?X.product():Object.assign({},EX,tpl==='event'?{m:'1+1 행사'}:tpl==='basic'||tpl==='big'?{o:''}:{});return Object.assign({},p,{t:tpl})}
function open(m,a,x){M=m;A=a;X=x;if(!names()[tpl])tpl='basic';if(sel>=cur().length)sel=-1;
  M.innerHTML=`<div class="bar"><select id="lt" aria-label="양식">${Object.entries(names()).map(([k,v])=>`<option value="${esc(k)}" ${k===tpl?'selected':''}>${esc(v)}</option>`).join('')}</select><select id="lz" aria-label="화면 크기">${Object.entries(SZ).map(([k,v])=>`<option value="${k}" ${k===size?'selected':''}>${v}</option>`).join('')}</select><button id="ln">새 양식</button>${/^c/.test(tpl)?'<button id="lx" class="red">양식 삭제</button>':''}<span class="sp"></span><label class="muted" style="display:flex;gap:5px;align-items:center"><input type="checkbox" id="lm" ${mine?'checked':''} ${X.product()?'':'disabled'}>고른 상품으로 보기</label><button id="lu">되돌리기</button><button id="lr">처음 모양으로</button><button class="pri" id="ls">저장</button></div>
  <div id="lq"></div><div class="lw"><div id="stage" tabindex="0" aria-label="레이아웃 편집 화면"><canvas></canvas></div></div><p id="lo" class="red" role="alert" style="margin:0 0 4px;font-weight:700" hidden>QR과 겹치는 칸이 있습니다. 겹치면 폰으로 읽히지 않을 수 있습니다.</p><p class="muted" style="margin:0">끌어서 옮기고, 오른쪽 아래 점으로 크기를 바꿉니다. 방향키로 1칸씩(Shift는 10칸) 움직이고 Delete로 지웁니다. 글자가 칸보다 길면 자동으로 작아집니다.</p>`;
  const q=s=>M.querySelector(s);
  q('#lt').onchange=e=>{tpl=e.target.value;sel=-1;del=null;open(M,A,X)};q('#lz').onchange=e=>{size=e.target.value;sel=-1;open(M,A,X)};q('#lm').onchange=e=>{mine=e.target.checked;paint()};
  q('#ln').onclick=()=>{q('#lq').innerHTML='<div class="bar"><input id="nn" placeholder="양식 이름 (예: 외국인 추천)" maxlength="20" style="width:240px" aria-label="양식 이름"><button class="pri" id="ny">지금 모양으로 만들기</button><button id="nc">취소</button></div>';q('#nn').focus();q('#nc').onclick=()=>q('#lq').innerHTML='';
    q('#ny').onclick=()=>{const n=q('#nn').value.trim();if(!n)return EZ.toast('양식 이름을 넣어 주세요');const id='c'+Date.now().toString(36),o=tpl;T=Object.assign({},T||X.cfg().tpls,{[id]:n});for(const z in SZ){const[w,h]=z.split('x').map(Number);D[id+'@'+z]=cp(D[o+'@'+z]||lays()[o+'@'+z]||EZ.defLay(o,w,h))}tpl=id;sel=-1;open(M,A,X)}};
  if(q('#lx'))q('#lx').onclick=async e=>{const n=X.inUse(tpl);if(n)return EZ.toast('이 양식을 쓰는 상품이 '+n+'개 있어요. 먼저 양식을 바꿔 주세요');if(del!==tpl){del=tpl;e.target.textContent='정말 삭제';return}
    const id=tpl,t=Object.assign({},X.cfg().tpls),l=Object.assign({},lays());delete t[id];for(const k in l)if(k.startsWith(id+'@'))delete l[k];for(const k in D)if(k.startsWith(id+'@'))delete D[k];if(T){delete T[id];if(JSON.stringify(T)===JSON.stringify(t))T=null}
    try{await X.save({tpls:t,lay:l});tpl='basic';sel=-1;EZ.toast('삭제했어요');open(M,A,X)}catch(e){EZ.toast('삭제하지 못했어요')}};
  q('#lu').onclick=()=>{const u=undo.pop();if(!u)return;const[t,z]=u[0].split('@');if(!names()[t])return;tpl=t;size=z;if(u[1])D[u[0]]=u[1];else delete D[u[0]];sel=-1;open(M,A,X)};
  q('#lr').onclick=()=>{snap();D[key()]=EZ.defLay(/^c/.test(tpl)?'basic':tpl,...wh());sel=-1;all()};
  q('#ls').onclick=async e=>{e.target.disabled=true;const n=[...new Set(Object.keys(D).map(k=>k.split('@')[0]))].reduce((a,t)=>a+X.used(t),0),d=D,t=T;try{D={};T=null;await X.save({lay:Object.assign({},lays(),d),tpls:Object.assign({},t||X.cfg().tpls)});undo=[];EZ.toast('저장했어요'+(n?' · 교체할 기기 '+n+'대':''));open(M,A,X)}catch(x){console.error(x);D=d;T=t;EZ.toast('저장하지 못했어요 ('+(x.code||x.message)+')');all()}};
  stage();all()}
function stage(){const st=M.querySelector('#stage'),[W,H]=wh(),box=st.parentNode,sc=Math.max(1,Math.min(2.4,(box.clientWidth-40)/W,(box.clientHeight-56)/H||2));st.style.width=W*sc+'px';st.style.height=H*sc+'px';st.style.flex='none';st._s=sc;
  let g=null;
  st.onpointerdown=e=>{const b=e.target.closest('.bx');if(!b){sel=-1;all();return}sel=+b.dataset.i;const el=cur()[sel];g={x:e.clientX,y:e.clientY,o:cp(el),rs:e.target.tagName==='I',mv:false};st.setPointerCapture(e.pointerId);st.focus({preventScroll:true});boxes();props();e.preventDefault()};
  st.onpointermove=e=>{if(!g||!X.can)return;let dx=(e.clientX-g.x)/sc,dy=(e.clientY-g.y)/sc;if(!g.mv){if(Math.abs(dx)+Math.abs(dy)<2)return;snap();g.mv=true}
    const el=edit()[sel],o=g.o,G=[];const ed=cur().filter((_,i)=>i!==sel),vx=[0,16,W/2,W-16,W],hy=[0,16,H/2,H-16,H];ed.forEach(a=>{vx.push(a.x,a.x+a.w);hy.push(a.y,a.y+a.h)});
    const near=(v,L)=>{let b=null;for(const l of L)if(Math.abs(l-v)<=3&&(b===null||Math.abs(l-v)<Math.abs(b-v)))b=l;return b};
    if(g.rs){let r=o.x+o.w+dx,b=o.y+o.h+dy;const a=near(r,vx),c=near(b,hy);if(a!==null&&!e.altKey){r=a;G.push(['v',a])}if(c!==null&&!e.altKey){b=c;G.push(['h',c])}el.w=Math.round(Math.max(el.f==='rect'?1:8,Math.min(W,r)-o.x));el.h=Math.round(Math.max(el.f==='rect'?1:8,Math.min(H,b)-o.y))}
    else{let x=o.x+dx,y=o.y+dy;if(!e.altKey){for(const k of [0,o.w/2,o.w]){const a=near(x+k,vx);if(a!==null){x=a-k;G.push(['v',a]);break}}for(const k of [0,o.h/2,o.h]){const a=near(y+k,hy);if(a!==null){y=a-k;G.push(['h',a]);break}}}el.x=Math.round(Math.max(0,Math.min(W-o.w,x)));el.y=Math.round(Math.max(0,Math.min(H-o.h,y)))}
    paint();boxes(G);nums()};
  st.onpointerup=st.onpointercancel=()=>{if(g){g=null;all()}};
  st.onkeydown=e=>{if(sel<0||!X.can)return;const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(k){e.preventDefault();snap();const el=edit()[sel],n=e.shiftKey?10:1;el.x=Math.max(0,Math.min(W-el.w,el.x+k[0]*n));el.y=Math.max(0,Math.min(H-el.h,el.y+k[1]*n));all()}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();kill(sel)}else if(e.key==='Escape'){sel=-1;all()}}}
function kill(i){snap();edit().splice(i,1);sel=-1;all()}
function paint(){const c=M.querySelector('#stage canvas');if(!c)return;EZ.paint(c,sample(),Object.assign({},X.cfg(),{lay:{[key()]:cur()}}),...wh())}
function boxes(G){const st=M.querySelector('#stage'),s=st._s;st.querySelectorAll('.bx,.gd').forEach(b=>b.remove());cur().forEach((e,i)=>{const b=document.createElement('div');b.className='bx'+(i===sel?' on':'');b.dataset.i=i;b.style.cssText=`left:${e.x*s}px;top:${e.y*s}px;width:${e.w*s}px;height:${Math.max(e.h*s,7)}px`;b.innerHTML='<b></b><i></i>';b.firstChild.textContent=F[e.f];st.append(b)});
  (G||[]).forEach(([d,v])=>{const l=document.createElement('div');l.className='gd';l.style.cssText=d==='v'?`left:${v*s}px;top:0;width:1px;height:100%`:`top:${v*s}px;left:0;height:1px;width:100%`;st.append(l)})}
function nums(){const e=cur()[sel];if(e)for(const k of 'xywh'){const i=A.querySelector('[data-n='+k+']');if(i)i.value=e[k]}}
function over(){const L=cur(),q=L.find(e=>e.f==='qr');return !!q&&L.some(e=>e!==q&&e.x<q.x+q.w&&e.x+e.w>q.x&&e.y<q.y+q.h&&e.y+e.h>q.y)}
function all(){paint();boxes();props();M.querySelector('#lo').hidden=!over();const b=M.querySelector('#ls');b.disabled=!X.can||!dirty();b.textContent=dirty()?'저장':'저장됨';M.querySelector('#lu').disabled=!undo.length;M.querySelector('#lr').disabled=M.querySelector('#ln').disabled=!X.can}
function props(){const L=cur(),e=L[sel],ro=X.can?'':'disabled';let h='';
  if(e){const tx=!['rect','qr','bar'].includes(e.f),opt=(o,v)=>o.map(([a,b])=>`<option value="${a}" ${a===v?'selected':''}>${b}</option>`).join('');
    h=`<h2>${F[e.f]}</h2>${e.f==='text'?`<label class="pl">글<input data-k="t" value="${esc(e.t)}" maxlength="80" ${ro}></label>`:''}<div class="g4">${[['x','가로 위치'],['y','세로 위치'],['w','너비'],['h','높이']].map(([k,l])=>`<label>${l}<input data-n="${k}" type="number" value="${e[k]}" ${ro}></label>`).join('')}</div>`;
    if(tx)h+=`<div class="g4"><label>글자 크기<input data-n="s" type="number" value="${e.s||20}" ${ro}></label><label>굵기<select data-k="wt" style="margin-top:2px;padding:6px 4px;font-weight:400" ${ro}>${opt([[800,'굵게'],[600,'보통']],e.wt||800)}</select></label><label>가로<select data-k="al" style="margin-top:2px;padding:6px 4px;font-weight:400" ${ro}>${opt([['left','왼쪽'],['center','가운데'],['right','오른쪽']],e.al||'left')}</select></label><label>세로<select data-k="v" style="margin-top:2px;padding:6px 4px;font-weight:400" ${ro}>${opt([['t','위'],['m','가운데'],['b','아래']],e.v||'t')}</select></label></div>`;
    if(tx||e.f==='rect')h+=`<div class="pl" style="margin-top:9px">색<div class="cl">${COL.map((n,i)=>`<button data-c="${i}" class="${(e.c||0)===i?'on':''}" style="background:${HEX[i]}" aria-label="${n}" title="${n}" ${ro}></button>`).join('')}</div></div>`;
    if(e.f==='qr'){const n=33;const u=Math.floor(Math.min(e.w,e.h)/29);h+=`<p class="muted">${u<2?'<b class="red">너무 작아서 폰으로 읽기 어렵습니다. 58 이상으로 키워 주세요.</b>':'주위에 여백을 남겨야 잘 읽힙니다. 권장 87 이상.'}</p>`}
    if(e.f==='bar')h+='<p class="muted">13자리 바코드가 있는 상품에만 나옵니다. 너비 95 이상이 필요합니다.</p>';
    if(['orig','off'].includes(e.f))h+='<p class="muted">정가가 판매가보다 높을 때만 나옵니다.</p>';
    h+='<div style="height:16px"></div>'}
  h+=`<h2>들어간 칸</h2><div>${L.map((x,i)=>`<div class="el${i===sel?' on':''}"><button data-i="${i}">${F[x.f]}${x.f==='text'?' · '+esc(x.t):x.f==='rect'?' · '+COL[x.c||0]:''}</button><button data-up="${i}" title="앞으로" aria-label="앞으로" ${ro}>↑</button><button data-dn="${i}" title="뒤로" aria-label="뒤로" ${ro}>↓</button><button data-rm="${i}" title="지우기" aria-label="지우기" ${ro}>✕</button></div>`).reverse().join('')}</div><div class="pl" style="margin-top:12px">칸 추가<select id="la" ${ro}><option value="">고르기…</option>${Object.entries(F).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>`;
  A.innerHTML=h;const[W,H]=wh();
  A.querySelectorAll('[data-n]').forEach(i=>i.onchange=()=>{const k=i.dataset.n,v=Math.round(+i.value);if(!isFinite(v))return nums();snap();const o=edit()[sel];o[k]=k==='s'?Math.max(9,Math.min(200,v)):k==='x'?Math.max(0,Math.min(W-1,v)):k==='y'?Math.max(0,Math.min(H-1,v)):Math.max(1,v);o.w=Math.min(o.w,W-o.x);o.h=Math.min(o.h,H-o.y);all()});
  A.querySelectorAll('[data-k]').forEach(i=>i.onchange=()=>{snap();const k=i.dataset.k;edit()[sel][k]=k==='wt'?+i.value:i.value;all()});
  A.onclick=ev=>{const b=ev.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;if(d.c!=null){snap();edit()[sel].c=+d.c;all()}else if(d.i!=null){sel=+d.i;all()}else if(d.rm!=null)kill(+d.rm);else if(d.up!=null||d.dn!=null){const i=+(d.up??d.dn),j=d.up!=null?i+1:i-1,n=cur().length;if(j<0||j>=n)return;snap();const l=edit();[l[i],l[j]]=[l[j],l[i]];sel=j;all()}};
  A.querySelector('#la').onchange=ev=>{const f=ev.target.value;if(!f)return;snap();const b=H>=260,o={f,x:b?16:10,y:Math.round(H/2-15),w:b?200:120,h:b?34:18,s:b?24:13,c:0};if(f==='qr')o.w=o.h=b?87:58;if(f==='bar'){o.w=b?190:95;o.h=b?30:16}if(f==='rect'){o.w=W;o.x=0;o.h=b?40:18;o.c=2}if(f==='text')o.t='글을 입력하세요';if(f==='price'){o.h=b?70:40;o.s=b?70:40}
    const l=edit();if(f==='rect'){l.unshift(o);sel=0}else{l.push(o);sel=l.length-1}all()}}
window.EZLayout={open,dirty};
window.addEventListener('beforeunload',e=>{if(dirty())e.preventDefault()});
})();
