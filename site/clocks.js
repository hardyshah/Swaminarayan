/* Two analog clocks side by side: Vedic time (60 ghadi from sunrise; ghadi, pal and vipal hands) and clock time (12 hours).
   SPClocks.mount(el, getDay, tz) — getDay() returns {rise,set,next} Dates for the current Hindu day; tz is an IANA zone or null. */
window.SPClocks=(function(){
"use strict";
const GD="૦૧૨૩૪૫૬૭૮૯",gu=n=>String(n).replace(/\d/g,d=>GD[d]),pad=n=>String(n).padStart(2,"0");
const C=100,pt=(deg,r)=>{const a=(deg-90)*Math.PI/180;return [C+r*Math.cos(a),C+r*Math.sin(a)]};
const f=n=>n.toFixed(2);
// choghadiya: 8 in daylight, 8 at night; order depends on the weekday (same tables as the home page)
const CH=[["ઉદ્વેગ","Udveg","b"],["ચલ","Chal","n"],["લાભ","Labh","g"],["અમૃત","Amrut","g"],["કાળ","Kaal","b"],["શુભ","Shubh","g"],["રોગ","Rog","b"]];
const CH_DAY=[0,3,6,2,5,1,4],CH_NIGHT=[5,1,4,0,3,6,2];
const R_CI=99,R_CO=113,R_CT=106,R_LAB=124; // choghadiya band inner/outer/text radius, outer label radius
function band(d0,d1,r0,r1){const [a,b]=pt(d0,r1),[c,d]=pt(d1,r1),[e,g]=pt(d1,r0),[h,k]=pt(d0,r0),l=d1-d0>180?1:0;
  return `M${f(a)} ${f(b)}A${r1} ${r1} 0 ${l} 1 ${f(c)} ${f(d)}L${f(e)} ${f(g)}A${r0} ${r0} 0 ${l} 0 ${f(h)} ${f(k)}Z`}
// a path along a circle for upright text: runs clockwise on the top half, anticlockwise on the bottom half
function textArc(d0,d1,r){const m=((d0+d1)/2)%360,[x0,y0]=pt(d0,r),[x1,y1]=pt(d1,r),l=d1-d0>180?1:0;
  return (m>100&&m<260)?`M${f(x1)} ${f(y1)}A${r} ${r} 0 ${l} 0 ${f(x0)} ${f(y0)}`:`M${f(x0)} ${f(y0)}A${r} ${r} 0 ${l} 1 ${f(x1)} ${f(y1)}`}
const hm=sec=>{const m=Math.round(sec/60);return `${Math.floor(m/60)} h ${pad(m%60)} m`};
const gp=sec=>{const p=Math.round(sec/24);return `${gu(Math.floor(p/60))} ઘડી ${gu(pad(p%60))} પળ`};
function arc(d0,d1,r){const [x0,y0]=pt(d0,r),[x1,y1]=pt(d1,r);return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${d1-d0>180?1:0} 1 ${f(x1)} ${f(y1)}`}
function hand(cls,len,w,tail,cap){return `<g class="h ${cls}"><line x1="${C}" y1="${C+tail}" x2="${C}" y2="${C-len}" stroke-width="${w}" stroke-linecap="round"/>${cap||""}</g>`}
const CSS=`.spc{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:28px;align-items:start}
.spc figure{margin:0;text-align:center;position:relative}
.spc svg{width:100%;max-width:400px;height:auto;display:block;margin:0 auto;overflow:visible}
.spc svg.vc{max-width:520px}
.spc figcaption{margin-top:10px;font-size:15px;color:var(--ink-2);line-height:1.45}
.spc figcaption b{display:block;font-family:var(--f-read);font-size:23px;color:var(--ink)}
.spc .rd{font-family:var(--f-read);font-weight:700;font-size:34px;line-height:1.15;font-variant-numeric:tabular-nums;color:var(--ink);margin-top:2px;letter-spacing:.02em}
.spc .lg{display:flex;justify-content:center;gap:6px 14px;flex-wrap:wrap;font-size:14.5px;color:var(--ink-2);margin-top:6px}
.spc .lg i{display:inline-block;width:18px;height:4px;border-radius:2px;vertical-align:middle;margin-right:5px}
.spc .h line{stroke:var(--ink)} .spc .h.v line,.spc .h.s line{stroke:var(--saffron)} .spc .h.p line,.spc .h.mm line{stroke:var(--spc-blue)} .spc{--spc-blue:color-mix(in srgb,#1971c2 72%,var(--ink))}
.spc .face{fill:var(--surface);stroke:var(--line)} .spc .tk{stroke:var(--ink-3)} .spc .tk.b{stroke:var(--ink-2)}
.spc .num{fill:var(--ink-2);font-family:var(--f-ui);font-size:13.5px;font-weight:500;text-anchor:middle;dominant-baseline:central}
.spc .num.b{fill:var(--ink);font-weight:700;font-size:17px}
.spc .num.c{font-size:11px;font-weight:500}
.spc .day{stroke:var(--saffron)} .spc .night{stroke:var(--peacock)}
.spc .cg{transition:opacity .4s} .spc .cg path.s{stroke:var(--surface);stroke-width:.8}
.spc .cg.g path.s{fill:#2f9e44} .spc .cg.b path.s{fill:#e03131} .spc .cg.n path.s{fill:#1c7ed6}
.spc .cg text{fill:#fff;font-family:var(--f-ui);font-size:8px;font-weight:700;text-anchor:middle;dominant-baseline:central;pointer-events:none}
.spc .cg{opacity:.28} .spc .cg.near{opacity:.9} .spc .cg.now{opacity:1} .spc .cg.now path.s{stroke:var(--ink);stroke-width:1.6}
.spc .alab{font-family:var(--f-ui);font-size:8.6px;font-weight:500;fill:var(--ink-2);text-anchor:middle;dominant-baseline:central}
.spc .alab.d{fill:color-mix(in srgb,var(--saffron) 80%,var(--ink))} .spc .alab.n{fill:color-mix(in srgb,var(--peacock) 80%,var(--ink))}
.spc .sunl{font-family:var(--f-ui);font-size:9.6px;fill:var(--ink);font-weight:700;dominant-baseline:central}
.spc .sunl tspan.t{font-weight:500;fill:var(--ink-2)}
.spc .now{margin-top:8px;font-size:15.5px;color:var(--ink)}
.spc .chog{font-weight:700} .spc .g{color:#2b8a3e} .spc .b{color:#c92a2a} .spc .n{color:#1971c2}
/* "How to read it?": only the heading shows; the bullets open on hover, tap, Enter, or while they are read aloud */
.spc-how{position:relative;margin:14px auto 0;display:block}
.spc-how h3{margin:0;font:inherit}
.spc-ht{display:inline-flex;align-items:center;gap:8px;cursor:pointer;padding:8px 16px 8px 12px;border-radius:999px;border:1px solid color-mix(in srgb,var(--saffron) 55%,var(--line));
  background:color-mix(in srgb,var(--saffron) 12%,var(--surface));color:var(--ink);font-family:var(--f-read);font-weight:700;font-size:17px;line-height:1.2;
  transition:background .25s,box-shadow .25s,transform .25s}
.spc-ht svg{width:20px;height:20px;flex:none;color:var(--saffron);transition:transform .45s cubic-bezier(.34,1.56,.64,1)}
.spc-ht:hover,.spc-how.open .spc-ht{background:color-mix(in srgb,var(--saffron) 24%,var(--surface));box-shadow:0 0 0 4px color-mix(in srgb,var(--saffron) 22%,transparent),0 6px 22px color-mix(in srgb,var(--saffron) 25%,transparent)}
.spc-how.open .spc-ht svg{transform:rotate(360deg) scale(1.12)}
.spc-ht:focus-visible{outline:3px solid var(--saffron);outline-offset:3px}
.spc-pop{display:grid;grid-template-rows:0fr;width:min(620px,100%);margin:0 auto;padding-top:0;pointer-events:none;text-align:left;transition:grid-template-rows .55s cubic-bezier(.2,.9,.25,1),padding .55s}
.spc-how.open .spc-pop{grid-template-rows:1fr;padding-top:12px;pointer-events:auto}
.spc-how.closing .spc-pop{transition-duration:.45s;transition-delay:.08s}
.spc-card{position:relative;min-height:0;overflow:hidden;border-radius:20px;border:1px solid color-mix(in srgb,var(--saffron) 45%,var(--line));
  background:color-mix(in srgb,var(--surface) 94%,var(--saffron));color:var(--ink);box-shadow:0 14px 40px rgba(0,0,0,.22),0 0 0 1px color-mix(in srgb,var(--saffron) 18%,transparent);
  opacity:0;clip-path:inset(0 0 100% 0 round 20px)}
.spc-in{padding:20px 24px 22px}
.spc-card .tt{font-family:var(--f-read);font-weight:700;font-size:21px;margin:0 0 10px;color:var(--ink);display:flex;align-items:center;gap:10px}
.spc-card .tt::after{content:"";flex:1;height:2px;border-radius:2px;background:linear-gradient(90deg,var(--saffron),transparent)}
.spc-list{display:flex;flex-direction:column;gap:9px}
.spc-list p{margin:0;position:relative;padding-left:30px;font-family:var(--f-read);font-size:18.5px;line-height:1.5;color:var(--ink)}
.spc-list p::before{content:"";position:absolute;left:6px;top:.55em;width:11px;height:11px;border-radius:50%;background:var(--dot,var(--saffron));box-shadow:0 0 0 4px color-mix(in srgb,var(--dot,var(--saffron)) 25%,transparent)}
.spc-list p b{color:var(--ink);font-weight:700}
.spc-list p.rd-saying,.spc-list p.pj-on{background:color-mix(in srgb,var(--saffron) 16%,transparent);border-radius:10px}
.spc-card::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 35%,color-mix(in srgb,#fff 28%,transparent) 50%,transparent 65%);transform:translateX(-120%)}
.spc-how.open .spc-card{animation:spcIn .62s cubic-bezier(.2,.9,.25,1) forwards}
.spc-how.open .spc-card::after{animation:spcShine 1.1s .25s ease-out}
.spc-how.open .spc-list p{animation:spcLi .5s cubic-bezier(.34,1.4,.64,1) both;animation-delay:calc(.16s + var(--i,0) * .07s)}
.spc-how.closing .spc-card{animation:spcOut .42s cubic-bezier(.55,0,.75,.2) forwards}
.spc-how.closing .spc-list p{animation:spcLiOut .3s ease-in both;animation-delay:calc((6 - var(--i,0)) * .025s)}
@keyframes spcIn{0%{opacity:0;clip-path:circle(0% at 50% 0%);transform:translateY(-16px) scale(.86);filter:blur(10px)}
  55%{opacity:1;filter:blur(0)}100%{opacity:1;clip-path:circle(150% at 50% 0%);transform:none;filter:none}}
@keyframes spcOut{0%{opacity:1;clip-path:inset(0 0 0 0 round 20px);transform:none;filter:none}
  100%{opacity:0;clip-path:inset(0 0 100% 0 round 20px);transform:translateY(-14px) scale(.94) perspective(600px) rotateX(18deg);filter:blur(6px)}}
@keyframes spcLi{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}
@keyframes spcLiOut{from{opacity:1}to{opacity:0;transform:translateY(-6px)}}
@keyframes spcShine{to{transform:translateX(120%)}}
@media (prefers-reduced-motion:reduce){.spc-how.open .spc-card{animation:spcFade .2s forwards}.spc-how.closing .spc-card{animation:spcFade .2s reverse forwards}
  .spc-how.open .spc-list p,.spc-how.closing .spc-list p,.spc-how.open .spc-card::after{animation:none}}
html[data-rd-motion="paused"] .spc-how.open .spc-card{animation:spcFade .2s forwards} html[data-rd-motion="paused"] .spc-how.closing .spc-card{animation:spcFade .2s reverse forwards}
html[data-rd-motion="paused"] .spc-how .spc-list p,html[data-rd-motion="paused"] .spc-how .spc-card::after{animation:none!important}
@keyframes spcFade{from{opacity:0;clip-path:none}to{opacity:1;clip-path:none}}
@media (max-width:640px){.spc{grid-template-columns:minmax(0,1fr);gap:34px}.spc-list p{font-size:17px}}
@media (max-width:420px){.spc .rd{font-size:27px}.spc figcaption b{font-size:19px}.spc-in{padding:16px 16px 18px}}`;
function vedicFace(){let s=`<circle class="face" cx="${C}" cy="${C}" r="96"/><path class="day" id="vc-day" fill="none" stroke-width="5" stroke-linecap="round"/><path class="night" id="vc-night" fill="none" stroke-width="5" stroke-linecap="round" opacity=".7"/>`;
  for(let i=0;i<60;i++){const big=i%5===0,[x0,y0]=pt(i*6,84),[x1,y1]=pt(i*6,big?75:80);s+=`<line class="tk${big?" b":""}" x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke-width="${big?1.8:.8}"/>`}
  for(let i=0;i<60;i+=5){const [x,y]=pt(i*6,65);s+=`<text class="num${i%15===0?" b":""}" x="${f(x)}" y="${f(y)}">${gu(i)}</text>`}
  // choghadiya band outside the face, arc-length labels, then sunrise and sunset markers on top
  s+=`<g id="vc-ch"></g><g id="vc-lab"></g><g id="vc-rise"></g><g id="vc-set"></g>`;
  s+=`<text class="num c" x="${C}" y="${C+30}">ઘડી · ghadi</text>`;
  s+=hand("g",46,6,8)+hand("p",68,3.6,12)+hand("v",80,1.8,16,`<circle cx="${C}" cy="${C-80}" r="3" fill="var(--saffron)"/>`);
  s+=`<circle cx="${C}" cy="${C}" r="7" fill="var(--saffron)"/><circle cx="${C}" cy="${C}" r="3" fill="var(--surface)"/>`;return s}
function clockFace(){let s=`<circle class="face" cx="${C}" cy="${C}" r="96"/><path class="day" id="sc-day" fill="none" stroke-width="5" stroke-linecap="round" opacity=".5"/>`;
  for(let i=0;i<60;i++){const big=i%5===0,[x0,y0]=pt(i*6,84),[x1,y1]=pt(i*6,big?75:80);s+=`<line class="tk${big?" b":""}" x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke-width="${big?1.8:.8}"/>`}
  for(let i=1;i<=12;i++){const [x,y]=pt(i*30,65);s+=`<text class="num${i%3===0?" b":""}" x="${f(x)}" y="${f(y)}">${i}</text>`}
  s+=`<text class="num c" id="sc-ap" x="${C}" y="${C+30}"></text>`;
  s+=hand("hh",46,6,8)+hand("mm",68,3.6,12)+hand("s",80,1.8,16,`<circle cx="${C}" cy="${C-80}" r="3" fill="var(--saffron)"/>`);
  s+=`<circle cx="${C}" cy="${C}" r="7" fill="var(--ink)"/><circle cx="${C}" cy="${C}" r="3" fill="var(--surface)"/>`;return s}
// a sun dot on the rim with a tick through the choghadiya band and the clock time beside it
const sunMark=(deg,txt,time)=>{const [x,y]=pt(deg,96),[x0,y0]=pt(deg,R_CI-1),[x1,y1]=pt(deg,R_CO+4),[tx,ty]=pt(deg,R_CO+8);
  const a=((deg%360)+360)%360,anc=a<12||a>348?"middle":a<180?"start":"end",dy=a<12||a>348?-5:(a>168&&a<192?5:0);
  return `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke="var(--saffron)" stroke-width="1.6"/><circle cx="${f(x)}" cy="${f(y)}" r="4.5" fill="var(--saffron)" stroke="var(--surface)" stroke-width="1.5"/><text class="sunl" x="${f(tx)}" y="${f(ty+dy)}" text-anchor="${anc}">${txt} <tspan class="t">${time}</tspan></text>`};
const clockStr=p=>`${(p.h%12)||12}:${pad(p.m)} ${p.h<12?"am":"pm"}`;
function partsIn(d,tz){const o={hour:"numeric",minute:"numeric",second:"numeric",hourCycle:"h23"};if(tz)o.timeZone=tz;
  const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",o).formatToParts(d).map(x=>[x.type,x.value]));return {h:+p.hour,m:+p.minute,s:+p.second}}
/* ---------- "How to read it?" reveal ---------- */
const INFO=`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".6" fill="currentColor"/></svg>`;
let howN=0;
const howBox=k=>{const id="spc-how-"+k+(++howN);return `<div class="spc-how" data-how="${k}"><h3><span class="spc-ht" role="button" tabindex="0" aria-expanded="false" aria-controls="${id}">${INFO}How to read it?</span></h3>
  <div class="spc-pop" id="${id}"><div class="spc-card"><div class="spc-in"><div class="tt" aria-hidden="true">How to read it</div><div class="spc-list" role="list"></div></div></div></div></div>`};
function fillHow(h,items){h.list.innerHTML=items.map((x,i)=>`<p role="listitem" style="--i:${i};--dot:${x.dot}">${x.html}</p>`).join("");h.text=norm(h.list.innerText||h.list.textContent)}
// Gujarati read with a Hindi voice arrives in Devanagari letters: fold both scripts (and case, spacing, punctuation) before comparing
const norm=t=>String(t||"").replace(/[\u0900-\u097f]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x180)).toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
// soft sounds made on the spot: a rising chime with an airy whoosh to open, a falling one to close
let AC=null;
function chime(up){let on="1",vol=.6;try{on=localStorage.getItem("sp-snd-bell")||"1";vol=+(localStorage.getItem("sp-snd-vol")||.6)}catch(e){}
  if(on==="0"||!vol)return;const K=window.AudioContext||window.webkitAudioContext;if(!K)return;
  try{AC=AC||new K();if(AC.state==="suspended")AC.resume().catch(()=>{});const a=AC,t=a.currentTime+.02,out=a.createGain();out.gain.value=Math.min(1,vol)*.55;out.connect(a.destination);
    (up?[659.25,830.61,987.77,1318.5]:[1318.5,987.77,783.99,587.33]).forEach((fr,i)=>{const t0=t+i*(up?.07:.06),o=a.createOscillator(),o2=a.createOscillator(),g=a.createGain();
      o.type="sine";o.frequency.value=fr;o2.type="triangle";o2.frequency.value=fr*2.01;const g2=a.createGain();g2.gain.value=.25;
      g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.09,t0+.012);g.gain.exponentialRampToValueAtTime(.0008,t0+(up?.9:.55));
      o.connect(g);o2.connect(g2);g2.connect(g);g.connect(out);o.start(t0);o2.start(t0);o.stop(t0+1);o2.stop(t0+1)});
    const n=a.createBufferSource(),len=Math.floor(a.sampleRate*.5),buf=a.createBuffer(1,len,a.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=Math.random()*2-1;n.buffer=buf;const bp=a.createBiquadFilter(),ng=a.createGain();bp.type="bandpass";bp.Q.value=1.4;
    bp.frequency.setValueAtTime(up?500:2600,t);bp.frequency.exponentialRampToValueAtTime(up?2800:420,t+.45);
    ng.gain.setValueAtTime(0,t);ng.gain.linearRampToValueAtTime(.05,t+.12);ng.gain.linearRampToValueAtTime(0,t+.48);
    n.connect(bp);bp.connect(ng);ng.connect(out);n.start(t);n.stop(t+.5)}catch(e){}}
const HOWS=[];
function setupHow(box){const h={box,btn:box.querySelector(".spc-ht"),list:box.querySelector(".spc-list"),text:"",open:false,hover:false,pin:false,said:false,lit:false,tm:0};
  HOWS.push(h);
  const isMouse=e=>e.pointerType==="mouse"||e.pointerType==="pen";
  box.addEventListener("pointerenter",e=>{if(isMouse(e)){h.hover=true;sync(h)}});
  box.addEventListener("pointerleave",e=>{if(isMouse(e)){h.hover=false;sync(h)}});
  let lastType="";h.btn.addEventListener("pointerdown",e=>{lastType=e.pointerType});
  h.btn.addEventListener("click",()=>{if(lastType==="mouse"&&h.hover&&!h.pin){lastType="";return}lastType="";h.pin=!h.pin;sync(h)});
  h.btn.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();h.pin=!h.pin;sync(h)}else if(e.key==="Escape"){h.pin=false;h.hover=false;sync(h)}});
  document.addEventListener("pointerdown",e=>{if(h.pin&&!box.contains(e.target)){h.pin=false;sync(h)}});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&h.open&&!h.said){h.pin=false;h.hover=false;sync(h)}});
  // the site reader (Listen) marks what it is reading with .rd-saying, PORTO's hands-free mode with .pj-on
  new MutationObserver(()=>{h.lit=!!box.querySelector(".rd-saying,.pj-on");sync(h)}).observe(box,{subtree:true,attributes:true,attributeFilter:["class"]});
  box.querySelector(".spc-card").addEventListener("animationend",e=>{if(e.animationName==="spcOut"||(e.animationName==="spcFade"&&!h.open))box.classList.remove("closing")});
  return h}
function sync(h){const want=h.hover||h.pin||h.said||h.lit;clearTimeout(h.tm);
  if(want)show(h,true);else h.tm=setTimeout(()=>show(h,false),h.open?140:0)}
function show(h,on){if(h.open===on)return;h.open=on;h.btn.setAttribute("aria-expanded",on);
  h.box.classList.remove("open","closing");void h.box.offsetWidth;h.box.classList.add(on?"open":"closing");chime(on);
  if(!on&&matchMedia("(prefers-reduced-motion: reduce)").matches)setTimeout(()=>h.box.classList.remove("closing"),260)}
// PORTO and the Listen button both speak through speechSynthesis: open a box while its words are being spoken, close it when they end
(function hookSpeech(){const ss=window.speechSynthesis;if(!ss||ss.__spcHook)return;ss.__spcHook=true;let tok=0;
  const P=Object.getPrototypeOf(ss),spk=u=>P.speak.call(ss,u),cancel=()=>P.cancel.call(ss);
  ss.speak=function(u){const my=++tok,t=norm(u&&u.text);
    HOWS.forEach(h=>{const hit=t.length>5&&h.text&&h.text.includes(t.slice(0,80));if(hit!==h.said){h.said=hit;sync(h)}});
    const end=()=>setTimeout(()=>{if(tok!==my)return;HOWS.forEach(h=>{if(h.said){h.said=false;sync(h)}})},900);
    try{u.addEventListener("end",end);u.addEventListener("error",end)}catch(e){}
    return spk(u)};
  ss.cancel=function(){const my=++tok;setTimeout(()=>{if(tok!==my)return;HOWS.forEach(h=>{if(h.said){h.said=false;sync(h)}})},350);return cancel()}})();
function mount(el,getDay,getTz){
  if(!document.getElementById("spc-css")){const st=document.createElement("style");st.id="spc-css";st.textContent=CSS;document.head.appendChild(st)}
  el.classList.add("spc");
  el.innerHTML=`<figure><svg class="vc" viewBox="-46 -40 292 280" role="img" aria-label="Vedic clock with sunrise, sunset and choghadiya">${vedicFace()}</svg>
    <figcaption><b>વૈદિક ઘડિયાળ · Vedic clock</b><div class="rd" data-v></div><div class="lg"><span><i style="background:var(--ink)"></i>ghadi</span><span><i style="background:var(--spc-blue)"></i>pal</span><span><i style="background:var(--saffron)"></i>vipal</span></div>
    <div class="lg"><span><i style="background:var(--saffron)"></i>day</span><span><i style="background:var(--peacock)"></i>night</span><span><i style="background:#2f9e44"></i>good</span><span><i style="background:#1c7ed6"></i>chal</span><span><i style="background:#e03131"></i>avoid</span></div>
    <div class="now" data-now></div></figcaption>${howBox("v")}</figure>
   <figure><svg viewBox="-12 -12 224 224" role="img" aria-label="Clock time">${clockFace()}</svg>
    <figcaption><b>ઘડિયાળ · Clock time</b><div class="rd" data-s></div><div class="lg"><span><i style="background:var(--ink)"></i>hour</span><span><i style="background:var(--spc-blue)"></i>minute</span><span><i style="background:var(--saffron)"></i>second</span></div><div class="now" data-z></div></figcaption>${howBox("c")}</figure>`;
  const hows=[...el.querySelectorAll(".spc-how")].map(setupHow);
  const [V,S]=el.querySelectorAll(":scope>figure>svg"),q=(r,s)=>r.querySelector(s);
  const rot=(g,deg)=>g.setAttribute("transform",`rotate(${f(deg)} ${C} ${C})`);
  let key="",segs=[],cur=-1;
  // the Vedic hands are a different color from the clock's: ghadi ink, pal peacock, vipal saffron
  
  function frame(){
    const now=new Date(),H=getDay(now),tz=getTz();
    const el_s=(now-H.rise)/1000,total=(H.next-H.rise)/1000,dayDeg=(H.set-H.rise)/1000/1440*6;
    if(key!==+H.rise+String(tz)){key=+H.rise+String(tz);
      q(V,"#vc-day").setAttribute("d",arc(0,dayDeg,92));q(V,"#vc-night").setAttribute("d",arc(dayDeg,Math.min(359.5,total/1440*6),92));
      const r=partsIn(H.rise,tz),st=partsIn(H.set,tz),toD=p=>((p.h%12)*30+p.m*.5);
      const nr=partsIn(H.next,tz),dayS=(H.set-H.rise)/1000,nightS=(H.next-H.set)/1000,endDeg=Math.min(359.5,total/1440*6);
      q(V,"#vc-rise").innerHTML=sunMark(0,"ઉદય",clockStr(r));q(V,"#vc-set").innerHTML=sunMark(dayDeg,"અસ્ત",clockStr(st));
      // labels for the two arcs: length in clock hours and in ghadi
      const lab=(d0,d1,cls,id,txt)=>`<path id="${id}" d="${textArc(d0,d1,R_LAB)}" fill="none"/><text class="alab ${cls}"><textPath href="#${id}" startOffset="50%">${txt}</textPath></text>`;
      q(V,"#vc-lab").innerHTML=lab(12,dayDeg-12,"d","vc-ld",`દિવસ · day ${hm(dayS)} = ${gp(dayS)}`)+lab(dayDeg+12,endDeg-12,"n","vc-ln",`રાત્રિ · night ${hm(nightS)} = ${gp(nightS)}`);
      // the 16 choghadiya
      const wd=(H.day||H.rise).getDay();segs=[];let ch="";
      for(let i=0;i<16;i++){const night=i>=8,k=i%8,c=CH[night?(CH_NIGHT[wd]+k*5)%7:(CH_DAY[wd]+k)%7];
        const t0=night?+H.set+k*nightS*125:+H.rise+k*dayS*125,t1=night?+H.set+(k+1)*nightS*125:+H.rise+(k+1)*dayS*125;
        const d0=night?dayDeg+(endDeg-dayDeg)*k/8:dayDeg*k/8,d1=night?dayDeg+(endDeg-dayDeg)*(k+1)/8:dayDeg*(k+1)/8;
        segs.push({t0,t1,c,night,k});
        ch+=`<g class="cg ${c[2]}" data-i="${i}"><title>${c[0]} ${c[1]} · ${night?"night":"day"} ${k+1} of 8 · ${clockStr(partsIn(new Date(t0),tz))}–${clockStr(partsIn(new Date(t1),tz))}</title><path class="s" d="${band(d0+.15,d1-.15,R_CI,R_CO)}"/><path id="vc-c${i}" d="${textArc(d0,d1,R_CT)}" fill="none"/><text><textPath href="#vc-c${i}" startOffset="50%">${c[0]}</textPath></text></g>`}
      q(V,"#vc-ch").innerHTML=ch;cur=-1;
      const li=(dot,html)=>({dot,html});
      fillHow(hows[0],[li("var(--saffron)",`Ghadi <b>૦</b> is sunrise: <b>${clockStr(r)}</b> today.`),
        li("var(--saffron)",`Sunset is at <b>${clockStr(st)}</b>, ${hm(dayS)} later. That is <b>${gp(dayS)}</b> round the dial, where the અસ્ત dot sits.`),
        li("var(--ink)",`<b>1 ghadi = 24 minutes</b>, 1 pal = 24 seconds, 1 vipal = 0.4 seconds. One full turn = ૬૦ ઘડી = one day.`),
        li("var(--ink)",`Short white hand = ghadi, blue hand = pal, thin saffron hand = vipal.`),
        li("var(--peacock)",`The night runs to the next sunrise at <b>${clockStr(nr)}</b>, which is ${gp(nightS)}.`),
        li("#2f9e44",`The outer ring is the <b>8 day and 8 night choghadiya</b>. A day one lasts ${hm(dayS/8)} and a night one ${hm(nightS/8)}.`),
        li("#e03131",`Green is good, blue is chal, red is best avoided. The one glowing now is the current choghadiya.`)]);
      fillHow(hows[1],[li("var(--ink)",`Short white hand = hour, long blue hand = minute, thin saffron hand = second.`),
        li("var(--saffron)",`<b>12</b> at the top is noon and midnight. The centre says AM · સવાર before noon and PM · બપોર/સાંજ after it.`),
        li("var(--saffron)",`The <b>saffron arc</b> is daylight, from sunrise at ${clockStr(r)} to sunset at ${clockStr(st)}.`),
        li("var(--peacock)",tz==="Asia/Kolkata"?`The time shown is <b>Indian Standard Time</b> (IST), the time used at Kalupur and Vadtal.`:`The time shown is <b>your local time</b>.`)]);
      let a0=toD(r),a1=toD(st);if(a1<a0)a1+=360;q(S,"#sc-day").setAttribute("d",arc(a0,a1,92));}
    // brighten the current choghadiya and its neighbours
    let ci=segs.findIndex(x=>now>=x.t0&&now<x.t1);
    if(ci!==cur){cur=ci;q(V,"#vc-ch").querySelectorAll(".cg").forEach((g,i)=>{g.classList.toggle("now",i===ci);g.classList.toggle("near",ci>=0&&Math.abs(i-ci)===1)});
      const nw=q(el,"[data-now]");if(nw&&ci>=0){const x=segs[ci],nx=segs[ci+1];
        nw.innerHTML=`Now: <span class="chog ${x.c[2]}">${x.c[0]} ${x.c[1]}</span> until ${clockStr(partsIn(new Date(x.t1),tz))}`+(nx?` · next <span class="chog ${nx.c[2]}">${nx.c[0]} ${nx.c[1]}</span>`:"")}}
    const g=el_s/1440,p=(el_s%1440)/24,v=(el_s%24)/.4;
    rot(q(V,".h.g"),g*6);rot(q(V,".h.p"),p*6);rot(q(V,".h.v"),v*6);
    q(el,"[data-v]").textContent=`${gu(pad(Math.floor(g)))} : ${gu(pad(Math.floor(p)))} : ${gu(pad(Math.floor(v)))}`;
    const t=partsIn(now,tz),ms=now.getMilliseconds()/1000,sec=t.s+ms;
    rot(q(S,".h.hh"),(t.h%12)*30+t.m*.5+sec/120);rot(q(S,".h.mm"),t.m*6+sec*.1);rot(q(S,".h.s"),sec*6);
    q(el,"[data-s]").textContent=`${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`;q(S,"#sc-ap").textContent=t.h<12?"AM · સવાર":"PM · બપોર/સાંજ";
    q(el,"[data-z]").textContent=tz==="Asia/Kolkata"?"Indian Standard Time":"Your local time";
    requestAnimationFrame(frame)}
  requestAnimationFrame(frame)}
return {mount};})();
