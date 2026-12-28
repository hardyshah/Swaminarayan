/* આજનો સત્સંગ · Today's satsang: the five-minute daily card at the top of the home page.
   1. Today's darshan (data in vachanamrut-concordance/data/live.json, refreshed by tools/live_build.py)
   2. Vachanamrut of the day (data/home/daily.json, same pick as the Vachanamrut page) + Mark as read
   3. Today in Shriji Maharaj's life (filled by the home page's history code through SPToday.life)
   4. Niyam ticks: nitya puja, mala, Shikshapatri (written to My Satsang through SPC.mine():
      the member's account when signed in, otherwise this device, no account needed)
   5. Streak, and Ekadashi or utsav in the next days (data/play/utsav.json)
   Mount: <section id="aaj"></section> and <script src="site/today.js" defer></script>. */
(function(){
"use strict";
const root=document.getElementById("aaj");if(!root)return;root.setAttribute("data-no-books","");
const BASE=(document.currentScript&&document.currentScript.src)?new URL("../",document.currentScript.src).href:"";
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const GD="૦૧૨૩૪૫૬૭૮૯",gu=n=>String(n).replace(/\d/g,d=>GD[d]);
const pad=n=>String(n).padStart(2,"0");
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const TODAY=iso(new Date());
const REFLECT=[
  ["આ વચનામૃતમાંથી કઈ એક વાત આજે આખો દિવસ સાથે રાખશો?","Which one line from this will you carry through today?"],
  ["આજે આ વાત કોઈ એક પ્રસંગમાં કેવી રીતે પાળી શકાય?","Where in today could you put this into practice once?"],
  ["આ વાંચીને મહારાજ આપણી પાસેથી શું ઇચ્છે છે?","Reading this, what is Maharaj asking of you?"],
  ["આ વાત ઘરમાં કોઈની સાથે વહેંચો.","Share this with someone at home today."],
  ["આમાં કયો શબ્દ સમજવો બાકી છે? તેનો અર્થ શોધો.","Which word here would you like to understand better? Look it up in the word index."]
];
const NIYAM=[
  {k:"puja",gu:"નિત્ય પૂજા",en:"Nitya puja",qty:1,icon:"🪔"},
  {k:"mala",gu:"માળા",en:"11 malas",qty:11,icon:"📿"},
  {k:"shikshapatri",gu:"શિક્ષાપત્રી",en:"5 shlokas",qty:5,icon:"📜"}
];
const css=`
#aaj{margin:0 0 22px}
.aaj{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--r,12px) + 4px);box-shadow:var(--shadow);overflow:hidden}
.aaj-hd{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 14px;padding:18px 22px 6px}
.aaj-hd h2{margin:0;font-family:var(--f-read);font-size:clamp(24px,4.4vw,32px);line-height:1.15;color:var(--ink)}
.aaj-hd h2 .gu{display:block;font-family:var(--f-display);color:var(--saffron);font-size:.78em;font-weight:400}
.aaj-hd .sub{color:var(--ink-2);font-size:14px;margin:0;flex:1 1 220px}
.aaj-streak{margin-left:auto;display:flex;align-items:center;gap:8px;background:var(--saffron-soft);color:var(--saffron-strong);border-radius:999px;padding:6px 14px;font-weight:600;font-size:14px;white-space:nowrap}
.aaj-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:0}
.aaj-vod{padding:12px 22px 20px}
.aaj-side{padding:12px 22px 20px;border-left:1px solid var(--line);display:flex;flex-direction:column;gap:16px}
.aaj-step{display:flex;align-items:center;gap:8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3);font-weight:600;margin:0 0 6px}
.aaj-step i{font-style:normal;display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--saffron);color:#fff;font-size:11px;letter-spacing:0}
.aaj-step.done i{background:var(--good)}
.aaj-vod h3{margin:2px 0 6px;font-family:var(--f-read);font-size:clamp(20px,3.4vw,24px);line-height:1.25}
.aaj-vod h3 a{color:inherit}
.aaj-q{font-family:var(--f-read);font-size:clamp(18px,2.6vw,21px);line-height:1.6;margin:0 0 10px;color:var(--ink)}
.aaj-ref{background:var(--sunk);border-radius:10px;padding:10px 12px;font-size:14px;color:var(--ink-2);margin:0 0 12px}
.aaj-ref b{color:var(--ink);font-weight:600}
.aaj-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.aaj-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:8px 14px;font-size:14px;font-weight:500;cursor:pointer;min-height:40px;text-decoration:none}
.aaj-btn:hover{text-decoration:none;border-color:var(--saffron)}
.aaj-btn.pri{background:var(--saffron);border-color:var(--saffron);color:#fff}
.aaj-btn[aria-pressed="true"]{background:var(--good);border-color:var(--good);color:#fff}
.aaj-dar{display:flex;gap:10px;align-items:center}
.aaj-dar img{width:72px;height:72px;object-fit:cover;border-radius:10px;background:var(--sunk);flex:none}
.aaj-dar p{margin:0;font-size:14px;color:var(--ink-2)}
.aaj-dar b{display:block;color:var(--ink);font-size:15px}
.aaj-life{font-family:var(--f-read);font-size:17px;line-height:1.5;margin:0}
.aaj-life .m{display:block;font-family:var(--f-ui);font-size:13px;color:var(--ink-3);margin-top:2px}
.aaj-niyam{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.aaj-n{border:1px solid var(--line);background:var(--surface);border-radius:12px;padding:8px 6px;text-align:center;cursor:pointer;font-size:13px;line-height:1.25;color:var(--ink);min-height:64px}
.aaj-n span{display:block;font-size:20px}
.aaj-n small{display:block;color:var(--ink-3)}
.aaj-n[aria-pressed="true"]{background:color-mix(in srgb,var(--good) 14%,var(--surface));border-color:var(--good)}
.aaj-n[aria-pressed="true"] small{color:var(--good)}
.aaj-up{display:flex;flex-wrap:wrap;gap:6px}
.aaj-up span{background:var(--peacock-soft);color:var(--peacock);border-radius:999px;padding:3px 10px;font-size:13px}
.aaj-up span.e{background:var(--sunk);color:var(--ink-2)}
.aaj-ft{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:10px 22px 14px;border-top:1px solid var(--line);font-size:13px;color:var(--ink-3)}
.aaj-ft a{font-weight:600}
.aaj-new{display:flex;align-items:center;gap:10px;margin:0;padding:10px 14px 10px 22px;background:var(--peacock-soft);color:var(--ink);font-size:14px;border-bottom:1px solid var(--line)}
.aaj-new a{font-weight:600;margin-right:auto}
.aaj-new button{border:0;background:none;cursor:pointer;color:var(--ink-2);font-size:18px;line-height:1;padding:4px 8px;border-radius:8px}
@media (max-width:760px){.aaj-grid{grid-template-columns:1fr}.aaj-side{border-left:0;border-top:1px solid var(--line)}.aaj-hd,.aaj-vod,.aaj-side,.aaj-ft{padding-left:16px;padding-right:16px}.aaj-streak{margin-left:0}}
`;
const st=document.createElement("style");st.id="aaj-css";st.textContent=css;document.head.appendChild(st);

const dayNo=Math.floor(Date.now()/864e5);
let NEW=false;try{NEW=!localStorage.getItem("sp-start-seen")}catch(e){}
root.innerHTML=`<div class="aaj" aria-labelledby="aaj-h">
 ${NEW?`<p class="aaj-new" id="aaj-new"><span aria-hidden="true">👋</span><a href="start.html">New here? Take the 10-minute tour · નવા છો? અહીંથી શરૂ કરો →</a><button type="button" aria-label="Hide this note">×</button></p>`:""}
 <div class="aaj-hd"><h2 id="aaj-h"><span class="gu">આજનો સત્સંગ</span>Today's satsang</h2>
  <p class="sub">Five minutes: one Vachanamrut, darshan, today in Shriji Maharaj's life, and your niyam.</p>
  <span class="aaj-streak" id="aaj-streak" hidden></span></div>
 <div class="aaj-grid">
  <div class="aaj-vod" id="aaj-vod"><p class="aaj-step"><i>૧</i>Vachanamrut of the day · આજનું વચનામૃત</p><p class="aaj-q" style="color:var(--ink-3)">…</p></div>
  <div class="aaj-side">
   <div id="aaj-dar"><p class="aaj-step"><i>૨</i>Darshan · દર્શન</p><div class="aaj-dar"><p><a href="vachanamrut-concordance/live.html">Today's darshan and live video →</a></p></div></div>
   <div id="aaj-life"><p class="aaj-step"><i>૩</i>Today in Shriji's life · આજના દિવસે</p><p class="aaj-life" style="color:var(--ink-3)">…</p></div>
   <div><p class="aaj-step" id="aaj-nh"><i>૪</i>My niyam today · મારા નિયમ</p><div class="aaj-niyam" id="aaj-niyam"></div></div>
   <div id="aaj-upw" hidden><p class="aaj-step"><i>૫</i>Coming up · આવનારા દિવસો</p><div class="aaj-up" id="aaj-up"></div></div>
  </div>
 </div>
 <div class="aaj-ft"><span id="aaj-save">Ticks are saved on this device, no account needed.</span><a href="me.html">My Satsang: streak, goals, year →</a><a href="start.html">How to use the site →</a></div>
</div>`;
{const nb=document.querySelector("#aaj-new button");if(nb)nb.onclick=()=>{try{localStorage.setItem("sp-start-seen","1")}catch(e){}document.getElementById("aaj-new").remove()}}

/* ---------- My Satsang store (account if signed in, else this device) ---------- */
let STORE=null,ACTS=[];
function waitSPC(ms){return new Promise(res=>{const t0=Date.now();(function w(){if(window.SPC&&SPC.mine)return res(SPC);if(Date.now()-t0>ms)return res(null);setTimeout(w,120)})()})}
async function loadStore(){
  const S=await waitSPC(8000);
  if(!S){ // collab layer missing: tiny local fallback with the same key layout
    STORE={guest:true,_k:"sp-my-v1",_g(){try{return JSON.parse(localStorage.getItem(this._k))||{v:1,acts:[]}}catch(e){return{v:1,acts:[]}}},
      async listActivities(f){return this._g().acts.filter(a=>!f||a.day>=f)},
      async setDayQty(day,kind,qty){const g=this._g();g.acts=g.acts.filter(a=>!(a.day===day&&a.kind===kind));if(qty>0)g.acts.push({day,kind,qty});localStorage.setItem(this._k,JSON.stringify(g))},
      async addActivity(a){const g=this._g();g.acts.push({day:a.day||TODAY,kind:a.kind,qty:a.qty});localStorage.setItem(this._k,JSON.stringify(g))}};
  } else STORE=await S.mine();
  if(!STORE.guest&&STORE.mode!=="guest")document.getElementById("aaj-save").textContent="Ticks are saved to your account.";
  await refresh();
}
function streakOf(acts){const by={};acts.forEach(a=>{if(+a.qty>0)by[a.day]=1});let s=0;const d=new Date();if(!by[iso(d)])d.setDate(d.getDate()-1);
  // one missed day is forgiven, so a streak is not lost for a single busy day
  let grace=1;while(true){if(by[iso(d)]){s++;d.setDate(d.getDate()-1)}else if(grace>0&&s>0){grace--;d.setDate(d.getDate()-1);if(!by[iso(d)])break}else break}
  return s}
async function refresh(){
  const from=iso(new Date(Date.now()-400*864e5));
  try{ACTS=await STORE.listActivities(from)}catch(e){ACTS=[]}
  const q=k=>ACTS.filter(a=>a.day===TODAY&&a.kind===k).reduce((s,a)=>s+(+a.qty||0),0);
  const nb=document.getElementById("aaj-niyam");
  nb.innerHTML=NIYAM.map(n=>{const on=q(n.k)>=n.qty;return `<button type="button" class="aaj-n" data-k="${n.k}" aria-pressed="${on}"><span aria-hidden="true">${n.icon}</span>${esc(n.gu)}<small>${on?"✓ done":esc(n.en)}</small></button>`}).join("");
  nb.querySelectorAll(".aaj-n").forEach(b=>b.onclick=async()=>{const n=NIYAM.find(x=>x.k===b.dataset.k);const on=b.getAttribute("aria-pressed")==="true";
    try{await STORE.setDayQty(TODAY,n.k,on?0:Math.max(n.qty,q(n.k)))}catch(e){alertSoft(e.message);return}
    if(!on&&window.SP_SOUND&&SP_SOUND.bell)try{SP_SOUND.bell()}catch(e){}
    refresh()});
  const allDone=NIYAM.every(n=>q(n.k)>=n.qty);document.getElementById("aaj-nh").classList.toggle("done",allDone);
  const read=q("vachanamrut")>0,rb=document.getElementById("aaj-read");if(rb){rb.setAttribute("aria-pressed",read);rb.textContent=read?"✓ Read today · વાંચ્યું":"Mark as read · વાંચ્યું";}
  document.querySelector("#aaj-vod .aaj-step").classList.toggle("done",read);
  const s=streakOf(ACTS),sb=document.getElementById("aaj-streak");
  if(s>0){sb.hidden=false;sb.innerHTML=`🔥 ${gu(s)} ${s===1?"દિવસ":"દિવસ"} · ${s}-day streak`;sb.title="Days in a row with any satsang ticked. One missed day is forgiven."}
  else{sb.hidden=false;sb.textContent="Start today · આજથી શરૂ કરો"}
}
function alertSoft(m){const f=document.getElementById("aaj-save");f.textContent=m;f.style.color="var(--bad)"}

/* ---------- Vachanamrut of the day ---------- */
fetch(BASE+"data/home/daily.json").then(r=>r.json()).then(D=>{
  const v=D.v[dayNo%D.v.length],r=REFLECT[dayNo%REFLECT.length];
  const href=`vachanamrut-concordance/index.html#v-${encodeURIComponent(v[0])}`;
  const el=document.getElementById("aaj-vod");
  el.innerHTML=`<p class="aaj-step"><i>૧</i>Vachanamrut of the day · આજનું વચનામૃત</p>
   <h3><a href="${href}">${esc(v[0])}${v[1]?" · "+esc(v[1]):""}</a></h3>
   <p class="aaj-q" lang="gu">${esc(v[2])}</p>
   <p class="aaj-ref"><b>વિચાર · Think about it:</b> <span lang="gu">${esc(r[0])}</span> ${esc(r[1])}</p>
   <div class="aaj-row"><a class="aaj-btn pri" href="${href}">Read it all · આખું વાંચો</a>
    <button type="button" class="aaj-btn" id="aaj-read" aria-pressed="false">Mark as read · વાંચ્યું</button>
    <button type="button" class="aaj-btn" id="aaj-share" aria-label="Share today's Vachanamrut">Share · મોકલો</button></div>`;
  document.getElementById("aaj-read").onclick=async e=>{if(!STORE)return;const on=e.currentTarget.getAttribute("aria-pressed")==="true";
    await STORE.setDayQty(TODAY,"vachanamrut",on?0:1);refresh()};
  document.getElementById("aaj-share").onclick=()=>shareVod(v,href);
  if(STORE)refresh();
}).catch(()=>{document.getElementById("aaj-vod").innerHTML+=`<p><a href="vachanamrut-concordance/">Open the Vachanamrut →</a></p>`});

/* share: a picture card (WhatsApp, etc.) with the passage and the link; falls back to copying the text */
async function shareVod(v,href){
  const url=new URL(href,location.href).href;const text=`આજનું વચનામૃત · ${v[0]}${v[1]?" · "+v[1]:""}\n\n${v[2]}\n\n${url}`;
  let file=null;try{file=await cardImage(v)}catch(e){}
  try{if(file&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text,title:"Vachanamrut of the day"});return}
    if(navigator.share){await navigator.share({text,title:"Vachanamrut of the day",url});return}}catch(e){if(e&&e.name==="AbortError")return}
  try{await navigator.clipboard.writeText(text);document.getElementById("aaj-share").textContent="✓ Copied"}catch(e){prompt("Copy this:",text)}
}
function wrap(ctx,t,maxW){const words=t.split(" "),lines=[];let cur="";for(const w of words){const tryL=cur?cur+" "+w:w;if(ctx.measureText(tryL).width>maxW&&cur){lines.push(cur);cur=w}else cur=tryL}if(cur)lines.push(cur);return lines}
async function cardImage(v){
  const W=1080,H=1080,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"#fff6ea");g.addColorStop(1,"#f8e2cb");x.fillStyle=g;x.fillRect(0,0,W,H);
  x.strokeStyle="#b9560c";x.lineWidth=6;x.strokeRect(40,40,W-80,H-80);
  const ff='"Anek Gujarati","Noto Sans Gujarati",sans-serif';try{await document.fonts.ready}catch(e){}
  x.fillStyle="#9a4507";x.textAlign="center";x.font=`600 40px ${ff}`;x.fillText("॥ શ્રી સ્વામિનારાયણો વિજયતેતરામ્ ॥",W/2,130);
  x.font=`700 54px ${ff}`;x.fillStyle="#15211f";x.fillText(`આજનું વચનામૃત · ${v[0]}`,W/2,220);
  if(v[1]){x.font=`500 36px ${ff}`;x.fillStyle="#55625f";const tl=wrap(x,v[1],W-200).slice(0,2);tl.forEach((l,i)=>x.fillText(l,W/2,280+i*46))}
  x.textAlign="left";x.font=`400 40px ${ff}`;x.fillStyle="#15211f";const L=wrap(x,v[2],W-200).slice(0,11);L.forEach((l,i)=>x.fillText(l,100,410+i*58));
  x.textAlign="center";x.font=`600 30px ${ff}`;x.fillStyle="#9a4507";x.fillText("hardyshah.github.io/Swaminarayan",W/2,H-90);
  const b=await new Promise(r=>c.toBlob(r,"image/png"));return new File([b],`vachanamrut-${v[0]}.png`,{type:"image/png"});
}

/* ---------- darshan ---------- */
fetch(BASE+"vachanamrut-concordance/data/live.json").then(r=>r.json()).then(L=>{
  const el=document.getElementById("aaj-dar");let img="",title="",href="vachanamrut-concordance/live.html",note="";
  const vd=L.vadtal;const fresh=d=>d&&(Date.now()-Date.parse(d+"T00:00:00"))<3*864e5;
  if(vd&&vd.shangar&&vd.shangar.length&&fresh(vd.date)){{const p0=vd.shangar[0];img=(/^vachanamrut-concordance\/data\/vt\/\d+\.jpg$/.test(p0.small||"")?p0.small:"")||p0.thumb||p0.img}title="Vadtal shangar darshan";note=`${vd.date.split("-").reverse().join("/")} · vadtalmandir.org`}
  else if(L.galleries&&L.galleries.length){const gl=L.galleries[0];img=gl.img;title=gl.t;note=`${(gl.date||"").split("-").reverse().join("/")} · swaminarayan.in`}
  const live=(L.streams&&L.streams[0])||null;
  el.innerHTML=`<p class="aaj-step"><i>૨</i>Darshan · દર્શન</p><div class="aaj-dar">${img?`<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:""}
    <p><b>${esc(title||"Today's darshan")}</b>${note?esc(note)+"<br>":""}<a href="${href}">${live?"🔴 Live darshan, Kalupur →":"All darshan and videos →"}</a></p></div>`;
}).catch(()=>{});

/* ---------- today in Shriji's life (the home page calls SPToday.life once its history is drawn) ---------- */
window.SPToday={life(html,meta){const el=document.getElementById("aaj-life");if(!el)return;
  el.innerHTML=`<p class="aaj-step"><i>૩</i>Today in Shriji's life · આજના દિવસે</p><p class="aaj-life">${html||"Nothing recorded for today's tithi. Open Kaal Patrak to see the nearest day."}${meta?`<span class="m">${meta}</span>`:""}</p>`}};

/* ---------- coming up: Ekadashi and utsav ---------- */
fetch(BASE+"data/play/utsav.json").then(r=>r.json()).then(U=>{
  const now=new Date(TODAY+"T00:00:00");const soon=U.u.filter(u=>{const d=(Date.parse(u[0]+"T00:00:00")-now)/864e5;return d>=0&&d<=14}).slice(0,3);
  if(!soon.length)return;const w=document.getElementById("aaj-upw");w.hidden=false;
  document.getElementById("aaj-up").innerHTML=soon.map(u=>{const d=Math.round((Date.parse(u[0]+"T00:00:00")-now)/864e5);
    const when=d===0?"આજે · today":d===1?"કાલે · tomorrow":`${gu(d)} દિવસમાં · in ${d} days`;return `<span class="${u[3]==="e"?"e":""}" title="${esc(u[1])}">${esc(u[2])} · ${when}</span>`}).join("");
}).catch(()=>{});

loadStore();
})();
