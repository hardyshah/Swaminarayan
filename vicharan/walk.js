/* Self-playing walkthrough of the Vicharan map (vicharan/walk.js).
   The walkthrough presses every button itself: a pointer glides to the button, a ring lights it, it is clicked, and a
   card says what has just appeared on the map. The visitor only watches. Pause, Back, Next and Stop are on the card;
   Space pauses, ← → step, Esc stops. "🔊" reads each card aloud (off by default, remembered in localStorage).
   Start: the "Walkthrough" button next to Play the journey, the film button in the tool dock, the #walk link, or VWalk.start().
   Everything it changes (era, 2D/3D, traveller, speed, open sheet, tab) is put back when it ends.
   It only uses the page's own buttons (no private hooks), so if a button is renamed the step is skipped, not broken. */
(function(){
"use strict";
if(window.VWalk)return;
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const RM=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone=()=>matchMedia("(max-width:760px)").matches;
const VKEY="vich-walk-voice";
const ABORT={abort:1};

/* ---------- the steps: what is pressed, and what the visitor should notice ---------- */
const S=[
 {gu:"જય સ્વામિનારાયણ!",en:"Welcome to the Vicharan map",hold:5200,
  tx:"Sit back and watch. This walkthrough presses each button for you and shows what it does on the map. You do not need to click anything. Pause, go back or skip at any time.",
  act:async()=>{await top()}},
 {sel:"#stat",gu:"આંકડા",en:"What the map is showing",hold:4200,
  tx:"These three numbers count what is on the map right now: the places, the days with a dated entry, and the years chosen. Watch them change with every button.",
  act:async()=>{await show("#stat")}},
 {sel:'.era[data-e="child"]',gu:"બાળપણ",en:"Life periods: Childhood",hold:5200,
  tx:"Pressing a life period shows only those years. Childhood, 1781 to 1792: the map flies to Chhapaiya and Ayodhya and the pins pop in, in the order he went there.",
  act:async()=>{await tap('.era[data-e="child"]');await sleep(1200);await show("#mapbox")}},
 {sel:'.era[data-e="van"]',gu:"વન વિચરણ",en:"Nilkanth Varni's forest journey",hold:5600,
  tx:"1792 to 1799, from Ayodhya through the Himalaya, Nepal, Bengal and the south, to Loj in Saurashtra. The route draws itself from stop to stop.",
  act:async()=>{await tap('.era[data-e="van"]');await sleep(900);await show("#mapbox")}},
 {sel:'#vvbar [data-m="3d"]',gu:"૩D ગ્લોબ",en:"The same journey on a 3D globe",hold:4500,
  tx:"Only for the forest journey, a 2D / 3D switch appears. Pressing 3D globe turns the map into a globe of the earth with the Himalaya raised, so you can see how far he walked.",
  act:async()=>{if(!vis('#vvbar [data-m="3d"]'))await tap('.era[data-e="van"]',{quiet:1});await tap('#vvbar [data-m="3d"]');
    await until(()=>$("#g3 canvas")||$("#g3 .g3-msg:not(:empty)")&&!/Loading/.test($("#g3").textContent),12000);await sleep(800);await show("#mapbox")}},
 {sel:"#playBtn",gu:"ગ્લોબ પર યાત્રા",en:"Play on the globe",hold:13000,
  tx:"Play the journey now runs on the globe: the marker walks from place to place, the date and the tithi show at the top, and a picture pops up at each main event. Drag the globe to turn it.",
  act:async()=>{if(!$("#g3 canvas")){note("This browser cannot draw the globe, so this step is shown on the flat map.");await tap('#vvbar [data-m="2d"]',{quiet:1})}
    await tap("#playBtn");await sleep(600);await show("#mapbox")},
  after:async()=>{await stopPlay()}},
 {sel:'#vvbar [data-m="2d"]',gu:"૨D નકશો",en:"Back to the flat map",hold:3200,
  tx:"2D map brings the flat map back.",
  act:async()=>{await stopPlay();if(vis('#vvbar [data-m="2d"]'))await tap('#vvbar [data-m="2d"]')}},
 {sel:'.era[data-e="guj"]',gu:"સૌરાષ્ટ્ર-ગુજરાત",en:"Saurashtra, Kutch and Gujarat",hold:4800,
  tx:"1799 to 1819: the map zooms to Gujarat. Each pin's size grows with the number of days he spent there, and its colour tells the life period.",
  act:async()=>{await tap('.era[data-e="guj"]');await sleep(900);await show("#mapbox")}},
 {sel:'.era[data-e="vach"]',gu:"વચનામૃત કાળ",en:"The Vachanamrut years",hold:4600,
  tx:"1819 to 1830, the years of the Vachanamrut: Gadhada, Vadtal, Ahmedabad, Loya, Panchala and the other places where it was spoken.",
  act:async()=>{await tap('.era[data-e="vach"]');await sleep(900);await show("#mapbox")}},
 {sel:'.era[data-e="all"]',gu:"સમગ્ર જીવન",en:"His whole life",hold:3600,
  tx:"Whole life shows every place again, 1781 to 1830.",
  act:async()=>{await tap('.era[data-e="all"]')}},
 {sel:".years",gu:"વર્ષો",en:"Choose any years",hold:3800,
  tx:"Or choose your own years: the From and To sliders. Here they are moved to 1805 to 1815, and the map keeps only those years.",
  act:async()=>{await slide("#y0",1805);await slide("#y1",1815);await sleep(900);await show("#mapbox");await sleep(1600);await tap('.era[data-e="all"]',{quiet:1})}},
 {sel:"#tvs",gu:"નકશા પર કોણ",en:"Who travels on the map",hold:4400,
  tx:"Choose who moves along the route when the journey plays: Shriji Maharaj, or Gopinathji Maharaj of Gadhada, Ghanshyam Maharaj or Harikrishna Maharaj of Vadtal.",
  act:async()=>{const b=[...document.querySelectorAll("#tvs .tvb")].find(x=>x.getAttribute("aria-checked")!=="true");if(b)await tapEl(b)}},
 {sel:"#speed",gu:"ઝડપ",en:"Speed",hold:2800,
  tx:"Slow, Normal or Fast sets how quickly the journey plays. Fast is chosen for this demonstration.",
  act:async()=>{await pick("#speed","70")}},
 {sel:"#playBtn",gu:"યાત્રા ચલાવો",en:"Play the journey",hold:15000,
  tx:"Play the journey: the marker travels day by day. The bar on the map shows the tithi, the Samvat year, the date and the place. At a main life event its picture appears and the event lights up in the strip below. Press again to stop.",
  act:async()=>{await tap("#playBtn");await show("#mapbox")},
  after:async()=>{await stopPlay()}},
 {sel:".views",gu:"પ્રદેશ",en:"All India, Gujarat, Saurashtra",hold:2400,
  tx:"These buttons jump straight to a region: Gujarat, then Saurashtra, then back to all of India.",
  act:async()=>{await tap('[data-view="guj"]');await sleep(1900);await tap('[data-view="sau"]');await sleep(1900);await tap('[data-view="all"]')}},
 {sel:".mapctl",gu:"નજીકથી જુઓ",en:"Zoom",hold:2200,
  tx:"Plus and minus zoom in and out, like Google Maps. You can also scroll, pinch or double-click on the map, and drag it. The house button shows all of India again.",
  act:async()=>{await tap("#zin");await sleep(900);await tap("#zin");await sleep(1100);await tap("#zout");await sleep(900);await tap("#zhome")}},
 {sel:"#map",gu:"સ્થળની માહિતી",en:"Point at a pin",hold:6000,
  tx:"Point at any pin and a card shows the place, its old names, the first and last visit, what happened there and the people he met. A gold star means a main life event happened there.",
  act:async()=>{const p=pinFor("Gadhada")||pinFor("Vadtal");if(!p)return;await show("#mapbox");await hoverEl(p)},
  after:async()=>{const svg=$("#map");if(svg)svg.dispatchEvent(new PointerEvent("pointerleave",{pointerType:"mouse"}))}},
 {sel:'.tab[data-t="az"]',gu:"સ્થળ શોધો",en:"Find a place",hold:2600,
  tx:"All places lists every village, most visited first. Type a name in Gujarati or English, here Gadhada, and press it.",
  act:async()=>{await tap('.tab[data-t="az"]');await type("#q","Gadhada");await sleep(700);await tap("#pbody .az button")}},
 {sel:"#sheet",gu:"સ્થળનું પાનું",en:"The place card",hold:7500,
  tx:"The place opens on the map: a picture of the event or the setting, first and last visit, the number of days and Vachanamruts, the people he met, the prasadi spots, and Satellite and 3D view links that open Google Maps and Google Earth.",
  act:async()=>{if(!$("#sheet.on")){await tap('.tab[data-t="az"]',{quiet:1});await tap("#pbody .az button",{quiet:1});await sleep(500)}await show("#sheet")}},
 {sel:'#sheet [data-a="fly"]',gu:"ઉપરથી જુઓ",en:"Zoom right in",hold:3600,
  tx:"This button closes the card and flies right down to the village.",
  act:async()=>{if($('#sheet [data-a="fly"]'))await tap('#sheet [data-a="fly"]');else await tap("#sheet .x");await sleep(500);await show("#mapbox")}},
 {sel:"#pbody",gu:"દિવસવાર નોંધ",en:"Every day at this place",hold:5200,
  tx:"The Place tab lists every day he was here: the tithi and Samvat first, the date below, the line from Shri Swaminarayanam, and links to the book page, the Vachanamrut and Kaal Patrak.",
  act:async()=>{await tap('.tab[data-t="place"]');await show("#pbody")}},
 {sel:"#pbody [data-p]",gu:"વ્યક્તિ પ્રમાણે",en:"Days with one person",hold:4400,
  tx:"Press a person's name to keep only the days with that bhakt or sant. Show all days brings the rest back.",
  act:async()=>{if(!$("#pbody [data-p]"))return;await tap("#pbody [data-p]");await sleep(2600);if($("#pbody [data-pclear]"))await tap("#pbody [data-pclear]")}},
 {sel:"#pbody a[data-ss]",gu:"મૂળ પાનું",en:"The book page itself",hold:4400,
  tx:"An SS p. link opens the scanned page of Shri Swaminarayanam, so you can read the original. Arrows turn the page.",
  act:async()=>{if(!$("#pbody a[data-ss]"))return;await tap("#pbody a[data-ss]");ringEl=null;ptr.classList.remove("on")},
  after:async()=>{const x=$('#ssbox [data-k="x"]');if(x&&!$("#ssbox").hidden){await tapEl(x,{fast:1})}}},
 {sel:'.tab[data-t="journey"]',gu:"યાત્રા",en:"Journey",hold:4400,
  tx:"Journey lists the stops in order, with how many days he stayed. Press a stop to see it on the map.",
  act:async()=>{await tap('.tab[data-t="journey"]');await show("#pbody")}},
 {sel:'.tab[data-t="life"]',gu:"સમગ્ર જીવન",en:"Full life",hold:4800,
  tx:"Full life is his whole itinerary from his birth in Chhapaiya, life period by life period, with the distance travelled and a Play button for each period.",
  act:async()=>{await tap('.tab[data-t="life"]');await show("#pbody")}},
 {sel:'.tab[data-t="leela"]',gu:"ચરિત્ર · લીલા",en:"Charitra and leela",hold:4800,
  tx:"Charitra and leela gathers the events of the book by kind: utsav, yagna, mandir, diksha, upadesh, darshan and more, each with a 📍 to show where.",
  act:async()=>{await tap('.tab[data-t="leela"]');await show("#pbody")}},
 {sel:'.tab[data-t="about"]',gu:"સ્રોત",en:"Sources",hold:4000,
  tx:"Sources names every book and map used, with links, and explains how the places were located.",
  act:async()=>{await tap('.tab[data-t="about"]');await show("#pbody")}},
 {sel:"#today",gu:"આજે ઇતિહાસમાં",en:"Today in history",hold:4200,
  tx:"Today in history: what Shri Hari did on today's tithi and on today's date. The arrows go to the previous and next day, and Today comes back.",
  act:async()=>{await show("#today");await tap("#tdNext");await sleep(1300);await tap("#tdPrev");await sleep(900);await tap("#tdToday")}},
 {sel:"#tdMap",gu:"નકશા પર",en:"This day on the map",hold:4200,
  tx:"On the map shows where that day's events happened; the pins glow for a few seconds.",
  act:async()=>{await tap("#tdMap");await sleep(700);await show("#mapbox")}},
 {sel:"#msstrip",gu:"જીવન પ્રસંગો",en:"Main life events",hold:5000,
  tx:"The main life events, from his birth in Chhapaiya onwards. Press a picture and the map flies to the place and opens it.",
  act:async()=>{await show("#msstrip");const b=document.querySelectorAll("#msstrip .msc")[5]||$("#msstrip .msc");if(b){await tapEl(b);await sleep(900);await show("#mapbox")}}},
 {sel:"#vwBtn",gu:"બસ, આટલું જ!",en:"That is the whole map",end:true,
  tx:"Now try it yourself: press a life period, then Play the journey. Watch this walkthrough again any time with the Walkthrough button. Jay Swaminarayan!",
  act:async()=>{await restore();await top();await show("#vwBtn")}}
];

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
.vw-card{position:fixed;z-index:2147483005;width:min(400px,calc(100vw - 20px));background:#fffdf8;color:#1d1a16;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:12px 14px 10px;font:14.5px/1.5 "Hind Vadodara","Noto Sans Gujarati",system-ui,-apple-system,"Segoe UI",sans-serif;transition:left .35s,top .35s,bottom .35s}
.vw-card .vw-k{font:600 11px/1.3 system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#b9560c;margin:0 70px 4px 0}
.vw-card h3{margin:0 0 4px;font:600 18px/1.25 "Baloo Bhai 2","Noto Serif Gujarati",Georgia,serif;color:#9a4507}
.vw-card h3 small{display:block;font:600 12.5px/1.3 system-ui,sans-serif;color:#6b645a;margin-top:1px}
.vw-card p{margin:0 0 8px}
.vw-card .vw-note{font-size:12.5px;color:#7a3a06;background:#fdecd6;border-radius:8px;padding:5px 8px;margin:-2px 0 8px}
.vw-bar{height:3px;border-radius:2px;background:#ecdfcc;overflow:hidden;margin:0 0 8px}.vw-bar i{display:block;height:100%;width:0;background:#b9560c;transition:width .25s linear}
.vw-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.vw-row .vw-n{font-size:12px;color:#7b746a;margin-right:auto}
.vw-card button{font:inherit;font-size:13.5px;cursor:pointer;border-radius:999px;padding:6px 12px;border:1px solid #d9d2c6;background:#fff;color:#1d1a16;font-weight:600;line-height:1.2}
.vw-card button.pri{background:#b9560c;border-color:#b9560c;color:#fff}
.vw-card button:focus-visible{outline:2px solid #0e5a61;outline-offset:2px}
.vw-card .vw-tl{position:absolute;top:8px;right:8px;display:flex;gap:2px}
.vw-card .vw-tl button{border:0;background:none;padding:4px 7px;font-size:17px;color:#7b746a}
.vw-card .vw-tl button[aria-pressed="true"]{color:#b9560c}
.vw-card.paused .vw-k::after{content:" · થોભાવ્યું · paused";color:#7b746a}
@media (max-width:760px){.vw-card{left:10px!important;right:10px;width:auto;bottom:calc(10px + env(safe-area-inset-bottom,0px))!important;top:auto!important}.vw-card h3{font-size:16.5px}.vw-card p{font-size:13.5px}}
@media (prefers-color-scheme:dark){.vw-card{background:#1d2427;color:#ece8df}.vw-card h3{color:#ffb06a}.vw-card h3 small{color:#a9a294}.vw-card button{background:#273035;border-color:#3a464b;color:#ece8df}.vw-card button.pri{background:#b9560c;color:#fff}.vw-bar{background:#33403f}.vw-card .vw-note{background:#3a2615;color:#ffcf9e}}
@media (prefers-reduced-motion:reduce){.vw-ptr,.vw-ring,.vw-card{transition:none}.vw-ring.on{animation:none}.vw-rip{animation-duration:.01s}}
html.vw-on .spt-pill{display:none}
`;

/* ---------- state ---------- */
let on=false,i=0,gen=0,paused=false,looping=false,cur=null,ptr=null,ring=null,card=null,ringEl=null,raf=0,saved=null,
    voice=(()=>{try{return localStorage.getItem(VKEY)==="1"}catch(e){return false}})(),utt=null,holdT={left:0,all:1};

/* waits that stop when the visitor presses Pause, and end when they press Next, Back or Stop */
function sleep(ms){const g=gen;return new Promise((res,rej)=>{let left=ms,last=performance.now();
  const tick=()=>{if(g!==gen||!on)return rej(ABORT);const now=performance.now();if(!paused)left-=now-last;last=now;if(left<=0)return res();setTimeout(tick,Math.min(80,left))};tick()})}
async function until(fn,max){const t0=performance.now();while(performance.now()-t0<max){let ok=false;try{ok=!!fn()}catch(e){}if(ok)return true;await sleep(150)}return false}

const vis=s=>{const el=typeof s==="string"?$(s):s;if(!el)return false;const r=el.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(el).visibility!=="hidden"};
const cardBox=()=>card?card.getBoundingClientRect():{top:innerHeight,bottom:innerHeight,left:0,right:0,height:0};
/* bring an element into view, clear of the card */
async function show(s){const el=typeof s==="string"?$(s):s;if(!el)return;ringEl=el;const r=el.getBoundingClientRect(),cb=cardBox();
  const room=phone()?innerHeight-cb.height-20:innerHeight;
  if(r.top<64||r.bottom>room-8){const big=r.height>room*.8;const y=scrollY+r.top-(big?64:Math.max(64,(room-r.height)/2));
    scrollTo({top:Math.max(0,y),behavior:RM()?"auto":"smooth"});await sleep(RM()?60:650)}
  place()}
async function top(){ringEl=null;if(scrollY>10){scrollTo({top:0,behavior:RM()?"auto":"smooth"});await sleep(RM()?60:600)}}
/* glide the pointer to an element and press it */
async function tapEl(el,o){o=o||{};if(!el)return;if(!o.quiet)await show(el);else el.scrollIntoView({block:"nearest"});
  const r=el.getBoundingClientRect();const x=r.left+Math.min(r.width/2,r.width-6),y=r.top+Math.min(r.height/2,r.height-4);
  if(!o.quiet){ptr.classList.add("on");ptr.style.transform=`translate(${x-5}px,${y-3}px)`;await sleep(RM()||o.fast?80:760);
    ptr.classList.add("press");const rp=document.createElement("div");rp.className="vw-rip";rp.style.left=x+"px";rp.style.top=y+"px";document.body.appendChild(rp);setTimeout(()=>rp.remove(),800);await sleep(140);ptr.classList.remove("press")}
  if(!o.noclick)el.click();if(!o.quiet)await sleep(250)}
async function tap(s,o){const el=$(s);if(!el)return;await tapEl(el,o)}
async function hoverEl(el){const r=el.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;ptr.classList.add("on");ptr.style.transform=`translate(${x-5}px,${y-3}px)`;
  await sleep(RM()?80:800);el.dispatchEvent(new PointerEvent("pointerover",{bubbles:true,pointerType:"mouse",clientX:x,clientY:y}));}
async function slide(s,to){const el=$(s);if(!el)return;await show(el.closest(".years")||el);const r=el.getBoundingClientRect();const a=+el.value,mn=+el.min,mx=+el.max;
  const px=v=>r.left+8+(r.width-16)*(v-mn)/(mx-mn);ptr.classList.add("on");ptr.style.transform=`translate(${px(a)-5}px,${r.top+r.height/2-3}px)`;await sleep(RM()?60:700);
  const n=Math.max(1,Math.abs(to-a));for(let k=1;k<=n;k++){const v=Math.round(a+(to-a)*k/n);el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));
    ptr.style.transition="none";ptr.style.transform=`translate(${px(v)-5}px,${r.top+r.height/2-3}px)`;await sleep(RM()?0:Math.max(25,900/n))}
  ptr.style.transition="";await sleep(200)}
async function pick(s,v){const el=$(s);if(!el)return;await tapEl(el,{noclick:1});el.value=v;el.dispatchEvent(new Event("change",{bubbles:true}));await sleep(300)}
async function type(s,str){let el=$(s);if(!el)return;await tapEl(el);el.value="";for(const ch of str){el=$(s);if(!el)return;el.value+=ch;el.dispatchEvent(new Event("input",{bubbles:true}));await sleep(RM()?0:130)}}
const pinFor=en=>[...document.querySelectorAll("#gPins .pin")].find(c=>(c.getAttribute("aria-label")||"").includes(" · "+en)&&c.style.display!=="none");
const playing=()=>{const s=$("#playBtn span");return !!s&&/^Stop/.test(s.textContent)};
async function stopPlay(){if(playing()){const b=$("#playBtn");if(b)b.click();await sleep(150).catch(()=>{})}}
function stopPlayNow(){if(playing()){const b=$("#playBtn");if(b)b.click()}}

/* ---------- ring, card, voice ---------- */
function place(){if(!on)return;if(ringEl&&!ringEl.isConnected){const f=S[i]&&S[i].sel&&$(S[i].sel);ringEl=f&&vis(f)?f:null}const el=ringEl;
  if(el&&vis(el)){const r=el.getBoundingClientRect(),p=5;const x=Math.max(2,r.left-p),y=Math.max(2,r.top-p),w=Math.min(innerWidth-4,r.right+p)-x,h=Math.min(innerHeight-4,r.bottom+p)-y;
    if(h>8&&w>8&&y<innerHeight&&y+h>0){Object.assign(ring.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"});ring.classList.add("on")}else ring.classList.remove("on")}
  else ring.classList.remove("on");
  if(!phone()&&card){/* the corner of the screen that covers least of what is lit */
    const cw=card.offsetWidth,ch=card.offsetHeight,W=innerWidth,H=innerHeight,m=14;const t=el&&vis(el)?el.getBoundingClientRect():null;
    const spots=[[m,H-ch-m],[W-cw-m,H-ch-m],[W-cw-m,74],[m,74]];let best=spots[0],bo=1e12;
    for(const [x,y] of spots){const o=t?Math.max(0,Math.min(x+cw,t.right)-Math.max(x,t.left))*Math.max(0,Math.min(y+ch,t.bottom)-Math.max(y,t.top)):0;if(o<bo-1){bo=o;best=[x,y]}}
    if(!t||!el){best=[Math.max(m,(W-cw)/2),Math.max(74,(H-ch)/2)]}
    card.style.left=best[0]+"px";card.style.top=best[1]+"px"}}
function frame(){place();raf=requestAnimationFrame(frame)}
function speak(t){if(!voice||!("speechSynthesis" in window))return Promise.resolve();try{speechSynthesis.cancel()}catch(e){}
  return new Promise(res=>{const u=new SpeechSynthesisUtterance(t);const vs=speechSynthesis.getVoices();u.voice=vs.find(v=>/en-IN/i.test(v.lang))||vs.find(v=>/^en/i.test(v.lang))||null;u.lang=u.voice?u.voice.lang:"en-IN";u.rate=1;
    u.onend=u.onerror=()=>res();utt=u;speechSynthesis.speak(u);setTimeout(res,30000)})}
function note(t){const n=card&&card.querySelector(".vw-note");if(n){n.textContent=t;n.hidden=false}}
function draw(s){const n=S.length;
  card.innerHTML=`<div class="vw-tl"><button type="button" data-b="voice" aria-pressed="${voice}" title="Read each step aloud" aria-label="Read aloud">${voice?"🔊":"🔈"}</button><button type="button" data-b="stop" title="Stop the walkthrough (Esc)" aria-label="Stop the walkthrough">×</button></div>
   <p class="vw-k">વિચરણ નકશો · walkthrough</p><div class="vw-bar" aria-hidden="true"><i style="width:${Math.round(i/(n-1)*100)}%"></i></div>
   <h3 id="vw-h"><span lang="gu">${esc(s.gu)}</span><small>${esc(s.en)}</small></h3><p>${esc(s.tx)}</p><p class="vw-note" hidden></p>
   <div class="vw-row"><span class="vw-n">${i+1} / ${n}</span>${s.end?`<button type="button" data-b="again">↺ Watch again</button><button type="button" class="pri" data-b="stop">Close · બંધ</button>`:
   `<button type="button" data-b="back" ${i?"":"disabled"} title="Back (←)">⏮ Back</button><button type="button" data-b="pause" title="Pause (Space)">${paused?"▶ Resume":"⏸ Pause"}</button><button type="button" class="pri" data-b="next" title="Next (→)">Next ⏭</button>`}</div>`;
  card.setAttribute("aria-labelledby","vw-h");card.classList.toggle("paused",paused)}
function onCard(e){const b=e.target.closest("[data-b]");if(!b)return;const k=b.dataset.b;
  if(k==="stop")stop();else if(k==="next")jump(i+1);else if(k==="back")jump(i-1);else if(k==="again"){jump(1)}
  else if(k==="pause")setPause(!paused);
  else if(k==="voice"){voice=!voice;try{localStorage.setItem(VKEY,voice?"1":"0")}catch(e){}if(!voice)try{speechSynthesis.cancel()}catch(e){}else speak(S[i].tx);draw(S[i])}}
function setPause(p){paused=p;if("speechSynthesis" in window)try{p?speechSynthesis.pause():speechSynthesis.resume()}catch(e){}if(card){const b=card.querySelector('[data-b="pause"]');if(b)b.textContent=p?"▶ Resume":"⏸ Pause";card.classList.toggle("paused",p)}}
function keys(e){if(!on||e.target&&e.target.closest&&e.target.closest("input,textarea,select")&&!card.contains(e.target))return;
  if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();stop()}
  else if(e.key==="ArrowRight"){e.preventDefault();e.stopImmediatePropagation();jump(i+1)}
  else if(e.key==="ArrowLeft"){e.preventDefault();e.stopImmediatePropagation();jump(i-1)}
  else if(e.key===" "&&!(e.target&&e.target.closest&&e.target.closest("button,a"))){e.preventDefault();setPause(!paused)}}
/* if the visitor clicks the page themselves, the walkthrough pauses so it does not fight them */
function userClick(e){if(!on||!e.isTrusted||card.contains(e.target))return;if(!paused&&!S[i].end)setPause(true)}

/* ---------- running ---------- */
async function runStep(s){if(card)draw(s);ringEl=s.sel&&$(s.sel)&&vis(s.sel)?$(s.sel):null;
  const talk=speak(s.tx);
  if(s.act)await s.act();
  if(s.sel&&$(s.sel)&&vis(s.sel)&&!ringEl)ringEl=$(s.sel);
  if(s.end){ptr.classList.remove("on");return "end"}
  await sleep(s.hold||3500);
  if(voice){await Promise.race([talk,sleep(25000)])}
  if(s.after)await s.after()}
async function loop(){if(looping)return;looping=true;
  try{while(on&&i<S.length){const g=gen;let r;try{r=await runStep(S[i])}catch(e){if(e!==ABORT){console.warn("walkthrough step",i,e);if(g===gen)i++}continue}
    if(g!==gen)continue;if(r==="end")break;i++}}
  finally{looping=false}}
function jump(k){if(!on)return;k=Math.max(0,Math.min(S.length-1,k));const leaving=S[i];gen++;try{speechSynthesis.cancel()}catch(e){}
  stopPlayNow();const ss=$("#ssbox");if(ss&&!ss.hidden)ss.hidden=true;if(leaving&&leaving.sel==="#map"){const svg=$("#map");if(svg)svg.dispatchEvent(new PointerEvent("pointerleave",{pointerType:"mouse"}))}
  i=k;setPause(false);loop()}

function snapshot(){const tv=$('#tvs .tvb[aria-checked="true"]');return {tv:tv&&tv.dataset.k,speed:$("#speed")&&$("#speed").value,y:scrollY}}
async function restore(){if(!saved)return;stopPlayNow();
  const ss=$("#ssbox");if(ss&&!ss.hidden)ss.hidden=true;
  if($('#vvbar [data-m="3d"][aria-checked="true"]')){const b=$('#vvbar [data-m="2d"]');if(b)b.click()}
  if(saved.speed&&$("#speed")){$("#speed").value=saved.speed;$("#speed").dispatchEvent(new Event("change",{bubbles:true}))}
  if(saved.tv){const b=$(`#tvs .tvb[data-k="${saved.tv}"]`);if(b&&b.getAttribute("aria-checked")!=="true")b.click()}
  if(window.spNav&&spNav.home)spNav.home();
  const x=$("#sheet .x");if(x&&$("#sheet.on"))x.click()}

function build(){if(!$("#vw-css")){const st=document.createElement("style");st.id="vw-css";st.textContent=CSS;document.head.appendChild(st)}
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

function start(at){if(on){jump(at||0);return}
  const t=document.querySelector(".spt-card .spt-x");if(t)t.click(); // the site tour gives way
  on=true;paused=false;i=Math.max(0,Math.min(S.length-1,at||0));saved=snapshot();build();loop()}
function stop(){if(!on)return;gen++;try{speechSynthesis.cancel()}catch(e){}const s=saved;on=false;
  restore().catch(()=>{});teardown();saved=null;
  try{if(location.hash==="#walk")history.replaceState(null,"",location.pathname+location.search)}catch(e){}
  const b=$("#vwBtn");if(b)b.focus({preventScroll:true})}

/* the start button, next to Play the journey */
function addButton(){const play=$(".play #playBtn");if(!play||$("#vwBtn"))return;
  if(!$("#vw-css")){const st=document.createElement("style");st.id="vw-css";st.textContent=CSS;document.head.appendChild(st)}
  const b=document.createElement("button");b.type="button";b.className="btn vw-btn";b.id="vwBtn";
  b.title="Watch a walkthrough: it presses every button for you and shows what each one does";
  b.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg><span>Walkthrough · <span lang="gu">જુઓ કેમ વાપરવું</span></span>';
  b.onclick=()=>start(0);play.insertAdjacentElement("afterend",b)}

/* the same button in the floating tool dock (site/rd3.js builds the dock; no data-act, so the dock leaves it alone) */
const FILM='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10 9.2l5 2.8-5 2.8z" fill="currentColor"/><path d="M3 9h2M3 15h2M19 9h2M19 15h2"/></svg>';
function addDock(n){const dock=document.querySelector(".rd-dock");
  if(!dock){if(n<60)setTimeout(()=>addDock(n+1),200);return}
  if(dock.querySelector(".vw-dock"))return;
  const b=document.createElement("button");b.type="button";b.className="vw-dock";b.innerHTML=FILM;
  const lbl="Walkthrough · જુઓ કેમ વાપરવું";b.setAttribute("aria-label",lbl);b.dataset.tip=lbl;
  b.onclick=e=>{e.stopPropagation();document.documentElement.classList.remove("spg-more");start(0)};
  dock.insertBefore(b,dock.firstChild);
  new MutationObserver(()=>{if(!document.querySelector(".rd-dock .vw-dock"))addDock(0)}).observe(document.body,{childList:true})}

window.VWalk={start,stop,steps:S};
function boot(){addButton();addDock(0);if(/^#walk$/.test(location.hash))setTimeout(()=>start(0),900)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
