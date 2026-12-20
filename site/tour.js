/* First-visit guided tour for the Swaminarayan site (site/tour.js, loaded by site/sp.js).
   A spotlight with a small hovering card points at each part of the page in turn: the menus (top on a computer,
   bottom tabs on a phone), Today's satsang and niyam on the home page, every button in the tool row, PORTO and Listen.
   Steps whose button is not on the page are skipped. It starts once, on the first visit, and can be replayed with
   SPTour.start() (Start here page, or any element with [data-sp-tour]). Seen state: localStorage sp-tour-v1.
   Opt out per page: window.SP_NO_TOUR=true. Keys: → / Enter next, ← back, Esc close. */
(function(){
"use strict";
if(window.SPTour)return;
const KEY="sp-tour-v1";
const get=()=>{try{return localStorage.getItem(KEY)}catch(e){return "x"}};
const put=v=>{try{localStorage.setItem(KEY,v)}catch(e){}};
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const phone=()=>matchMedia("(max-width:760px)").matches;
const RM=matchMedia("(prefers-reduced-motion: reduce)");
const ROOT=(()=>{const me=document.currentScript&&document.currentScript.src;return me?new URL("../",me).href:"./"})();

/* each step: target selector (or none = centred card), Gujarati title, English title, text, and optional
   prep() run before measuring (for example to show the phone tool row) */
const more=on=>()=>document.documentElement.classList.toggle("spg-more",!!on&&phone());
const STEPS=[
 {gu:"જય સ્વામિનારાયણ!",en:"Welcome",tx:"Take a one-minute tour: we will point at each button and show you what this site offers. Use Next, or the → key.",first:true},
 {sel:()=>phone()?".spg-tabs":".spg",gu:"પાંચ વિભાગ",en:"The five sections",prep:more(false),
  tx:()=>phone()?"Tap a tab to see its pages. આજ Today: your daily satsang. વાંચો Read: Vachanamrut and books. શ્રીજી Life: his life day by day. દર્શન Darshan: live darshan and kirtan. શીખો Learn: courses and games.":
   "Every page is in one of these menus. Today: your daily satsang. Read: Vachanamrut and books. Shriji's life: his life day by day. Darshan: live darshan and kirtan. Learn: courses and games."},
 {sel:"#aaj .aaj-hd",gu:"આજનો સત્સંગ",en:"Today's satsang",tx:"Five minutes a day: darshan, the Vachanamrut of the day, today in Shriji Maharaj's life, and your niyam. Start here every day."},
 {sel:"#aaj-vod",gu:"આજનું વચનામૃત",en:"Vachanamrut of the day",tx:"Read it, think about the question under it, then press Mark as read. Share sends it to family as a picture."},
 {sel:"#aaj-niyam",gu:"મારા નિયમ",en:"My niyam today",tx:"Tick puja, mala and Shikshapatri. Each day you tick keeps your streak going. No account needed: it saves on this device."},
 {sel:".spg-tabs [data-g=more]",gu:"વધુ · Tools",en:"The Tools tab",prep:more(false),phoneOnly:true,tx:"Tap Tools to show the row of tool buttons. The next steps show what each one does."},
 {sel:'.rd-dock [data-act="fact"]',gu:"આજની વાત",en:"Fact of the day",prep:more(true),tx:"One short, sourced fact about Shriji Maharaj and the sampraday, new every day."},
 {sel:'.rd-dock [data-act="contrib"]',gu:"યોગદાન",en:"Contribute",prep:more(true),tx:"Members can comment on any line, suggest a correction or upload a picture or source."},
 {sel:'.rd-dock [data-act="search"]',gu:"શોધો",en:"Search",prep:more(true),tx:"Find any page, Vachanamrut, word, kirtan or book. On a computer press Ctrl+K or / ."},
 {sel:'.rd-dock [data-act="listen"]',gu:"સાંભળો",en:"Listen",prep:more(true),tx:"Reads this page aloud. Choose the voice and speed. Press again to pause."},
 {sel:'.rd-dock [data-act="lang"]',gu:"ભાષા",en:"Language",prep:more(true),tx:"Show Gujarati and English together, or only one of them. Menus also come in Hindi."},
 {sel:'.rd-dock [data-act="sound"]',gu:"અવાજ",en:"Sound",prep:more(true),tx:"A soft temple bell on taps, and a tanpura drone you can switch on while you read."},
 {sel:'.rd-dock [data-act="display"]',gu:"દેખાવ",en:"Display",prep:more(true),tx:"Colours, light or dark, bigger text, sepia or darshan reading mode, high contrast and pause motion."},
 {sel:".porto-fab",gu:"PORTO સહાયક",en:"PORTO, your helper",prep:more(false),tx:"Ask in Gujarati, Hindi or English, by typing or speaking: \"read Gadhada pratham 1\", \"find akshardham\". Alt+P on a computer."},
 {sel:".porto-hf",gu:"હાથ વગર",en:"Hands-free",prep:more(false),tx:"Reads the page section by section and listens for next, back or a number. For driving or when you cannot see the screen."},
 {sel:'#aaj .aaj-ft a[href="me.html"]',gu:"મારો સત્સંગ",en:"My Satsang",prep:more(false),tx:"Your tracker: score, level, streak, goals and the whole year at a glance."},
 {gu:"બસ, આટલું જ!",en:"That's it",last:true,tx:"For screenshots and more help, open the Start here guide. You can replay this tour from there any time. Jay Swaminarayan!"}
];

const css=`
.spt-shade{position:fixed;inset:0;z-index:2147483000;background:rgba(12,16,15,.55)}
.spt-hole{position:fixed;z-index:2147483001;border-radius:14px;box-shadow:0 0 0 9999px rgba(12,16,15,.58),0 0 0 3px #f0974a,0 0 22px 4px rgba(240,151,74,.55);pointer-events:none;transition:all .28s cubic-bezier(.2,.7,.2,1)}
.spt-card{position:fixed;z-index:2147483002;width:min(340px,calc(100vw - 24px));background:#fffdf8;color:#1d1a16;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:16px 16px 12px;font:15px/1.5 "Anek Gujarati","Noto Sans Gujarati",system-ui,-apple-system,"Segoe UI",sans-serif;transition:top .28s ease,left .28s ease}
.spt-card::before{content:"";position:absolute;width:14px;height:14px;background:inherit;transform:rotate(45deg);left:var(--ax,24px);display:var(--ad,block)}
.spt-card[data-side="below"]::before{top:-7px}.spt-card[data-side="above"]::before{bottom:-7px}
.spt-card h3{margin:0 26px 4px 0;font:600 18px/1.25 "Rasa","Noto Serif Gujarati",Georgia,serif;color:#9a4507}
.spt-card h3 small{display:block;font:600 12px/1.3 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#7b746a;margin-top:2px}
.spt-card p{margin:0 0 12px}
.spt-card .spt-row{display:flex;align-items:center;gap:8px}
.spt-card .spt-n{font-size:12.5px;color:#7b746a;margin-right:auto}
.spt-card button{font:inherit;cursor:pointer;border-radius:999px;padding:7px 14px;border:1px solid #d9d2c6;background:#fff;color:#1d1a16;font-weight:500}
.spt-card button.pri{background:#b9560c;border-color:#b9560c;color:#fff}
.spt-card button.pri:hover{background:#9a4507}
.spt-card .spt-x{position:absolute;top:8px;right:8px;border:0;background:none;padding:4px 8px;font-size:20px;line-height:1;color:#7b746a}
.spt-card a{color:#0e5a61;font-weight:600}
.spt-dots{display:flex;gap:4px;margin:0 0 10px}.spt-dots i{flex:1;height:3px;border-radius:2px;background:#ecdfcc}.spt-dots i.on{background:#b9560c}
@media (prefers-color-scheme:dark){.spt-card{background:#1d2427;color:#ece8df}.spt-card h3{color:#ffb06a}.spt-card button{background:#273035;border-color:#3a464b;color:#ece8df}.spt-card a{color:#6cbcbc}.spt-dots i{background:#33403f}}
@media (prefers-reduced-motion:reduce){.spt-hole,.spt-card{transition:none}}
`;
let st=null,hole=null,card=null,shade=null,steps=[],i=0,prevFocus=null,wasMore=false;

function visible(el){if(!el)return false;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)return false;const cs=getComputedStyle(el);return cs.visibility!=="hidden"&&cs.display!=="none"}
function sel(s){return typeof s.sel==="function"?s.sel():s.sel}
function target(s){if(!s.sel)return null;if(s.prep)s.prep();const el=document.querySelector(sel(s));return visible(el)?el:null}
function usable(s){if(!s.sel)return true;if(s.phoneOnly&&!phone())return false;const el=target(s);return !!el}

function build(){
  if(!st){st=document.createElement("style");st.id="spt-css";st.textContent=css;document.head.appendChild(st)}
  hole=document.createElement("div");hole.className="spt-hole";
  shade=document.createElement("div");shade.className="spt-shade";
  card=document.createElement("div");card.className="spt-card";card.setAttribute("role","dialog");card.setAttribute("aria-modal","true");card.setAttribute("aria-live","polite");card.setAttribute("data-no-books","");card.classList.add("sp-lang-keep");
  shade.addEventListener("click",()=>next());
  document.body.append(shade,hole,card);
  addEventListener("resize",place);addEventListener("scroll",place,true);document.addEventListener("keydown",keys,true)}

function keys(e){if(!card)return;
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();end()}
  else if(e.key==="ArrowRight"){e.preventDefault();e.stopPropagation();next()}
  else if(e.key==="ArrowLeft"){e.preventDefault();e.stopPropagation();back()}}

function show(){
  const s=steps[i];const el=target(s);
  const tx=typeof s.tx==="function"?s.tx():s.tx;
  const dots=steps.map((_,k)=>`<i class="${k<=i?"on":""}"></i>`).join("");
  const nextLbl=s.first?"Show me · બતાવો":s.last?"Done · પૂરું":"Next · આગળ";
  card.innerHTML=`<button type="button" class="spt-x" aria-label="Close the tour">×</button><div class="spt-dots" aria-hidden="true">${dots}</div>
   <h3 id="spt-h"><span lang="gu">${esc(s.gu)}</span><small>${esc(s.en)}</small></h3><p>${esc(tx)}</p>
   ${s.last?`<p><a href="${esc(ROOT)}start.html">Open the Start here guide · માર્ગદર્શિકા →</a></p>`:""}
   <div class="spt-row"><span class="spt-n">${i+1} / ${steps.length}</span>${s.first?`<button type="button" data-b="skip">Skip · પછી</button>`:i>0?`<button type="button" data-b="back">Back</button>`:""}<button type="button" class="pri" data-b="next">${nextLbl}</button></div>`;
  card.setAttribute("aria-labelledby","spt-h");
  card.querySelector(".spt-x").onclick=end;
  card.querySelectorAll("[data-b]").forEach(b=>b.onclick=()=>({next,back,skip:end})[b.dataset.b]());
  if(el){const r=el.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-90)el.scrollIntoView({block:"center",behavior:RM.matches?"auto":"smooth"})}
  place();setTimeout(place,RM.matches?0:380);
  const nb=card.querySelector('[data-b="next"]');if(nb)nb.focus({preventScroll:true})}

function place(){if(!card)return;const s=steps[i];if(!s)return;const el=s.sel?document.querySelector(sel(s)):null;
  const W=innerWidth,H=innerHeight,cw=card.offsetWidth,ch=card.offsetHeight;
  if(!el||!visible(el)){hole.style.cssText="left:50%;top:50%;width:0;height:0";shade.style.display="";
    card.style.left=Math.max(12,(W-cw)/2)+"px";card.style.top=Math.max(12,(H-ch)/2)+"px";card.style.setProperty("--ad","none");card.removeAttribute("data-side");return}
  shade.style.display="none"; // the hole's shadow does the dimming
  const r=el.getBoundingClientRect(),pad=6;
  const x=Math.max(4,r.left-pad),y=Math.max(4,r.top-pad),w=Math.min(W-8,r.width+pad*2),h=Math.min(H-8,r.height+pad*2);
  Object.assign(hole.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"});
  const below=y+h+12+ch<=H-8||y<H/2;
  let top=below?y+h+12:y-ch-12;top=Math.max(8,Math.min(H-ch-8,top));
  let left=r.left+r.width/2-cw/2;left=Math.max(12,Math.min(W-cw-12,left));
  card.style.left=left+"px";card.style.top=top+"px";card.dataset.side=below?"below":"above";
  card.style.setProperty("--ad","block");card.style.setProperty("--ax",Math.max(14,Math.min(cw-28,r.left+r.width/2-left-7))+"px")}

function next(){if(i>=steps.length-1){end(true);return}i++;show()}
function back(){if(i>0){i--;show()}}
function end(){put(new Date().toISOString().slice(0,10));
  document.documentElement.classList.toggle("spg-more",wasMore);
  removeEventListener("resize",place);removeEventListener("scroll",place,true);document.removeEventListener("keydown",keys,true);
  [shade,hole,card].forEach(n=>n&&n.remove());shade=hole=card=null;
  if(prevFocus&&prevFocus.focus)try{prevFocus.focus({preventScroll:true})}catch(e){}}

function start(){if(card)return;
  wasMore=document.documentElement.classList.contains("spg-more");
  document.querySelectorAll(".spg-b[aria-expanded=true],.spg-tabs button[aria-expanded=true]").forEach(b=>b.click());
  steps=STEPS.filter(usable);document.documentElement.classList.toggle("spg-more",wasMore);
  i=0;prevFocus=document.activeElement;build();show()}

window.SPTour={start,steps:STEPS};
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-sp-tour]");if(t){e.preventDefault();start()}});

/* first visit: wait until the menu and tool row exist, then begin */
if(get()||window.SP_NO_TOUR||/[?&]notour\b/.test(location.search)||navigator.webdriver&&!/[?&]tour\b/.test(location.search))return;
let n=0;(function wait(){n++;if(document.querySelector(".rd-dock")&&(document.querySelector(".spg")||document.querySelector(".spg-tabs"))){
    setTimeout(()=>{if(!get()&&!document.querySelector(".spt-card")&&document.visibilityState==="visible"&&!document.querySelector(".porto-pan:not([hidden]),.sp-tm,[role=dialog][aria-modal=true]"))start()},900);return}
  if(n<60)setTimeout(wait,250)})();
})();
