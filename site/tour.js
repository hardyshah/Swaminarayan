/* Guided walkthrough of the whole portal (site/tour.js, loaded by site/sp.js).
   A spotlight and a small hovering card point at one thing at a time and say what it is for. "Try it" steps light a
   button and wait for the visitor to use it (tap +, type a word, play the journey), then cheer and move on; Next
   always skips. The walkthrough goes page to page: Home -> My Satsang -> Vachanamrut -> Kaal Patrak -> Vicharan map ->
   Live darshan -> Bhajan and Kirtan -> Play -> Learn. Its place is kept in localStorage sp-tour-run (so it carries
   across pages; a pill offers to continue if the visitor wanders off) and sp-tour-v1 marks it seen.
   First visit: on the home page the walkthrough is offered; on any other page a short tour of that page's buttons.
   Replay: SPTour.start() / SPTour.walk(), or any element with [data-sp-tour] (="walk" for the whole portal).
   Steps whose element is missing are skipped. Opt out per page: window.SP_NO_TOUR=true. Keys: → next, ← back, Esc close. */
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

/* a step: sel (string or function; none = centred card), gu/en titles, tx text, optional prep() before measuring,
   try: {on:"click"|"input", sel:(element to watch, default the lit one), tx:"what to do", ok:"well done"} */
const more=on=>()=>document.documentElement.classList.toggle("spg-more",!!on&&phone());
const MENUS={sel:()=>phone()?".spg-tabs":".spg",gu:"પાંચ વિભાગ",en:"The five sections",prep:more(false),
  tx:()=>phone()?"Tap a tab to see its pages. આજ Today: your daily satsang. વાંચો Read: Vachanamrut and books. શ્રીજી Life: his life day by day. દર્શન Darshan: live darshan and kirtan. શીખો Learn: courses and games.":
   "Every page is in one of these menus. Today: your daily satsang. Read: Vachanamrut and books. Shriji's life: his life day by day. Darshan: live darshan and kirtan. Learn: courses and games."};
const DOCK=[
 {sel:".spg-tabs [data-g=more]",gu:"વધુ · Tools",en:"The Tools tab",prep:more(false),phoneOnly:true,tx:"Tap Tools to show the row of tool buttons. They are the same on every page."},
 {sel:'.rd-dock [data-act="fact"]',gu:"આજની વાત",en:"Fact of the day",prep:more(true),tx:"One short, sourced fact about Shriji Maharaj and the sampraday, new every day."},
 {sel:'.rd-dock [data-act="contrib"]',gu:"યોગદાન",en:"Contribute",prep:more(true),tx:"Members can comment on any line, suggest a correction or upload a picture or source."},
 {sel:'.rd-dock [data-act="search"]',gu:"શોધો",en:"Search",prep:more(true),tx:"Find any page, Vachanamrut, word, kirtan or book. On a computer press Ctrl+K or / ."},
 {sel:'.rd-dock [data-act="listen"]',gu:"સાંભળો",en:"Listen",prep:more(true),tx:"Reads this page aloud. Choose the voice and speed. Press again to pause."},
 {sel:'.rd-dock [data-act="lang"]',gu:"ભાષા",en:"Language",prep:more(true),tx:"Show Gujarati and English together, or only one of them. Menus also come in Hindi."},
 {sel:'.rd-dock [data-act="sound"]',gu:"અવાજ",en:"Sound",prep:more(true),tx:"A soft temple bell on taps, and a tanpura drone you can switch on while you read."},
 {sel:'.rd-dock [data-act="display"]',gu:"દેખાવ",en:"Display",prep:more(true),tx:"Colours, light or dark, bigger text, sepia or darshan reading mode, high contrast and pause motion."},
 {sel:".porto-fab",gu:"PORTO સહાયક",en:"PORTO, your helper",prep:more(false),tx:"Ask in Gujarati, Hindi or English, by typing or speaking: \"read Gadhada pratham 1\", \"find akshardham\". Alt+P on a computer."},
 {sel:".porto-hf",gu:"હાથ વગર",en:"Hands-free",prep:more(false),tx:"Reads the page section by section and listens for next, back or a number. For driving or when you cannot see the screen."}];

/* the walkthrough: one stop per page */
const STOPS=[
 {page:"",name:"Today",gu:"આજ",steps:[
  {gu:"જય સ્વામિનારાયણ!",en:"Welcome",first:true,tx:"Let us walk through the whole site together, page by page, about five minutes. At some steps you will try the button yourself. Next or → moves on; × stops any time."},
  MENUS,
  {sel:"#aaj .aaj-hd",gu:"આજનો સત્સંગ",en:"Today's satsang",tx:"Five minutes a day: darshan, the Vachanamrut of the day, today in Shriji Maharaj's life, and your niyam. Start here every day."},
  {sel:"#aaj-vod",gu:"આજનું વચનામૃત",en:"Vachanamrut of the day",tx:"Everyone reads the same Vachanamrut today. Read it, think about the question under it, then Mark as read. Share sends it to family as a picture."},
  {sel:"#aaj-niyam",gu:"મારા નિયમ",en:"My niyam today",tx:"Your daily niyam: puja, mala, Shikshapatri. Each day you tick keeps your streak going.",
   try:{on:"click",sel:"#aaj-niyam button",tx:"Try it: tap one you have done today.",ok:"Done! It is saved on this device, no account needed."}},
  ...DOCK]},
 {page:"me.html",name:"My Satsang",gu:"મારો સત્સંગ",steps:[
  {sel:'[data-w="hero"]',gu:"મારો સત્સંગ",en:"My Satsang",tx:"Your own page: satsang score, level from બીજ Seed to કલ્પવૃક્ષ Kalpavruksh, and your streak."},
  {sel:'[data-w="tracker"]',gu:"આજની નોંધ",en:"Today's tracker",tx:"Count puja, mala, Vachanamrut, Shikshapatri, mandir darshan and sabha. Change the date to fill in a missed day.",
   try:{on:"click",sel:'[data-w="tracker"] [data-s="1"]',tx:"Try it: tap ＋ on any one.",ok:"Points added. Your score and streak grow with every entry."}},
  {sel:"#edit",gu:"ગોઠવણ",en:"Customise layout",tx:"Move, resize or hide the parts of this page so it shows what matters to you."}]},
 {page:"vachanamrut-concordance/",name:"Vachanamrut",gu:"વચનામૃત",steps:[
  {sel:".rp-btn.primary",gu:"વાંચો",en:"Read the Vachanamrut",tx:"All 273 Vachanamruts in Gujarati. It opens where you stopped last time, and can read aloud or play the video katha."},
  {sel:"#nav",gu:"વિભાગ",en:"Index, Nondh, Library",tx:"Index finds a Vachanamrut by place and date. Nondh lists topics. Library and E-books hold the other granths."},
  {sel:"#bigq",gu:"શબ્દ શોધો",en:"Search a word",tx:"Every word of the Vachanamrut is indexed: see every place it is spoken.",
   try:{on:"input",tx:"Try it: type a word such as અક્ષર or akshar.",ok:"Now press Search (or Enter) to see every place it occurs."}}]},
 {page:"kaal-patrak/",name:"Kaal Patrak",gu:"કાળ પત્રક",steps:[
  {sel:"#kc",gu:"કાળ પત્રક",en:"Kaal Patrak",tx:"Shriji Maharaj's life on a calendar, day by day. It opens on today's date in his lifetime, with the book's own words below. Scroll or pinch to zoom; drag to move."},
  {sel:'[data-kc="life"]',gu:"શ્રીહરિ",en:"His lifetime",tx:"Zooms the calendar to Shriji Maharaj's whole life, 1781 to 1830.",
   try:{on:"click",tx:"Try it: tap શ્રીહરિ.",ok:"Now zoom into any year, and tap a picture to open that day."}},
  {sel:'[data-kc="yatra"]',gu:"દર્શન યાત્રા",en:"Darshan yatra",tx:"Sit back and the calendar travels through his whole life by itself."},
  {sel:"#layers",gu:"સ્તર",en:"Layers",tx:"Turn layers on or off: the book, life events, Vachanamrut, world and India history."}]},
 {page:"vicharan/",name:"Vicharan map",gu:"વિચરણ",steps:[
  {sel:"#map",gu:"વિચરણ નકશો",en:"Vicharan map",tx:"Every village Shriji Maharaj visited, on a map. Tap a pin to read what happened there."},
  {sel:"#playBtn",gu:"યાત્રા ચલાવો",en:"Play the journey",tx:"Watch his travels unfold year by year.",
   try:{on:"click",tx:"Try it: tap Play the journey.",ok:"See the route grow. Tap again to pause."}},
  {sel:"#msstrip",gu:"જીવન પ્રસંગ",en:"Main life events",tx:"Jump to a main event of his life, from birth in Chhapaiya onwards."},
  {sel:"#vwBtn",gu:"જુઓ કેમ વાપરવું",en:"Map walkthrough",tx:"Later, press Walkthrough (also the film button in the tool row) and sit back: it presses every button of this map for you and shows what each one does."}]},
 {page:"vachanamrut-concordance/live.html",name:"Live darshan",gu:"દર્શન",steps:[
  {sel:"#temple",gu:"મંદિર પસંદ કરો",en:"Choose a mandir",tx:"Today's darshan from the mandirs. Pick one here, and step through dates with the arrows."},
  {sel:"#view",gu:"આજનાં દર્શન",en:"Today's darshan",tx:"Shangar, aarti and live video, straight from the mandir's own website."}]},
 {page:"audio.html",name:"Bhajan and Kirtan",gu:"કીર્તન",steps:[
  {sel:"#q",gu:"શોધો",en:"Find a kirtan",tx:"Over 7,000 bhajans, kirtans, dhun and katha. Search by title or album, in Gujarati or English."},
  {sel:"#grid .alb",gu:"આલ્બમ",en:"Albums",tx:"Tap an album to open it, then Play album: it plays straight through, and the player stays at the bottom while you move around.",
   try:{on:"click",sel:"#grid .alb",tx:"Try it: tap an album.",ok:"Now press ▶ Play album to listen. Music details shows its raag and taal."}},
  {sel:"#mybhajans",gu:"મારા ભજન",en:"My bhajans",tx:"Record or upload your own bhajan. It stays private until you choose to share it."}]},
 {page:"play/",name:"Play",gu:"રમત",steps:[
  {sel:'[data-go="kids-quiz"]',gu:"રમત",en:"Games",tx:"Quizzes and games for children, teens and adults. Every answer shows where it comes from."},
  {sel:".hero",gu:"તારા",en:"Stars and streak",tx:"Earn stars and keep a daily streak. Signed-in members' points go to My Satsang too."}]},
 {page:"learn.html",name:"Learn",gu:"શીખો",steps:[
  {sel:"#courseGrid",gu:"અભ્યાસક્રમ",en:"Courses",tx:"Short courses on Shriji Maharaj's life and the Vachanamrut. Your progress is saved."},
  {sel:"#activities",gu:"પ્રવૃત્તિ",en:"Activities, film and audio",tx:"Activities, a life film, kirtan and read-aloud, and all the books behind the site."},
  {gu:"બસ, આટલું જ!",en:"You've seen the whole site",last:true,tx:"Come back each day for Today's satsang. The Start here guide has screenshots and answers, and you can replay this walkthrough from there. Jay Swaminarayan!"}]}
];
/* the short tour for a first visit to any page other than home */
const QUICK=[{gu:"જય સ્વામિનારાયણ!",en:"Welcome",first:true,quick:true,tx:"A quick look at the buttons on this page, half a minute. Next or → moves on; × stops any time."},MENUS,...DOCK,
 {gu:"આખી સાઇટ જુઓ",en:"See the whole site",last:true,quick:true,tx:"Want a guided walk through every part of the site, trying each button? Start the walkthrough. Jay Swaminarayan!"}];

const RUN="sp-tour-run";
const getRun=()=>{try{const r=JSON.parse(localStorage.getItem(RUN));return r&&Date.now()-r.at<36e5?r:null}catch(e){return null}};
const setRun=r=>{try{r?localStorage.setItem(RUN,JSON.stringify(Object.assign(r,{at:Date.now()}))):localStorage.removeItem(RUN)}catch(e){}};
function here(){const p=location.pathname.replace(/index\.html$/,"");const root=new URL(ROOT).pathname;const rel=p.startsWith(root)?p.slice(root.length):p;return rel}
function stopIndex(){const rel=here();return STOPS.findIndex(s=>s.page===rel)}
const css=`
@media (max-width:760px){html.spt-on.spg-more .porto-bar{display:none!important}} /* during the walkthrough only: the phone tool row sits where the PORTO bar is */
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
.spt-dots{display:flex;gap:4px;margin:0 30px 10px 0}.spt-dots i{flex:1;height:3px;border-radius:2px;background:#ecdfcc}.spt-dots i.on{background:#b9560c}
.spt-card .spt-try{display:block;margin:-4px 0 12px;padding:8px 10px;border-radius:10px;background:#fdecd6;color:#7a3a06;font-weight:600;font-size:14px}
.spt-card .spt-try.ok{background:#dcefdc;color:#24622a}
.spt-card .spt-stop{font:600 11.5px/1.3 system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#b9560c;margin:0 30px 6px 0}
.spt-hole.try{animation:spt-pulse 1.4s ease-in-out infinite}
@keyframes spt-pulse{50%{box-shadow:0 0 0 9999px rgba(12,16,15,.58),0 0 0 5px #f0974a,0 0 30px 10px rgba(240,151,74,.75)}}
.spt-pill{position:fixed;z-index:2147482990;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:4px;background:#b9560c;color:#fff;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);font:600 14px/1.2 system-ui,sans-serif}
.spt-pill a,.spt-pill button{color:#fff;background:none;border:0;font:inherit;cursor:pointer;padding:10px 6px 10px 16px;text-decoration:none}
.spt-pill button{padding:10px 14px 10px 6px;font-size:18px;line-height:1;opacity:.85}
@media (max-width:760px){.spt-pill{bottom:calc(130px + env(safe-area-inset-bottom,0px))}}
@media (prefers-color-scheme:dark){.spt-card{background:#1d2427;color:#ece8df}.spt-card h3{color:#ffb06a}.spt-card button{background:#273035;border-color:#3a464b;color:#ece8df}.spt-card a{color:#6cbcbc}.spt-dots i{background:#33403f}.spt-card .spt-try{background:#3a2615;color:#ffcf9e}.spt-card .spt-try.ok{background:#1d3a20;color:#a9dcab}}
@media (prefers-reduced-motion:reduce){.spt-hole,.spt-card{transition:none;animation:none!important}}
`;
let st=null,hole=null,card=null,shade=null,steps=[],i=0,prevFocus=null,wasMore=false,stop=-1,tryEl=null,tryDone=false;

function visible(el){if(!el)return false;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)return false;const cs=getComputedStyle(el);return cs.visibility!=="hidden"&&cs.display!=="none"}
function sel(s){return typeof s.sel==="function"?s.sel():s.sel}
function target(s){if(!s.sel)return null;if(s.prep)s.prep();const el=document.querySelector(sel(s));return present(el)?el:null}
function present(el){if(!el)return false;const r=el.getBoundingClientRect();return r.width>=2&&r.height>=2&&getComputedStyle(el).display!=="none"} // may still be waiting to be revealed on scroll
function usable(s){if(!s.sel)return true;if(s.phoneOnly&&!phone())return false;if(s.prep)s.prep();return present(document.querySelector(sel(s)))}

function build(){
  if(!st){st=document.createElement("style");st.id="spt-css";st.textContent=css;document.head.appendChild(st)}
  hole=document.createElement("div");hole.className="spt-hole";
  shade=document.createElement("div");shade.className="spt-shade";
  card=document.createElement("div");card.className="spt-card sp-lang-keep";card.setAttribute("role","dialog");card.setAttribute("aria-live","polite");card.setAttribute("data-no-books","");
  document.body.append(shade,hole,card);document.documentElement.classList.add("spt-on");
  addEventListener("resize",place);addEventListener("scroll",place,true);document.addEventListener("keydown",keys,true);
  document.addEventListener("click",watch,true);document.addEventListener("input",watch,true)}

function keys(e){if(!card)return;if(e.target&&e.target.closest&&e.target.closest("input,textarea,select")&&!card.contains(e.target))return;
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();end()}
  else if(e.key==="ArrowRight"){e.preventDefault();e.stopPropagation();next()}
  else if(e.key==="ArrowLeft"){e.preventDefault();e.stopPropagation();back()}}

/* "try it": the visitor uses the lit control; we cheer, then move on */
function watch(e){const s=steps[i];if(!card||!s||!s.try||tryDone||card.contains(e.target))return;
  const want=s.try.on||"click";if(e.type!==want)return;
  const w=s.try.sel||sel(s);if(!e.target.closest||!e.target.closest(w))return;
  if(want==="input"&&String(e.target.value||"").trim().length<2)return;
  tryDone=true;const t=card.querySelector(".spt-try");if(t){t.textContent="✓ "+s.try.ok;t.classList.add("ok")}hole.classList.remove("try");
  const nb=card.querySelector('[data-b="next"]');if(nb)nb.textContent=nextLabel(s,true)}

function nextLabel(s,done){if(s.first)return s.quick?"Show me · બતાવો":"Let's go · ચાલો";
  if(s.last)return s.quick?"Walk me through · આખી સાઇટ":"Finish · પૂરું";
  if(i===steps.length-1&&stop>=0&&STOPS[stop+1])return `Next: ${STOPS[stop+1].name} →`;
  return s.try&&!done?"Skip · આગળ":"Next · આગળ"}

function show(){
  const s=steps[i];const el=target(s);tryDone=false;
  const tx=typeof s.tx==="function"?s.tx():s.tx;
  const dots=steps.map((_,k)=>`<i class="${k<=i?"on":""}"></i>`).join("");
  const where=stop>=0?`<p class="spt-stop">${stop+1} / ${STOPS.length} · ${esc(STOPS[stop].name)} · ${esc(STOPS[stop].gu)}</p>`:"";
  card.innerHTML=`<button type="button" class="spt-x" aria-label="Close the walkthrough">×</button>${where}<div class="spt-dots" aria-hidden="true">${dots}</div>
   <h3 id="spt-h"><span lang="gu">${esc(s.gu)}</span><small>${esc(s.en)}</small></h3><p>${esc(tx)}</p>
   ${s.try&&el?`<span class="spt-try">👉 ${esc(s.try.tx)}</span>`:""}
   ${s.last&&!s.quick?`<p><a href="${esc(ROOT)}start.html">Start here guide · માર્ગદર્શિકા</a> · <a href="${esc(ROOT)}">Today's satsang →</a></p>`:""}
   <div class="spt-row"><span class="spt-n">${i+1} / ${steps.length}</span>${s.first||s.last&&s.quick?`<button type="button" data-b="skip">${s.first?"Skip · પછી":"Close"}</button>`:i>0?`<button type="button" data-b="back">Back</button>`:""}<button type="button" class="pri" data-b="next">${esc(nextLabel(s,false))}</button></div>`;
  card.setAttribute("aria-labelledby","spt-h");
  card.querySelector(".spt-x").onclick=()=>end();
  card.querySelectorAll("[data-b]").forEach(b=>b.onclick=()=>({next,back,skip:()=>end()})[b.dataset.b]());
  hole.classList.toggle("try",!!(s.try&&el));
  if(el){const r=el.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-110)el.scrollIntoView({block:"center",behavior:RM.matches?"auto":"smooth"})}
  if(stop>=0)setRun({stop,step:i});
  place();setTimeout(place,RM.matches?0:420);
  const nb=card.querySelector('[data-b="next"]');if(nb)nb.focus({preventScroll:true})}

function place(){if(!card)return;const s=steps[i];if(!s)return;const el=s.sel?document.querySelector(sel(s)):null;
  const W=innerWidth,H=innerHeight,cw=card.offsetWidth,ch=card.offsetHeight;
  if(!el||!present(el)){hole.style.cssText="left:50%;top:50%;width:0;height:0";hole.classList.remove("try");shade.style.display="";
    card.style.left=Math.max(12,(W-cw)/2)+"px";card.style.top=Math.max(12,(H-ch)/2)+"px";card.style.setProperty("--ad","none");card.removeAttribute("data-side");return}
  shade.style.display="none"; // the hole's shadow dims the rest, and the page stays usable for "try it"
  const r=el.getBoundingClientRect(),pad=6;
  const x=Math.max(4,r.left-pad),y=Math.max(4,r.top-pad),w=Math.min(W-8,r.width+pad*2),h=Math.min(H-8,r.height+pad*2);
  Object.assign(hole.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"});
  let below=y+h+12+ch<=H-8||y<H/2;let top=below?y+h+12:y-ch-12;
  if(h>H*.55){below=true;top=H-ch-12} // big targets: card at the bottom, over the target
  top=Math.max(8,Math.min(H-ch-8,top));
  let left=r.left+r.width/2-cw/2;left=Math.max(12,Math.min(W-cw-12,left));
  card.style.left=left+"px";card.style.top=top+"px";card.dataset.side=below?"below":"above";
  card.style.setProperty("--ad",h>H*.55?"none":"block");card.style.setProperty("--ax",Math.max(14,Math.min(cw-28,r.left+r.width/2-left-7))+"px")}

function go(k,at){/* to another stop's page */ setRun({stop:k,step:at||0});teardown();location.href=ROOT+STOPS[k].page}
function next(){const s=steps[i];
  if(s.last&&s.quick){walk();return}
  if(i>=steps.length-1){if(stop>=0&&STOPS[stop+1]){go(stop+1);return}end();return}
  i++;if(steps[i].sel&&!usable(steps[i])&&i<steps.length-1)return next();show()}
function back(){if(i>0){i--;if(steps[i].sel&&!usable(steps[i])&&i>0)return back();show()}else if(stop>0){setRun({stop:stop-1,step:-1});teardown();location.href=ROOT+STOPS[stop-1].page}}
function teardown(){document.documentElement.classList.toggle("spg-more",wasMore);
  removeEventListener("resize",place);removeEventListener("scroll",place,true);document.removeEventListener("keydown",keys,true);
  document.removeEventListener("click",watch,true);document.removeEventListener("input",watch,true);
  [shade,hole,card].forEach(n=>n&&n.remove());shade=hole=card=null;document.documentElement.classList.remove("spt-on")}
function end(){put(new Date().toISOString().slice(0,10));setRun(null);teardown();const p=document.querySelector(".spt-pill");if(p)p.remove();
  if(prevFocus&&prevFocus.focus)try{prevFocus.focus({preventScroll:true})}catch(e){}}

function begin(list,k,at){if(card)teardown();
  wasMore=document.documentElement.classList.contains("spg-more");
  document.querySelectorAll(".spg-b[aria-expanded=true],.spg-tabs button[aria-expanded=true]").forEach(b=>b.click());
  steps=list.filter(usable);document.documentElement.classList.toggle("spg-more",wasMore);
  stop=k;i=at<0?steps.length-1:Math.max(0,Math.min(steps.length-1,at||0));prevFocus=document.activeElement;
  const p=document.querySelector(".spt-pill");if(p)p.remove();build();show()}
/* whole walkthrough: from the home page, or straight to this page's stop if asked here */
function walk(){if(stopIndex()===0)begin(STOPS[0].steps,0,1);else go(0,1)}
function start(){const k=stopIndex();if(k===0)begin(STOPS[0].steps,0,0);else begin(QUICK,-1,0)}

window.SPTour={start,walk,stops:STOPS};
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-sp-tour]");if(!t)return;e.preventDefault();t.getAttribute("data-sp-tour")==="walk"?walk():start()});

/* resume across pages, or offer to */
function ready(sel0,cb){let n=0;(function w(){n++;const ok=document.querySelector(".rd-dock")&&(!sel0||document.querySelector(sel0));if(ok||n>40)return setTimeout(cb,ok?500:0);setTimeout(w,250)})()}
const run=getRun();
if(run&&!window.SP_NO_TOUR){const k=stopIndex();
  if(k===run.stop){const f=STOPS[k].steps.find(s=>s.sel);ready(f&&typeof f.sel==="string"?f.sel:null,()=>begin(STOPS[k].steps,k,run.step))}
  else if(STOPS[run.stop]){ready(null,()=>{const p=document.createElement("div");p.className="spt-pill sp-lang-keep";p.setAttribute("data-no-books","");
    p.innerHTML=`<a href="${esc(ROOT+STOPS[run.stop].page)}">▶ Continue the walkthrough: ${esc(STOPS[run.stop].name)}</a><button type="button" aria-label="End the walkthrough">×</button>`;
    p.querySelector("a").onclick=()=>setRun({stop:run.stop,step:run.step});p.querySelector("button").onclick=()=>end();
    if(!st){st=document.createElement("style");st.id="spt-css";st.textContent=css;document.head.appendChild(st)}document.body.appendChild(p)})}
  return}

/* first visit: wait until the menu and tool row exist, then begin */
if(get()||window.SP_NO_TOUR||/[?&]notour\b/.test(location.search)||navigator.webdriver&&!/[?&]tour\b/.test(location.search))return;
ready(".spg,.spg-tabs",()=>{if(!get()&&!getRun()&&!document.querySelector(".spt-card")&&document.visibilityState==="visible"&&!document.querySelector(".porto-pan:not([hidden]),.sp-tm,[role=dialog][aria-modal=true]"))start()});
})();
