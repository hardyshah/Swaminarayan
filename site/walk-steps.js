/* Steps for the self-playing walkthrough (site/walk.js loads this file when a walkthrough starts).
   SPWalkSteps.forPage(key, W) returns {name, steps, save, restore, halt} for a page; key = path below the site root
   ("" home, "vicharan/", "audio.html" ...). Pages without their own list get a tour of their sections (h2).
   Every page ends with the tool dock demonstration (DOCK) and a closing card.
   A step: {sel, gu, en, tx, act(W), hold ms, after(W), leave(W)}. W = the helpers in walk.js: tap, show, type, pick,
   slide, hoverEl, sleep, until, note, key, ring, ptrOff, $, vis, phone. Only the page's own buttons are pressed;
   nothing that saves data, signs in, uploads or shares is pressed. */
(function(){
"use strict";
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const txt=e=>(e&&(e.innerText||e.textContent)||"").replace(/\s+/g," ").trim();
const cut=(t,n)=>t.length>n?t.slice(0,n-1).replace(/\s+\S*$/,"")+"…":t;
const WELCOME=name=>({gu:"જય સ્વામિનારાયણ!",en:"Welcome · "+name,hold:4800,
  tx:"Sit back and watch. This walkthrough presses the buttons for you and shows what each one does. You do not need to click anything. Pause, go back or skip at any time.",
  act:async W=>{await W.top()}});

/* ---------- any page: one step per section heading ---------- */
function sections(W,skip,max){const out=[];let k=0;
  const hs=$$("main h2, h2").filter((h,j,a)=>a.indexOf(h)===j&&W.vis(h)&&!h.closest(".rd-dock,.r27-dock,.r27-panel,.rd-cmd,.sp-tm,.porto-pan,.vw-card,nav,footer,[hidden]")&&!(skip||[]).some(s=>h.closest(s)));
  for(const h of hs){if(out.length>=(max||8))break;const id="s"+(k++);h.setAttribute("data-vw-s",id);
    const lines=(h.innerText||"").split("\n").map(x=>x.trim()).filter(Boolean);
    let gu=(lines[0]||txt(h)).replace(/^\d+\s+/,""),en=lines.slice(1).join(" ")||"";if(/^\d+$/.test((lines[0]||"").trim())){gu=lines[1]||gu;en=lines.slice(2).join(" ")}
    if(!en){const g=(gu.match(/[\u0A80-\u0AFF][\u0A80-\u0AFF\s·,.\-]*/g)||[]).join(" ").trim(),e=gu.replace(/[\u0A80-\u0AFF][\u0A80-\u0AFF\s·,.\-]*/g," ").replace(/\s+/g," ").trim();if(g&&e){gu=g;en=e}}
    let p=null;for(let e=h.nextElementSibling,n=0;e&&n<4;e=e.nextElementSibling,n++){if(/^H[12]$/.test(e.tagName))break;const q=e.matches("p")?e:e.querySelector("p");if(q&&txt(q).length>25){p=q;break}}
    if(!p){const box=h.closest("section,article");if(box){const q=[...box.querySelectorAll("p")].find(x=>txt(x).length>25);if(q)p=q}}
    const tx=p?cut(txt(p),230):`This part of the page: ${en||gu}.`;
    const G=/[\u0A80-\u0AFF]/;if(en&&!G.test(gu)&&G.test(en)){const t=gu;gu=en;en=t}else if(!en&&!G.test(gu)){en=gu;gu="આ વિભાગ"}
    gu=gu.replace(/[\s·|:–-]+$/,"");en=en.replace(/^[\s·|:–-]+|[\s·|:–-]+$/g,"");
    out.push({sel:`[data-vw-s="${id}"]`,gu:cut(gu,48),en:cut(en||"This section",60),tx,hold:Math.min(7000,2600+tx.length*18),
      act:async W=>{const box=h.closest("section,article")||h;await W.show(box.getBoundingClientRect().height<innerHeight*.9?box:h);W.ring(h)}})}
  return out}

/* ---------- the tool dock, on every page ---------- */
const more=on=>{if(matchMedia("(max-width:760px)").matches)document.documentElement.classList.toggle("spg-more",!!on)};
const dk=a=>`.rd-dock [data-act="${a}"]`;
const DOCK=[
 {sel:".rd-dock",gu:"સાધન પટ્ટી",en:"The tool dock",hold:4200,
  tx:"These round buttons are on every page of the site: search, read aloud, language, sound and display. On a phone they are under the Tools tab. Watch each one.",
  act:async W=>{more(true);await W.sleep(300);await W.show(".rd-dock")}},
 {sel:dk("search"),gu:"શોધો",en:"Search the whole site",hold:3600,
  tx:"Search finds any page, Vachanamrut, place, word, kirtan or book. Here it looks for Gadhada. On a computer, Ctrl+K or / opens it too.",
  act:async W=>{more(true);await W.tap(dk("search"));await W.until(()=>$(".rd-cmd input"),3000);await W.sleep(400);await W.type(".rd-cmd input","Gadhada")},
  after:async W=>{closeCmd()},leave:()=>closeCmd()},
 {sel:dk("listen"),gu:"સાંભળો",en:"Read the page aloud",hold:5200,
  tx:"Listen reads this page aloud, part by part, and lights the line it is reading. Press it again to stop.",
  act:async W=>{more(true);await W.tap(dk("listen"))},
  after:async W=>{stopListen()},leave:()=>stopListen()},
 {sel:dk("lang"),gu:"ભાષા",en:"Language",hold:1200,
  tx:"Language cycles the page: Gujarati and English together, Gujarati only, English only, Hindi menus, and back to both.",
  act:async W=>{more(true);for(let k=0;k<4;k++){await W.tap(dk("lang"),{fast:k>0});await W.sleep(1700)}}},
 {sel:dk("display"),gu:"દેખાવ",en:"Display and colours",hold:5200,
  tx:"Display opens the colour themes, light or dark, bigger text, sepia or darshan reading mode, high contrast, and pause motion.",
  act:async W=>{more(true);await W.tap(dk("display"));await W.sleep(500);if($(".sp-tm"))W.ring(".sp-tm")},
  after:async W=>{closeDisplay()},leave:()=>closeDisplay()},
 {sel:".porto-fab",gu:"PORTO સહાયક",en:"PORTO, your helper",hold:5000,
  tx:"PORTO answers in Gujarati, Hindi or English, typed or spoken: “read Gadhada pratham 1”, “find akshardham”. Alt+P on a computer.",
  act:async W=>{more(false);if(!W.vis(".porto-fab"))return;await W.tap(".porto-fab");await W.sleep(400);const p=$(".porto-pan");if(p&&W.vis(p))W.ring(p)},
  after:async W=>{closePorto()},leave:()=>closePorto()}
];
/* claude.ai pages carry the rd27 dock (Listen + Aa) instead: window.SP_WALK_DOCK=".r27-dock" */
const R27=()=>/r27/.test(window.SP_WALK_DOCK||"");
const r27L='.r27-dock button[aria-pressed]',r27A='.r27-dock button[aria-controls="r27-panel"]';
const DOCK27=[
 {sel:".r27-dock",gu:"વાંચન સાધનો",en:"Reading tools",hold:4000,
  tx:"These buttons at the bottom left are on every page: read aloud, and text size with reading modes. Watch each one.",
  act:async W=>{await W.show(".r27-dock")}},
 {sel:r27L,gu:"સાંભળો",en:"Read the page aloud",hold:5200,
  tx:"Listen reads this page aloud, part by part. Press it again to stop.",
  act:async W=>{await W.tap(r27L)},after:async W=>{stop27()},leave:()=>stop27()},
 {sel:r27A,gu:"જોવું અને વાંચવું",en:"Seeing and reading",hold:5600,
  tx:"Aa opens text size, sepia or darshan reading mode, high contrast and pause motion. Your choice is kept for next time.",
  act:async W=>{await W.tap(r27A);await W.sleep(500);const p=$("#r27-panel");if(p&&W.vis(p))W.ring(p)},
  after:async W=>{close27()},leave:()=>close27()}];
DOCK27.push({sel:".sp-lb",gu:"ભાષા · અવાજ · રંગ",en:"Language, sound and colours",hold:5200,
  tx:"These round buttons on the right switch the page language (Gujarati with English, Gujarati only, English only), turn sound on or off, and choose a colour theme.",
  act:async W=>{await W.show(".sp-lb");W.ring(".sp-lb")}});
function stop27(){const b=$(r27L);if(b&&b.getAttribute("aria-pressed")==="true")b.click()}
function close27(){const b=$(r27A);if(b&&b.getAttribute("aria-expanded")==="true")b.click()}
function closeCmd(){if(window.SPRD3&&SPRD3.close)try{SPRD3.close()}catch(e){}const c=$(".rd-cmd");if(c)c.remove()}
function stopListen(){const b=$(dk("listen"));if(b&&b.getAttribute("aria-pressed")==="true")b.click()}
function closeDisplay(){const b=$(dk("display"));if($(".sp-tm")){if(b&&b.getAttribute("aria-expanded")==="true")b.click();else $(".sp-tm").remove()}}
function closePorto(){if(window.PORTO&&PORTO.close)try{PORTO.close()}catch(e){}}
const langNow=()=>{let ui="";try{ui=localStorage.getItem("rd-ui")||""}catch(e){}return (document.documentElement.getAttribute("data-sp-lang")||"both")+"|"+ui};
function dockSave(){return {lang:langNow(),more:document.documentElement.classList.contains("spg-more")}}
function dockRestore(s){if(R27()){stop27();close27();return}closeCmd();stopListen();closeDisplay();closePorto();
  if(s){for(let k=0;k<4&&langNow()!==s.lang;k++){const b=$(dk("lang"));if(!b)break;b.click()}
    document.documentElement.classList.toggle("spg-more",!!s.more)}}

/* ---------- the pages ---------- */
const P={};

P[""]={name:"Today · આજ",steps:W=>[
 {sel:"#aaj",gu:"આજનો સત્સંગ",en:"Today's satsang",hold:5200,
  tx:"Start here every day: darshan, the Vachanamrut of the day, today in Shriji Maharaj's life and your niyam, about five minutes.",
  act:async W=>{await W.show("#aaj")}},
 {sel:"#aaj-vod",gu:"આજનું વચનામૃત",en:"Vachanamrut of the day",hold:5600,
  tx:"Everyone reads the same Vachanamrut today. Read it, think about the question under it, then Mark as read. Share sends it to family as a picture.",
  act:async W=>{await W.show("#aaj-vod")}},
 {sel:"#aaj-niyam",gu:"મારા નિયમ",en:"My niyam today",hold:5000,
  tx:"Tick puja, mala and Shikshapatri as you do them. Each day you tick keeps your streak going. It is saved on this device, no account needed.",
  act:async W=>{await W.show("#aaj-niyam")}},
 {sel:"#clocks",gu:"ઘડી અને પંચાંગ",en:"Vedic clock and panchang",hold:6000,
  tx:"The Vedic clock shows ghadi and pal since sunrise next to the clock time, with today's tithi, nakshatra and choghadiya. Use my location makes it exact for your town.",
  act:async W=>{await W.show("#clocks")}},
 {sel:"#history",gu:"ઇતિહાસમાં આજ",en:"Today in history",hold:3600,
  tx:"What Shri Hari did on this day. The arrows go to the next and previous day, and Today comes back.",
  act:async W=>{await W.show("#history");await W.tap("#history #next");await W.sleep(1400);await W.tap("#history #prev");await W.sleep(900);await W.tap("#history #today")}},
 ...sections(W,["#aaj","#history","#clocks"],4)]};

P["me.html"]={name:"My Satsang · મારો સત્સંગ",steps:W=>[
 {sel:'[data-w="hero"]',gu:"મારો સત્સંગ",en:"My Satsang",hold:5000,tx:"Your own page: satsang score, level from બીજ Seed to કલ્પવૃક્ષ Kalpavruksh, and your streak.",act:async W=>{await W.show('[data-w="hero"]')}},
 {sel:'[data-w="tracker"]',gu:"આજની નોંધ",en:"Today's tracker",hold:5600,tx:"Count puja, mala, Vachanamrut, Shikshapatri, mandir darshan and sabha with ＋. Change the date to fill in a missed day.",act:async W=>{await W.show('[data-w="tracker"]')}},
 {sel:"#edit",gu:"ગોઠવણ",en:"Customise the layout",hold:4200,tx:"Move, resize or hide the parts of this page so it shows what matters to you.",act:async W=>{await W.show("#edit")}},
 ...sections(W,['[data-w="hero"]','[data-w="tracker"]'],4)]};

P["vachanamrut-concordance/"]={name:"Vachanamrut · વચનામૃત",steps:W=>[
 {sel:".rp-btn.primary",gu:"વાંચો",en:"Read the Vachanamrut",hold:4600,tx:"All 273 Vachanamruts in Gujarati. Start reading opens where you stopped last time, and can read aloud or play the video katha.",act:async W=>{await W.show(".rp-btn.primary")}},
 {sel:"#nav",gu:"વિભાગ",en:"Index, Nondh, Library",hold:4600,tx:"Index finds a Vachanamrut by place and date. Nondh lists topics. Library and E-books hold the other granths.",act:async W=>{await W.show("#nav")}},
 {sel:"#bigq",gu:"શબ્દ શોધો",en:"Search a word",hold:3000,tx:"Every word of the Vachanamrut is indexed. Type a word, here અક્ષર (akshar), and press Search.",
  act:async W=>{await W.type("#bigq","akshar");const b=$("#bigq").closest("form,div").querySelector("button");if(b)await W.tap(b);else await W.type("#bigq","akshar",{enter:1});await W.sleep(1200)}},
 {sel:"[data-f]",gu:"રૂપો",en:"Spellings and forms",hold:5000,tx:"The word's spellings and forms with how often each is used. Press one to see only that form.",
  act:async W=>{const c=$("button.chip[data-f]");if(!c)return;await W.show(c.parentElement);await W.tap(c)}},
 {sel:"h2",gu:"ક્યાં આવે છે",en:"Where it occurs",hold:5200,tx:"Every place the word is spoken, with the line around it and a link to read that Vachanamrut.",
  act:async W=>{const h=$$("h2").find(x=>/Where it occurs/.test(txt(x)));if(h){await W.show(h);W.ring(h.parentElement)}}}],
 restore:async()=>{const q=$("#bigq");if(q){q.value="";q.dispatchEvent(new Event("input",{bubbles:true}))}try{history.replaceState(null,"",location.pathname)}catch(e){}scrollTo(0,0)}};

P["kaal-patrak/"]={name:"Kaal Patrak · કાળ પત્રક",steps:W=>[
 {sel:"#kc",gu:"કાળ પત્રક",en:"Kaal Patrak",hold:5000,tx:"Shriji Maharaj's life on a calendar, day by day, with the book's own words below. Scroll or pinch to zoom; drag to move.",act:async W=>{await W.show("#kc")}},
 {sel:'[data-kc="life"]',gu:"શ્રીહરિ",en:"His lifetime",hold:3600,tx:"શ્રીહરિ zooms the calendar to his whole life, 1781 to 1830.",act:async W=>{await W.tap('[data-kc="life"]');await W.sleep(900);await W.show("#kc")}},
 {sel:'[data-kc="in"]',gu:"નજીક",en:"Zoom in and out",hold:2400,tx:"Plus and minus zoom from centuries down to single days.",act:async W=>{await W.tap('[data-kc="in"]');await W.sleep(1200);await W.tap('[data-kc="in"]');await W.sleep(1200);await W.tap('[data-kc="out"]')}},
 {sel:'[data-kc="yatra"]',gu:"દર્શન યાત્રા",en:"Darshan yatra",hold:11000,tx:"Darshan yatra: the calendar travels through his life by itself, stopping at each event. Press it again to stop.",
  act:async W=>{await W.tap('[data-kc="yatra"]');await W.sleep(500);await W.show("#kc")},after:async W=>{yatraOff()},leave:()=>yatraOff()},
 {sel:"#layers",gu:"સ્તર",en:"Layers",hold:2600,tx:"Layers turn parts of the calendar on or off: the book, life events, Vachanamrut, world and India history. Life events is switched off and on again here.",
  act:async W=>{const c=$('#layers [data-l="life"]')||$('[data-l="life"]');if(!c)return;await W.tap(c);await W.sleep(1600);await W.tap(c)}},
 {sel:"#nd",gu:"આગલો દિવસ",en:"Day by day",hold:3000,tx:"Previous day and Next day step through the book one day at a time.",act:async W=>{await W.tap("#nd");await W.sleep(1300);await W.tap("#pd")}}],
 halt:()=>yatraOff(),restore:async()=>{yatraOff();const a=$('[data-kc="life"]');if(a)a.click();scrollTo(0,0)}};
function yatraOff(){const b=$('[data-kc="yatra"]');if(b&&(b.getAttribute("aria-pressed")==="true"||/stop|■|⏸/i.test(txt(b))))b.click()}

P["vicharan/"]={name:"Vicharan map · વિચરણ",
 save:()=>{const tv=$('#tvs .tvb[aria-checked="true"]');return {tv:tv&&tv.dataset.k,speed:$("#speed")&&$("#speed").value}},
 halt:()=>{vStop();const ss=$("#ssbox");if(ss&&!ss.hidden)ss.hidden=true;const svg=$("#map");if(svg)svg.dispatchEvent(new PointerEvent("pointerleave",{pointerType:"mouse"}))},
 restore:async s=>{vStop();if($('#vvbar [data-m="3d"][aria-checked="true"]')){const b=$('#vvbar [data-m="2d"]');if(b)b.click()}
   if(s&&s.speed&&$("#speed")){$("#speed").value=s.speed;$("#speed").dispatchEvent(new Event("change",{bubbles:true}))}
   if(s&&s.tv){const b=$(`#tvs .tvb[data-k="${s.tv}"]`);if(b&&b.getAttribute("aria-checked")!=="true")b.click()}
   if(window.spNav&&spNav.home)spNav.home();const x=$("#sheet .x");if(x&&$("#sheet.on"))x.click()},
 steps:W=>{const {vis,sleep,until,show,top,tap,tapEl,hoverEl,slide,pick,type,note}=W;
  const stopPlay=async()=>{vStop();await sleep(150).catch(()=>{})};
  const pinFor=en=>$$("#gPins .pin").find(c=>(c.getAttribute("aria-label")||"").includes(" · "+en)&&c.style.display!=="none");
  return [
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
  act:async()=>{if(!$("#pbody a[data-ss]"))return;await tap("#pbody a[data-ss]");W.ring(null);W.ptrOff()},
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
  act:async()=>{await show("#msstrip");const b=document.querySelectorAll("#msstrip .msc")[5]||$("#msstrip .msc");if(b){await tapEl(b);await sleep(900);await show("#mapbox")}}}
  ]}};
const vPlaying=()=>{const s=$("#playBtn span");return !!s&&/^Stop/.test(s.textContent)};
function vStop(){if(vPlaying()){const b=$("#playBtn");if(b)b.click()}}

P["vachanamrut-concordance/live.html"]={name:"Live darshan · દર્શન",steps:W=>[
 {sel:"#temple",gu:"મંદિર",en:"Choose a mandir",hold:3600,tx:"Today's darshan from the mandirs. Pick a mandir here: Bhuj is chosen, then back.",
  act:async W=>{const s=$("#temple");if(!s)return;const was=s.value;const o=[...s.options].find(x=>x.value!==was);if(o){await W.pick("#temple",o.value);await W.sleep(2200);await W.pick("#temple",was)}}},
 {sel:"#dprev",gu:"તારીખ",en:"Other days",hold:3000,tx:"The arrows step to the previous and next day's darshan.",act:async W=>{await W.tap("#dprev");await W.sleep(1600);await W.tap("#dnext")}},
 {sel:'[data-k="shayan"]',gu:"વડતાલ દર્શન",en:"Vadtal darshan",hold:3600,tx:"Vadtal's shangar and shayan darshan, and its live video, straight from the mandir's own website.",
  act:async W=>{await W.tap('[data-k="shayan"]');await W.sleep(1800);await W.tap('[data-k="shangar"]')}},
 ...sections(W,["#vt-h"],3)]};

P["audio.html"]={name:"Bhajan and Kirtan · કીર્તન",steps:W=>[
 {sel:"#q",gu:"શોધો",en:"Find a kirtan",hold:3600,tx:"Over 7,000 bhajans, kirtans, dhun and katha. Search by title, album or singer, in Gujarati or English: here, dhun.",
  act:async W=>{await W.type("#q","dhun");await W.sleep(1500);await W.type("#q","")}},
 {sel:"#grid .alb",gu:"આલ્બમ",en:"Open an album",hold:3600,tx:"Press an album to open its tracks. Play album plays it straight through.",act:async W=>{await W.tap("#grid .alb");await W.sleep(800)}},
 {sel:"#playall",gu:"સાંભળો",en:"Play album",hold:6000,tx:"The player stays at the bottom while you move around: back 10 seconds, pause, forward, speed, repeat and a sleep timer.",
  act:async W=>{if(!$("#playall"))return;await W.tap("#playall");await W.sleep(600);if($("#dkPP"))W.ring("#dkPP")},after:async()=>{aPause()},leave:()=>aPause()},
 {sel:"#dkMx",gu:"સંગીત",en:"Music details",hold:5000,tx:"Music details shows the track's raag and taal, and Music studio lets you play along or record.",act:async W=>{if($("#dkMx"))await W.tap("#dkMx")}},
 {sel:"#close",gu:"બંધ",en:"Back to the albums",hold:2600,tx:"Close goes back to all the albums.",act:async W=>{const x=$('#mx .x,.mx-x');if(x)x.click();if($("#close"))await W.tap("#close")}},
 {sel:"#mybhajans",gu:"મારા ભજન",en:"My bhajans",hold:4600,tx:"Record or upload your own bhajan. It stays private until you choose to share it.",act:async W=>{await W.show("#mybhajans")}}],
 halt:()=>aPause(),restore:async()=>{aPause();const c=$("#close");if(c&&W0.vis(c))c.click();scrollTo(0,0)}};
function aPause(){const a=$$("audio").find(x=>!x.paused);if(a)a.pause()}
const W0={vis:s=>{const e=typeof s==="string"?$(s):s;if(!e)return false;const r=e.getBoundingClientRect();return r.width>1&&r.height>1}};

P["play/"]={name:"Play · રમત",steps:W=>[
 {sel:'[data-go="kids-quiz"]',gu:"રમતો",en:"Games",hold:2600,tx:"Quizzes and games for children, teens and adults. Bal Quiz is opened here.",act:async W=>{await W.tap('[data-go="kids-quiz"]');await W.sleep(900)}},
 {sel:".opt",gu:"જવાબ",en:"Answer",hold:4600,tx:"Press an answer: it shows whether it is right and where the answer comes from. 🔊 reads the question aloud.",act:async W=>{const o=$(".opt");if(o)await W.tap(o)}},
 {sel:".back",gu:"પાછા",en:"Back to the games",hold:2600,tx:"Games goes back to the list.",act:async W=>{if($(".back"))await W.tap(".back")}},
 ...sections(W,[],3)],restore:async()=>{const b=$(".back");if(b&&W0.vis(b))b.click();scrollTo(0,0)}};

P["mindmap.html"]={name:"Sampraday mindmap",steps:W=>[
 {sel:"#q",gu:"શોધો",en:"Find a resource",hold:3600,tx:"The mindmap holds the original resources of the sampraday: granths, mandirs, acharyas, places. Type a word, here Gadhada, and the matching branches light up.",
  act:async W=>{await W.type("#q","Gadhada");await W.sleep(2200);await W.type("#q","")}},
 {sel:"#exp",gu:"બધું ખોલો",en:"Open all, close all",hold:2600,tx:"Open all spreads every branch; Close all folds them back.",act:async W=>{await W.tap("#exp");await W.sleep(2200);await W.tap("#col")}},
 {sel:"#zin",gu:"નજીકથી",en:"Zoom",hold:2400,tx:"Zoom in and out, and ⤢ fits the whole map on the screen.",act:async W=>{await W.tap("#zin");await W.sleep(1000);await W.tap("#zout");await W.sleep(800);await W.tap("#zfit")}},
 {sel:"#vList",gu:"રૂપરેખા",en:"Map or outline",hold:3600,tx:"Outline shows the same resources as a list with links; Map brings the drawing back.",act:async W=>{await W.tap("#vList");await W.sleep(2400);await W.tap("#vMap")}}],
 restore:async()=>{const m=$("#vMap");if(m)m.click();scrollTo(0,0)}};

P["studio.html"]={name:"Music studio",steps:W=>[
 {sel:"#q",gu:"ભજન",en:"1 · Choose a bhajan",hold:4200,tx:"Find a bhajan or album to sing along with, or choose No bhajan, just music.",act:async W=>{await W.show("#q")}},
 {sel:"#raag",gu:"સંગીત",en:"2 · Change the music",hold:4200,tx:"Choose the key (safed or kali), raag, taal and speed, and which instruments play: tanpura, harmonium, flute, tabla, dholak, manjira, kartal. Here the raag is changed.",
  act:async W=>{const s=$("#raag");if(!s)return;const was=s.value;const o=[...s.options].find(x=>x.value!==was);if(o){await W.pick("#raag",o.value);await W.sleep(1500);await W.pick("#raag",was)}}},
 {sel:"#mPlay",gu:"વગાડો",en:"Play the music",hold:6000,tx:"Play music starts the accompaniment; Stop ends it. Aroh and avroh and Pakad play the raag's notes.",
  act:async W=>{await W.tap("#mPlay")},after:async()=>{sStop()},leave:()=>sStop()},
 ...sections(W,[],4).slice(2)],halt:()=>sStop(),restore:async()=>{sStop();scrollTo(0,0)}};
function sStop(){const b=$("#mStop");if(b)b.click()}

P["murti-3d/"]={name:"Murti 3D",steps:W=>[
 {sel:'[data-m="ghanshyam"]',gu:"મૂર્તિ",en:"Choose a murti",hold:4200,tx:"Choose a murti: Gopinathji Maharaj of Gadhada, Ghanshyam Maharaj of Rangmahol, Harikrishna Maharaj of Vadtal. Drag the model to turn it.",
  act:async W=>{await W.tap('[data-m="ghanshyam"]');await W.sleep(2500);await W.tap('[data-m="gopinathji"]')}},
 ...sections(W,[],4)]};

/* claude.ai Dinacharya book (SP_WALK_PAGE="dinacharya"): pages are #pN */
const dGo=async(W,n)=>{const b=$(`main.book [data-go="${n}"]`);if(b){await W.tap(b);await W.sleep(700)}else{location.hash="p"+n;await W.sleep(700)}};
const dYear=y=>[...document.querySelectorAll("main.book .ycell")].find(b=>b.innerText.includes(String(y)));
P["dinacharya"]={name:"Dinacharya · દિનચર્યા",
 save:()=>location.hash,restore:async s=>{if(location.hash!==(s||"")){if(s)location.hash=s;else{const h=$("#home");if(h)h.click();else location.hash=""}}scrollTo(0,0)},
 steps:W=>[
 {sel:"main.book",gu:"દિનચર્યા ગ્રંથ",en:"A book of his life, day by day",hold:5200,
  tx:"Every recorded day of Shriji Maharaj's life, from his birth in Chhapaiya in 1781 to Gadhada in 1830, one page per day, with the tithi first.",
  act:async W=>{const h=$("#home");if(h)await W.tap(h);await W.sleep(500);await W.top()}},
 {sel:'main.book [data-go="1"]',gu:"અનુક્રમણિકા",en:"The contents",hold:5000,
  tx:"Open the contents: one box per samvat year, with his age and how many days are recorded that year.",
  act:async W=>{await dGo(W,1);await W.show("main.book .ycell")}},
 {sel:"main.book .ycell",gu:"એક વર્ષ",en:"Open a year",hold:5600,
  tx:"Each year opens with a summary page: what happened that year, its pictures, and a list of every recorded day. Here, 1826, the year of the Shikshapatri.",
  act:async W=>{const c=dYear(1826)||$("main.book .ycell");if(c){await W.show(c);await W.tap(c);await W.sleep(800)}await W.top()}},
 {sel:"main.book [data-go] .dt",gu:"એક દિવસ",en:"Open a day",hold:6400,
  tx:"Tap a day to read it: tithi, samvat and weekday, his age, the place, what he did through the day, and the source, such as the Vachanamrut of that day.",
  act:async W=>{const d=$("main.book [data-go] .dt");if(d){await W.show(d);await W.tap(d.closest("[data-go]"));await W.sleep(800)}await W.top()}},
 {sel:"#next",gu:"આગળ · પાછળ",en:"Turn the pages",hold:3800,
  tx:"Next and Prev turn one page at a time. On a computer the arrow keys do the same.",
  act:async W=>{await W.tap("#next");await W.sleep(1400);await W.tap("#prev")}},
 {sel:"#year",gu:"વર્ષ પસંદ કરો",en:"Go to a year",hold:4200,
  tx:"Year jumps straight to any samvat year of his life.",
  act:async W=>{await W.pick("#year","1805");await W.sleep(1200);const s=$("#year");if(s)s.value=""}},
 {sel:"#jump",gu:"તારીખ",en:"Go to a date",hold:4600,
  tx:"Or choose a date: the book opens at that day, or at the nearest recorded day.",
  act:async W=>{const j=$("#jump");if(!j)return;await W.tapEl(j,{noclick:1});j.value="1830-06-01";j.dispatchEvent(new Event("input",{bubbles:true}));j.dispatchEvent(new Event("change",{bubbles:true}));await W.sleep(900);j.value=""}},
 {sel:"#home",gu:"શરૂઆત",en:"Back to the cover",hold:3200,
  tx:"The title at the top left always brings you back to the cover.",
  act:async W=>{await W.tap("#home");await W.sleep(500);await W.top()}}]};

/* claude.ai Shri Swaminarayanam life book (SP_WALK_PAGE="book") */
const bkClose=()=>{const d=$("#dlg");if(d&&d.open){const c=$("#fclose");if(c)c.click();else d.close()}};
const bkClear=()=>{const q=$("#q");if(q&&q.value){q.value="";q.dispatchEvent(new Event("input",{bubbles:true}))}};
P["book"]={name:"Shri Swaminarayanam · life book",
 save:()=>location.hash,halt:()=>{bkClose();bkClear()},
 restore:async s=>{bkClose();bkClear();if(s){if(location.hash!==s)location.hash=s}else{const c=$('[data-c="0"]');if(c)c.click()}},
 steps:W=>[
 {sel:"main",gu:"જીવન ગ્રંથ",en:"A book you turn page by page",hold:5200,
  tx:"The whole life of Shri Hari from the book's 589 register pages: 6,278 charitras and 673 paintings. Two pages at a time on a computer, one on a phone.",
  act:async W=>{await W.top();await W.show("main")}},
 {sel:"#chs",gu:"પ્રકરણ",en:"Chapters of his life",hold:5000,
  tx:"Seven chapters, from before his birth to after the antardhan. Tap one to open it. Here, the Vachanamrut and mandir years.",
  act:async W=>{await W.tap('[data-c="5"]');await W.sleep(900)}},
 {sel:"#R .rw.has, #L .rw.has",gu:"એક ચરિત્ર",en:"Tap a charitra",hold:9000,
  tx:"Each line is one day: date, tithi and what he did. Tap it and a short film plays: the tithi, the book's painting, a map of the route, and the details of the day.",
  act:async W=>{if(!$("#R .rw.has")&&!$("#L .rw.has")){await W.tap('[data-c="5"]');await W.sleep(900)}const r=$("#R .rw.has")||$("#L .rw.has");if(r){await W.show(r);await W.tap(r);await W.sleep(600);const d=$("#dlg");if(d&&d.open)W.ring(d)}}},
 {sel:"#fnext",gu:"આગળનું ચરિત્ર",en:"Next charitra",hold:5200,
  tx:"In the film: pause, play again, or go to the previous or next charitra. Close returns to the page.",
  act:async W=>{const d=$("#dlg");if(!d||!d.open)return;await W.tap("#fnext");await W.sleep(800)},
  after:async W=>{bkClose()},leave:()=>bkClose()},
 {sel:"#next",gu:"પાનું ફેરવો",en:"Turn the page",hold:4000,
  tx:"The arrows turn the page, and the bar between them jumps anywhere in the book. On a phone, swipe.",
  act:async W=>{bkClose();await W.tap("#next");await W.sleep(1200);await W.tap("#prev");await W.sleep(300);await W.show("#slider")}},
 {sel:"#q",gu:"શોધો",en:"Search a charitra or place",hold:5200,
  tx:"Search finds every charitra that names a place or word. Here, Gadhada. Tap a result to open that day.",
  act:async W=>{await W.type("#q","ગઢડા");await W.sleep(700);const r=$("#res");if(r&&W.vis(r))W.ring(r)},
  after:async W=>{bkClear()},leave:()=>bkClear()},
 {sel:"#jump",gu:"વર્ષ",en:"Go to a year",hold:4200,
  tx:"Year jumps straight to that year of his life.",
  act:async W=>{bkClear();await W.pick("#jump","1805");await W.sleep(1200)}},
 {sel:"#listen",gu:"ચરિત્ર સાંભળો",en:"Hear each charitra",hold:4200,
  tx:"Turn Listen on and each film reads its charitra aloud in Gujarati.",
  act:async W=>{await W.show("#listen")}}]};

P["learn.html"]={name:"Learn · શીખો",steps:W=>[...sections(W,[],6)]};
P["start.html"]={name:"Start here · શરૂઆત",steps:W=>[...sections(W,[],6)]};

function forPage(key,W){key=window.SP_WALK_PAGE!=null?window.SP_WALK_PAGE:key;const d=P[key]||P[key.replace(/index\.html$/,"")]||{};
  const name=d.name||(document.title||"This page").split(/\s[·|–—-]\s/)[0].trim();
  let own=[];try{own=d.steps?d.steps(W):sections(W,[],8)}catch(e){console.warn(e);own=sections(W,[],8)}
  const D=R27()?".r27-dock":".rd-dock";
  const end={sel:D+" .vw-dock",gu:"બસ, આટલું જ!",en:"That is this page",end:true,
    tx:"Now try it yourself. Watch this walkthrough again any time with the film button in the tool dock, on every page. Jay Swaminarayan!",
    act:async W=>{await W.restore();await W.top();more(true);await W.sleep(200);await W.show(D+" .vw-dock")}};
  const steps=[WELCOME(name),...own,...(R27()?DOCK27:DOCK).filter(s=>!s.sel||$(s.sel)),end];
  return {name,steps,save:d.save,restore:async(s,W)=>{if(d.restore)await d.restore(s,W);else scrollTo(0,0)},halt:d.halt}}

window.SPWalkSteps={forPage,dockSave,dockRestore,pages:P};
})();
