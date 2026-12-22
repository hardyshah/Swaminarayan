/* Self-playing walkthrough for every page of the site (site/walk.js, loaded by site/sp.js).
   The walkthrough presses the buttons itself: a pointer glides to a button, a ring lights it, it is clicked, and a
   card says what has just appeared. The visitor only watches. Pause, Back, Next and Stop are on the card; Space pauses,
   ← → step, Esc stops; "🔊" reads each card aloud (off by default, localStorage vich-walk-voice).
   Steps for each page are in site/walk-steps.js (loaded when the walkthrough starts): pages listed there get their own
   steps; any other page gets a tour of its sections. Every page ends with a demonstration of the tool dock.
   Start: the film button in the tool dock (every page), a page's own button (Vicharan: next to Play the journey),
   the #walk link, or SPWalk.start(). Everything it changes is put back when it ends.
   It only presses the page's own buttons, so a missing button skips a step instead of breaking.
   Opt out per page: window.SP_NO_WALK=true. */
(function(){
"use strict";
if(window.SPWalk||window.SP_NO_WALK)return;
const ME=(document.currentScript&&document.currentScript.src)||"";
const ROOT=ME?new URL("../",ME).href:new URL("./",location.href).href;
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const RM=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone=()=>matchMedia("(max-width:760px)").matches;
const VKEY="vich-walk-voice";
const ABORT={abort:1};
/* this page's key in walk-steps.js: its path below the site root, "" for the home page */
function here(){const p=location.pathname.replace(/index\.html$/,"");const r=new URL(ROOT).pathname;return p.startsWith(r)?p.slice(r.length):p.replace(/^\//,"")}

/* ---------- styles ---------- */
const CSS=`
.vw-btn{gap:6px}
.vw-ptr{position:fixed;left:0;top:0;z-index:2147483004;width:30px;height:30px;pointer-events:none;opacity:0;transition:transform .7s cubic-bezier(.3,.7,.2,1),opacity .3s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}
.vw-ptr.on{opacity:1}.vw-ptr.press svg{transform:scale(.82)}.vw-ptr svg{transition:transform .12s;transform-origin:6px 4px}
.vw-rip{position:fixed;z-index:2147483003;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid #f0974a;pointer-events:none;animation:vw-rip .7s ease-out forwards}
@keyframes vw-rip{to{transform:scale(4.4);opacity:0}}
.vw-ring{position:fixed;z-index:2147483002;border-radius:12px;pointer-events:none;box-shadow:0 0 0 3px #f0974a,0 0 20px 4px rgba(240,151,74,.55);opacity:0;transition:opacity .3s}
.vw-ring.on{opacity:1;animation:vw-glow 1.6s ease-in-out infinite}
@keyframes vw-glow{50%{box-shadow:0 0 0 4px #f0974a,0 0 30px 9px rgba(240,151,74,.7)}}
.vw-card{position:fixed;z-index:2147483005;width:min(400px,calc(100vw - 20px));background:#fffdf8;color:#1d1a16;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:12px 14px 10px;font:14.5px/1.5 "Hind Vadodara","Noto Sans Gujarati",system-ui,-apple-system,"Segoe UI",sans-serif;transition:left .35s,top .35s,bottom .35s;text-align:left}
.vw-card .vw-k{font:600 11px/1.3 system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#b9560c;margin:0 70px 4px 0}
.vw-card h3{margin:0 0 4px;font:600 18px/1.25 "Baloo Bhai 2","Noto Serif Gujarati",Georgia,serif;color:#9a4507}
.vw-card h3 small{display:block;font:600 12.5px/1.3 system-ui,sans-serif;color:#6b645a;margin-top:1px}
.vw-card p{margin:0 0 8px}
.vw-card .vw-note{font-size:12.5px;color:#7a3a06;background:#fdecd6;border-radius:8px;padding:5px 8px;margin:-2px 0 8px}
.vw-bar{height:3px;border-radius:2px;background:#ecdfcc;overflow:hidden;margin:0 0 8px}.vw-bar i{display:block;height:100%;width:0;background:#b9560c;transition:width .25s linear}
.vw-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.vw-row .vw-n{font-size:12px;color:#7b746a;margin-right:auto}
.vw-card button{font:inherit;font-size:13.5px;cursor:pointer;border-radius:999px;padding:6px 12px;border:1px solid #d9d2c6;background:#fff;color:#1d1a16;font-weight:600;line-height:1.2;width:auto;height:auto;min-width:0}
.vw-card button.pri{background:#b9560c;border-color:#b9560c;color:#fff}
.vw-card button:focus-visible{outline:2px solid #0e5a61;outline-offset:2px}
.vw-card .vw-tl{position:absolute;top:8px;right:8px;display:flex;gap:2px}
.vw-card .vw-tl button{border:0;background:none;padding:4px 7px;font-size:17px;color:#7b746a}
.vw-card .vw-tl button[aria-pressed="true"]{color:#b9560c}
.vw-card.paused .vw-k::after{content:" · થોભાવ્યું · paused";color:#7b746a}
@media (max-width:760px){.vw-card{left:10px!important;right:10px;width:auto;bottom:calc(10px + env(safe-area-inset-bottom,0px))!important;top:auto!important}.vw-card h3{font-size:16.5px}.vw-card p{font-size:13.5px}.vw-card.vw-up{top:calc(10px + env(safe-area-inset-top,0px))!important;bottom:auto!important}}
@media (prefers-color-scheme:dark){.vw-card{background:#1d2427;color:#ece8df}.vw-card h3{color:#ffb06a}.vw-card h3 small{color:#a9a294}.vw-card button{background:#273035;border-color:#3a464b;color:#ece8df}.vw-card button.pri{background:#b9560c;color:#fff}.vw-bar{background:#33403f}.vw-card .vw-note{background:#3a2615;color:#ffcf9e}}
@media (prefers-reduced-motion:reduce){.vw-ptr,.vw-ring,.vw-card{transition:none}.vw-ring.on{animation:none}.vw-rip{animation-duration:.01s}}
html.vw-on .spt-pill{display:none}
`;
function css(){if(!$("#vw-css")){const st=document.createElement("style");st.id="vw-css";st.textContent=CSS;document.head.appendChild(st)}}

/* ---------- state ---------- */
let S=[],PAGE=null,on=false,i=0,gen=0,paused=false,looping=false,ptr=null,ring=null,card=null,ringEl=null,raf=0,saved=null,
    voice=(()=>{try{return localStorage.getItem(VKEY)==="1"}catch(e){return false}})();

/* waits that stop when the visitor presses Pause, and end when they press Next, Back or Stop */
function sleep(ms){ms=ms/(window.SP_WALK_SPEED||1);const g=gen;return new Promise((res,rej)=>{let left=ms,last=performance.now();
  const tick=()=>{if(g!==gen||!on)return rej(ABORT);const now=performance.now();if(!paused)left-=now-last;last=now;if(left<=0)return res();setTimeout(tick,Math.min(80,left))};tick()})}
async function until(fn,max){const t0=performance.now();while(performance.now()-t0<max){let ok=false;try{ok=!!fn()}catch(e){}if(ok)return true;await sleep(150)}return false}

const vis=s=>{const el=typeof s==="string"?$(s):s;if(!el)return false;const r=el.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(el).visibility!=="hidden"};
const cardBox=()=>card?card.getBoundingClientRect():{top:innerHeight,bottom:innerHeight,left:0,right:0,height:0};
const fixedish=el=>{for(let e=el;e&&e!==document.body;e=e.parentElement){const p=getComputedStyle(e).position;if(p==="fixed"||p==="sticky")return true}return false};
/* bring an element into view, clear of the card */
async function show(s){const el=typeof s==="string"?$(s):s;if(!el)return;ringEl=el;if(fixedish(el)){place();return}const r=el.getBoundingClientRect(),cb=cardBox();
  const room=phone()?innerHeight-cb.height-20:innerHeight;
  if(r.top<64||r.bottom>room-8){const big=r.height>room*.8;const y=scrollY+r.top-(big?64:Math.max(64,(room-r.height)/2));
    scrollTo({top:Math.max(0,y),behavior:RM()?"auto":"smooth"});await sleep(RM()?60:650)}
  place()}
async function top(){ringEl=null;if(scrollY>10){scrollTo({top:0,behavior:RM()?"auto":"smooth"});await sleep(RM()?60:600)}}
/* glide the pointer to an element and press it */
async function tapEl(el,o){o=o||{};if(!el)return;if(!o.quiet)await show(el);else if(!fixedish(el))el.scrollIntoView({block:"nearest"});
  const r=el.getBoundingClientRect();const x=r.left+Math.min(r.width/2,r.width-6),y=r.top+Math.min(r.height/2,r.height-4);
  if(!o.quiet){ptr.classList.add("on");ptr.style.transform=`translate(${x-5}px,${y-3}px)`;await sleep(RM()||o.fast?80:760);
    ptr.classList.add("press");const rp=document.createElement("div");rp.className="vw-rip";rp.style.left=x+"px";rp.style.top=y+"px";document.body.appendChild(rp);setTimeout(()=>rp.remove(),800);await sleep(140);ptr.classList.remove("press")}
  if(!o.noclick)el.click();if(!o.quiet)await sleep(250)}
async function tap(s,o){const el=typeof s==="string"?$(s):s;if(!el)return;await tapEl(el,o)}
async function hoverEl(el){const r=el.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;ptr.classList.add("on");ptr.style.transform=`translate(${x-5}px,${y-3}px)`;
  await sleep(RM()?80:800);el.dispatchEvent(new PointerEvent("pointerover",{bubbles:true,pointerType:"mouse",clientX:x,clientY:y}));}
async function slide(s,to){const el=$(s);if(!el)return;await show(el.parentElement||el);const r=el.getBoundingClientRect();const a=+el.value,mn=+el.min,mx=+el.max;
  const px=v=>r.left+8+(r.width-16)*(v-mn)/(mx-mn);ptr.classList.add("on");ptr.style.transform=`translate(${px(a)-5}px,${r.top+r.height/2-3}px)`;await sleep(RM()?60:700);
  const n=Math.max(1,Math.abs(to-a));for(let k=1;k<=n;k++){const v=Math.round(a+(to-a)*k/n);el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));
    ptr.style.transition="none";ptr.style.transform=`translate(${px(v)-5}px,${r.top+r.height/2-3}px)`;await sleep(RM()?0:Math.max(25,900/n))}
  ptr.style.transition="";await sleep(200)}
async function pick(s,v){const el=$(s);if(!el)return;await tapEl(el,{noclick:1});el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));await sleep(300)}
async function type(s,str,o){let el=$(s);if(!el)return;await tapEl(el,{noclick:1});try{el.focus({preventScroll:true})}catch(e){}el.value="";
  for(const ch of str){el=$(s);if(!el)return;el.value+=ch;el.dispatchEvent(new Event("input",{bubbles:true}));await sleep(RM()?0:130)}
  if(o&&o.enter){el=$(s);if(el){el.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",keyCode:13,bubbles:true}));el.dispatchEvent(new KeyboardEvent("keyup",{key:"Enter",code:"Enter",keyCode:13,bubbles:true}));const f=el.form;if(f&&f.requestSubmit)try{f.requestSubmit()}catch(e){}}}}
function key(k){document.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true}))}
function note(t){const n=card&&card.querySelector(".vw-note");if(n){n.textContent=t;n.hidden=false}}
const W={$,vis,phone,sleep,until,show,top,tap,tapEl,hoverEl,slide,pick,type,key,note,ROOT,restore:()=>restore(),
  ring(el){ringEl=typeof el==="string"?$(el):el},ptrOff(){if(ptr)ptr.classList.remove("on")}};

/* ---------- ring, card, voice ---------- */
function place(){if(!on)return;if(ringEl&&!ringEl.isConnected){const f=S[i]&&S[i].sel&&$(S[i].sel);ringEl=f&&vis(f)?f:null}const el=ringEl;
  if(el&&vis(el)){const r=el.getBoundingClientRect(),p=5;const x=Math.max(2,r.left-p),y=Math.max(2,r.top-p),w=Math.min(innerWidth-4,r.right+p)-x,h=Math.min(innerHeight-4,r.bottom+p)-y;
    if(h>8&&w>8&&y<innerHeight&&y+h>0){Object.assign(ring.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"});ring.classList.add("on")}else ring.classList.remove("on")}
  else ring.classList.remove("on");
  if(phone()&&card){const t=el&&vis(el)?el.getBoundingClientRect():null;const ch=card.offsetHeight;card.classList.toggle("vw-up",!!t&&t.bottom>innerHeight-ch-24&&t.top>innerHeight*.45)}
  if(!phone()&&card){/* the corner of the screen that covers least of what is lit */
    const cw=card.offsetWidth,ch=card.offsetHeight,W=innerWidth,H=innerHeight,m=14;const t=el&&vis(el)?el.getBoundingClientRect():null;
    const spots=[[m,H-ch-m],[W-cw-m,H-ch-m],[W-cw-m,74],[m,74]];let best=spots[0],bo=1e12;
    for(const [x,y] of spots){const o=t?Math.max(0,Math.min(x+cw,t.right)-Math.max(x,t.left))*Math.max(0,Math.min(y+ch,t.bottom)-Math.max(y,t.top)):0;if(o<bo-1){bo=o;best=[x,y]}}
    if(!t){best=[Math.max(m,(W-cw)/2),Math.max(74,(H-ch)/2)]}
    card.style.left=best[0]+"px";card.style.top=best[1]+"px"}}
/* a modal <dialog> sits in the top layer above everything: move the card, pointer and ring into it while it is open */
function host(){let h=document.body;try{for(const d of document.querySelectorAll("dialog[open]"))if(d.matches(":modal"))h=d}catch(e){}return h}
function frame(){if(card){const h=host();if(card.parentNode!==h)h.append(ring,ptr,card)}place();raf=requestAnimationFrame(frame)}
function speak(t){if(!voice||!("speechSynthesis" in window))return Promise.resolve();try{speechSynthesis.cancel()}catch(e){}
  return new Promise(res=>{const u=new SpeechSynthesisUtterance(t);const vs=speechSynthesis.getVoices();u.voice=vs.find(v=>/en-IN/i.test(v.lang))||vs.find(v=>/^en/i.test(v.lang))||null;u.lang=u.voice?u.voice.lang:"en-IN";u.rate=1;
    u.onend=u.onerror=()=>res();speechSynthesis.speak(u);setTimeout(res,30000)})}
function draw(s){const n=S.length;
  card.innerHTML=`<div class="vw-tl"><button type="button" data-b="voice" aria-pressed="${voice}" title="Read each step aloud" aria-label="Read aloud">${voice?"🔊":"🔈"}</button><button type="button" data-b="stop" title="Stop the walkthrough (Esc)" aria-label="Stop the walkthrough">×</button></div>
   <p class="vw-k">${esc(PAGE&&PAGE.name||"Walkthrough")} · walkthrough</p><div class="vw-bar" aria-hidden="true"><i style="width:${Math.round(i/Math.max(1,n-1)*100)}%"></i></div>
   <h3 id="vw-h"><span lang="gu">${esc(s.gu)}</span><small>${esc(s.en)}</small></h3><p>${esc(s.tx)}</p><p class="vw-note" hidden></p>
   <div class="vw-row"><span class="vw-n">${i+1} / ${n}</span>${s.end?`<button type="button" data-b="again">↺ Watch again</button><button type="button" class="pri" data-b="stop">Close · બંધ</button>`:
   `<button type="button" data-b="back" ${i?"":"disabled"} title="Back (←)">⏮ Back</button><button type="button" data-b="pause" title="Pause (Space)">${paused?"▶ Resume":"⏸ Pause"}</button><button type="button" class="pri" data-b="next" title="Next (→)">Next ⏭</button>`}</div>`;
  card.setAttribute("aria-labelledby","vw-h");card.classList.toggle("paused",paused)}
function onCard(e){const b=e.target.closest("[data-b]");if(!b)return;const k=b.dataset.b;
  if(k==="stop")stop();else if(k==="next")jump(i+1);else if(k==="back")jump(i-1);else if(k==="again")jump(1);
  else if(k==="pause")setPause(!paused);
  else if(k==="voice"){voice=!voice;try{localStorage.setItem(VKEY,voice?"1":"0")}catch(e){}if(!voice)try{speechSynthesis.cancel()}catch(e){}else speak(S[i].tx);draw(S[i])}}
function setPause(p){paused=p;if("speechSynthesis" in window)try{p?speechSynthesis.pause():speechSynthesis.resume()}catch(e){}if(card){const b=card.querySelector('[data-b="pause"]');if(b)b.textContent=p?"▶ Resume":"⏸ Pause";card.classList.toggle("paused",p)}}
function keys(e){if(!on||!e.isTrusted||e.target&&e.target.closest&&e.target.closest("input,textarea,select")&&!card.contains(e.target))return;
  if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();stop()}
  else if(e.key==="ArrowRight"){e.preventDefault();e.stopImmediatePropagation();jump(i+1)}
  else if(e.key==="ArrowLeft"){e.preventDefault();e.stopImmediatePropagation();jump(i-1)}
  else if(e.key===" "&&!(e.target&&e.target.closest&&e.target.closest("button,a"))){e.preventDefault();setPause(!paused)}}
/* if the visitor clicks the page themselves, the walkthrough pauses so it does not fight them */
function userClick(e){if(!on||!e.isTrusted||card.contains(e.target))return;if(!paused&&!S[i].end)setPause(true)}

/* ---------- running ---------- */
async function runStep(s){if(card)draw(s);ringEl=s.sel&&$(s.sel)&&vis(s.sel)?$(s.sel):null;
  const talk=speak(s.tx);
  if(s.act)await s.act(W);
  if(s.sel&&$(s.sel)&&vis(s.sel)&&!ringEl)ringEl=$(s.sel);
  if(s.end){ptr.classList.remove("on");return "end"}
  await sleep(s.hold||3500);
  if(voice){await Promise.race([talk,sleep(25000)])}
  if(s.after)await s.after(W)}
async function loop(){if(looping)return;looping=true;
  try{while(on&&i<S.length){const g=gen;let r;try{r=await runStep(S[i])}catch(e){if(e!==ABORT){console.warn("walkthrough step",i,e);if(g===gen)i++}continue}
    if(g!==gen)continue;if(r==="end")break;i++}}
  finally{looping=false}}
function cleanStep(s){try{if(s&&s.leave)s.leave(W)}catch(e){}try{if(PAGE&&PAGE.halt)PAGE.halt(W)}catch(e){}}
function jump(k){if(!on)return;k=Math.max(0,Math.min(S.length-1,k));const leaving=S[i];gen++;try{speechSynthesis.cancel()}catch(e){}
  cleanStep(leaving);i=k;setPause(false);loop()}

async function restore(){if(!saved)return;try{if(PAGE&&PAGE.halt)PAGE.halt(W)}catch(e){}
  try{if(PAGE&&PAGE.restore)await PAGE.restore(saved.page,W)}catch(e){console.warn(e)}
  try{if(window.SPWalkSteps&&SPWalkSteps.dockRestore)SPWalkSteps.dockRestore(saved.dock,W)}catch(e){console.warn(e)}}

function build(){css();
  ptr=document.createElement("div");ptr.className="vw-ptr";ptr.setAttribute("aria-hidden","true");
  ptr.innerHTML='<svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 2l14 11-6.2 1.1L16.6 21l-3 1.4-3.7-7L5 19z" fill="#fff" stroke="#1d1a16" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  ring=document.createElement("div");ring.className="vw-ring";ring.setAttribute("aria-hidden","true");
  card=document.createElement("div");card.className="vw-card sp-lang-keep";card.setAttribute("role","dialog");card.setAttribute("aria-live","polite");card.setAttribute("data-no-books","");
  document.body.append(ring,ptr,card);card.addEventListener("click",onCard);
  document.addEventListener("keydown",keys,true);document.addEventListener("pointerdown",userClick,true);addEventListener("resize",place);
  document.documentElement.classList.add("vw-on");raf=requestAnimationFrame(frame)}
function teardown(){cancelAnimationFrame(raf);[ring,ptr,card].forEach(n=>n&&n.remove());ring=ptr=card=null;
  document.removeEventListener("keydown",keys,true);document.removeEventListener("pointerdown",userClick,true);removeEventListener("resize",place);
  document.documentElement.classList.remove("vw-on")}

/* the steps file is loaded only when a walkthrough starts */
let stepsP=null;
function loadSteps(){if(window.SPWalkSteps)return Promise.resolve(window.SPWalkSteps);
  if(!stepsP)stepsP=window.SPWalkSteps?Promise.resolve(window.SPWalkSteps):new Promise((res,rej)=>{const s=document.createElement("script");s.src=ROOT+"site/walk-steps.js?v=1";s.onload=()=>window.SPWalkSteps?res(window.SPWalkSteps):rej(new Error("no steps"));s.onerror=()=>{stepsP=null;rej(new Error("steps file did not load"))};document.head.appendChild(s)});
  return stepsP}

async function start(at){if(on){jump(at||0);return}
  const t=document.querySelector(".spt-card .spt-x");if(t)t.click(); // the site tour gives way
  let L;try{L=await loadSteps()}catch(e){console.warn(e);return}
  PAGE=L.forPage(window.SP_WALK_PAGE!=null?window.SP_WALK_PAGE:here(),W);S=PAGE.steps;if(!S.length)return;
  on=true;paused=false;i=Math.max(0,Math.min(S.length-1,at||0));
  saved={page:PAGE.save?PAGE.save(W):null,dock:L.dockSave?L.dockSave(W):null};build();loop()}
function stop(){if(!on)return;gen++;try{speechSynthesis.cancel()}catch(e){}cleanStep(S[i]);on=false;
  restore().catch(()=>{});teardown();saved=null;
  try{if(location.hash==="#walk")history.replaceState(null,"",location.pathname+location.search)}catch(e){}}

/* ---------- start buttons ---------- */
const FILM='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10 9.2l5 2.8-5 2.8z" fill="currentColor"/><path d="M3 9h2M3 15h2M19 9h2M19 15h2"/></svg>';
const LBL="Walkthrough · જુઓ કેમ વાપરવું";
/* in the floating tool dock (site/rd3.js builds it; no data-act, so the dock's own code leaves this button alone) */
const DOCKSEL=()=>window.SP_WALK_DOCK||".rd-dock";
function addDock(n){const dock=document.querySelector(DOCKSEL());
  if(!dock){if(n<60)setTimeout(()=>addDock(n+1),200);else if(window.SP_WALK_FAB)addFab();return}
  if(dock.querySelector(".vw-dock"))return;
  const b=document.createElement("button");b.type="button";b.className="vw-dock";b.innerHTML=FILM;b.setAttribute("aria-label",LBL);b.dataset.tip=LBL;
  b.onclick=e=>{e.stopPropagation();document.documentElement.classList.remove("spg-more");start(0)};
  dock.insertBefore(b,dock.firstChild);
  if(!addDock.mo){addDock.mo=new MutationObserver(()=>{const d=document.querySelector(DOCKSEL());if(d&&!d.querySelector(".vw-dock"))addDock(0)});addDock.mo.observe(document.body,{childList:true})}}
/* pages with no dock at all (window.SP_WALK_FAB): a small round button of its own, bottom left */
function addFab(){if($(".vw-fab"))return;css();const b=document.createElement("button");b.type="button";b.className="vw-fab";b.innerHTML=FILM;b.setAttribute("aria-label",LBL);b.title=LBL;
  b.style.cssText="position:fixed;left:max(14px,env(safe-area-inset-left,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));z-index:2147482000;width:46px;height:46px;border-radius:50%;border:1px solid rgba(0,0,0,.12);background:#fffdf8;color:#9a4507;box-shadow:0 6px 18px rgba(0,0,0,.22);display:grid;place-items:center;cursor:pointer;padding:0";
  b.onclick=()=>start(0);document.body.appendChild(b)}
/* a page's own button: <button data-sp-walk> anywhere starts it; the Vicharan map gets one next to Play the journey */
function addInline(){const play=document.querySelector(".play #playBtn");if(play&&!$("#vwBtn")){css();
  const b=document.createElement("button");b.type="button";b.className="btn vw-btn";b.id="vwBtn";b.setAttribute("data-sp-walk","");
  b.title="Watch a walkthrough: it presses every button for you and shows what each one does";
  b.innerHTML=FILM.replace('width="22" height="22"','width="16" height="16"')+'<span>Walkthrough · <span lang="gu">જુઓ કેમ વાપરવું</span></span>';
  play.insertAdjacentElement("afterend",b)}}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-sp-walk]");if(b&&!(card&&card.contains(b))){e.preventDefault();start(0)}});

window.SPWalk={start,stop,W};window.VWalk=window.SPWalk;
function boot(){addInline();addDock(0);if(/^#walk$/.test(location.hash))setTimeout(()=>start(0),900)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
