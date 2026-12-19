/* Every Vedic time unit at this moment, from the life of Brahma down to the paramanu.
   SPUnits.mount(el, getState, root) — getState(now) returns {rise,set,next,day,P,vs}:
   rise/set/next are Dates for the current Hindu day (sunrise, sunset, next sunrise), day the Date of that Hindu day,
   P the sunrise panchang {m,t,adh} or null, vs the Vikram Samvat year or null. root is the site root ("" or "../").
   Sources: Shrimad Bhagavat 3.11 (paramanu to Brahma), Surya Siddhanta 1 (yugas, manvantaras, kalpa),
   Gujarati panchang usage for ghadi/pal/vipal. Sun position: low-precision solar formula with Lahiri ayanamsa. */
window.SPUnits=(function(){
"use strict";
const GD="૦૧૨૩૪૫૬૭૮૯",gu=n=>String(n).replace(/\d/g,d=>GD[d]),pad=n=>String(n).padStart(2,"0");
const guN=n=>gu(Math.floor(n).toLocaleString("en-IN"));
const ORD=n=>{const s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])};
const MON=["ચૈત્ર","વૈશાખ","જેઠ","અષાઢ","શ્રાવણ","ભાદરવો","આસો","કારતક","માગશર","પોષ","મહા","ફાગણ"];
const MON_EN=["Chaitra","Vaishakh","Jeth","Ashadh","Shravan","Bhadarvo","Aso","Kartak","Magshar","Posh","Maha","Fagan"];
const TITHI=["પડવો","બીજ","ત્રીજ","ચોથ","પાંચમ","છઠ","સાતમ","આઠમ","નોમ","દશમ","અગિયારસ","બારસ","તેરસ","ચૌદસ"];
const VAAR=["રવિવાર","સોમવાર","મંગળવાર","બુધવાર","ગુરુવાર","શુક્રવાર","શનિવાર"],VAAR_EN=["Ravivar","Somvar","Mangalvar","Budhvar","Guruvar","Shukravar","Shanivar"];
const RASHI=["મેષ","વૃષભ","મિથુન","કર્ક","સિંહ","કન્યા","તુલા","વૃશ્ચિક","ધન","મકર","કુંભ","મીન"];
const RITU=[["વસંત","Vasant"],["ગ્રીષ્મ","Grishma"],["વર્ષા","Varsha"],["શરદ","Sharad"],["હેમંત","Hemant"],["શિશિર","Shishir"]];
const PRAHAR=["પહેલો","બીજો","ત્રીજો","ચોથો"];
const Y=365.25636*86400*1000,KALI=(588465.5-2440587.5)*864e5; // sidereal year in ms; 18 Feb 3102 BCE (Julian), start of Kali yuga
// Bhagavat 3.11 chain inside one ghadi (nadika): [gu, en, how many make the unit above, seconds]
const CHAIN=[["લઘુ","Laghu",15,96],["કાષ્ઠા","Kashtha",15,6.4],["ક્ષણ","Kshana",5,1.28],["નિમેષ","Nimesha",3,1.28/3],["લવ","Lava",3,1.28/9],["વેધ","Vedha",3,1.28/27]];
const TINY=[["ત્રુટિ","Truti","100 make a vedha",1.28/2700],["ત્રસરેણુ","Trasarenu","3 make a truti",1.28/8100],["અણુ","Anu","3 make a trasarenu",1.28/24300],["પરમાણુ","Paramanu","2 make an anu",1.28/48600]];
const hu=s=>s>=1?`${+s.toPrecision(3)} s`:s>=1e-3?`${+(s*1e3).toPrecision(3)} ms`:`${+(s*1e6).toPrecision(3)} µs`;
function sunSid(ms){const n=ms/864e5+2440587.5-2451545,r=Math.PI/180,g=(357.528+.9856003*n)*r;
  const lam=280.460+.9856474*n+1.915*Math.sin(g)+.020*Math.sin(2*g),ay=23.853+.013969*(n/365.25);
  return ((lam-ay)%360+360)%360}
const CSS=`.spu{margin-top:8px;min-width:0}
.spu h3{margin:0 0 2px;font-family:var(--f-read);font-size:16px;color:var(--ink)}
.spu .sub{margin:0 0 8px;font-size:12.5px;color:var(--ink-3)}
.spu details{margin:6px 0 0}
.spu summary{cursor:pointer;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--saffron-strong);padding:4px 0}
.spu .r{display:grid;grid-template-columns:minmax(92px,8.5em) minmax(0,1fr) 92px;gap:2px 10px;align-items:center;padding:5px 0;border-bottom:1px dashed color-mix(in srgb,var(--line) 70%,transparent)}
.spu .n b{display:block;font-size:14px;color:var(--ink);line-height:1.2}
.spu .n small{display:block;font-size:11px;color:var(--ink-3);line-height:1.2}
.spu .v{font-size:13.5px;color:var(--ink);line-height:1.3;font-variant-numeric:tabular-nums}
.spu .v small{display:block;font-size:11.5px;color:var(--ink-3)}
.spu .bar{height:6px;border-radius:3px;background:color-mix(in srgb,var(--line) 80%,transparent);overflow:hidden}
.spu .bar i{display:block;height:100%;background:var(--saffron);border-radius:3px}
.spu .k{font-size:11px;color:var(--ink-3);text-align:right;margin-top:2px;font-variant-numeric:tabular-nums}
.spu .src{font-size:11.5px;color:var(--ink-3);margin:8px 0 0}
.spu .sw{position:relative;margin:4px 0 2px}
.spu .strip{width:0;min-width:100%;box-sizing:border-box;display:flex;flex-wrap:nowrap;align-items:stretch;gap:5px;overflow-x:auto;white-space:nowrap;padding:3px 2px 7px;scrollbar-width:thin;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;mask-image:linear-gradient(90deg,transparent 0,#000 14px,#000 calc(100% - 26px),transparent)}
.spu .strip .gt{display:inline-flex;align-items:center;writing-mode:vertical-rl;transform:rotate(180deg);font-size:9px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--gc);padding:2px 1px;border-left:2px solid var(--gc);margin-left:6px}
.spu .strip .gt:first-child{margin-left:8px}
.spu .strip .c{--f:0%;position:relative;display:inline-flex;flex-direction:column;justify-content:center;gap:1px;padding:4px 9px 6px;border-radius:9px;cursor:pointer;
  background:color-mix(in srgb,var(--gc) 9%,var(--surface));border:1px solid color-mix(in srgb,var(--gc) 24%,transparent);transition:transform .15s,box-shadow .15s}
.spu .strip .c:hover{transform:translateY(-1px);box-shadow:0 3px 10px color-mix(in srgb,var(--gc) 22%,transparent)}
.spu .strip .c em{font-style:normal;font-size:9.5px;line-height:1.1;color:color-mix(in srgb,var(--gc) 75%,var(--ink-2));letter-spacing:.02em}
.spu .strip .c b{font-size:12.5px;line-height:1.2;font-weight:700;color:var(--ink);font-variant-numeric:tabular-nums}
.spu .strip .c i{position:absolute;left:8px;right:8px;bottom:3px;height:2.5px;border-radius:2px;background:linear-gradient(90deg,var(--gc) var(--f),color-mix(in srgb,var(--gc) 16%,transparent) var(--f))}
.spu .strip .c.live b{color:color-mix(in srgb,var(--gc) 70%,var(--ink))}
.spu .g-cos{--gc:#6741d9}.spu .g-yr{--gc:#2b8a3e}.spu .g-day{--gc:#d9480f}.spu .g-gh,.spu .g-sec{--gc:#1971c2}.spu .g-long{--gc:#6741d9}
.spu .sw button{position:absolute;top:50%;transform:translateY(-60%);width:24px;height:24px;border-radius:50%;border:1px solid var(--line);background:var(--surface);color:var(--ink-2);font-size:14px;line-height:1;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.08);z-index:2;display:none}
.spu .sw button.l{left:-6px}.spu .sw button.r{right:-6px}
@media (hover:hover){.spu .sw button{display:block}.spu .sw button[hidden]{display:none}}
.spu .hint{font-size:11px;color:var(--ink-3);margin:2px 0 0}
.spu .r.hl{background:color-mix(in srgb,var(--saffron) 12%,transparent);border-radius:6px;transition:background 1.2s}
.spu details.all{margin-top:2px}
.spu details.all>summary{font-size:11.5px;font-weight:600;letter-spacing:0;text-transform:none;color:var(--peacock);padding:2px 0}
.spu .gh{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--saffron-strong);margin:10px 0 0}
@media (max-width:520px){.spu .r{grid-template-columns:minmax(0,1fr) 84px}.spu .v{grid-column:1/-1;order:3}}`;
// ---- cosmic time drawn the Jyotish way: Brahma's own ghadi clock, the yuga wheel of dharma, and the sankalpa ----
const pt2=(c,deg,r)=>{const a=(deg-90)*Math.PI/180;return [(c+r*Math.cos(a)).toFixed(2),(c+r*Math.sin(a)).toFixed(2)]};
const sector=(c,d0,d1,r0,r1)=>{const [a,b]=pt2(c,d0,r1),[e,f]=pt2(c,d1,r1),[g,h]=pt2(c,d1,r0),[i,j]=pt2(c,d0,r0),l=d1-d0>180?1:0;
  return `M${a} ${b}A${r1} ${r1} 0 ${l} 1 ${e} ${f}L${g} ${h}A${r0} ${r0} 0 ${l} 0 ${i} ${j}Z`};
const SK_MASA=["ચૈત્ર","વૈશાખ","જ્યેષ્ઠ","આષાઢ","શ્રાવણ","ભાદ્રપદ","આશ્વિન","કાર્તિક","માર્ગશીર્ષ","પૌષ","માઘ","ફાલ્ગુન"];
const SK_TITHI=["પ્રતિપદાયાં","દ્વિતીયાયાં","તૃતીયાયાં","ચતુર્થ્યાં","પંચમ્યાં","ષષ્ઠ્યાં","સપ્તમ્યાં","અષ્ટમ્યાં","નવમ્યાં","દશમ્યાં","એકાદશ્યાં","દ્વાદશ્યાં","ત્રયોદશ્યાં","ચતુર્દશ્યાં"];
const SK_VAAR=["રવિ","સોમ","ભૌમ","બુધ","ગુરુ","શુક્ર","શનિ"],SK_RITU=["વસંત","ગ્રીષ્મ","વર્ષા","શરદ","હેમંત","શિશિર"];
// Brahma's day and night as a 60-ghadi dial, the same face as the Vedic clock on this page; 14 Manus fill the daylight half
function brahmaDial(){let s=`<circle cx="100" cy="100" r="92" fill="var(--surface)" stroke="var(--line)"/>`+
  `<path d="${sector(100,180,360,78,90)}" fill="color-mix(in srgb,#364fc7 55%,transparent)"/>`;
  for(let i=0;i<14;i++){const d0=180*i/14,d1=180*(i+1)/14,[x,y]=pt2(100,(d0+d1)/2,84);
    s+=`<path class="mv" data-i="${i}" d="${sector(100,d0+.6,d1-.6,77,91)}" fill="var(--saffron)"/><text x="${x}" y="${y}" class="mt">${gu(i+1)}</text>`}
  for(let g=0;g<60;g+=15){const [x,y]=pt2(100,g*6,64);s+=`<text x="${x}" y="${y}" class="gn b">${gu(g)}</text>`}
  for(let g=0;g<60;g++){const [a,b]=pt2(100,g*6,74),[c,e]=pt2(100,g*6,g%5?72:69);s+=`<line x1="${a}" y1="${b}" x2="${c}" y2="${e}" stroke="var(--ink-3)" stroke-width="${g%5?.5:1}"/>`}
  s+=`<text x="100" y="124" class="cl">બ્રહ્માની ઘડી</text><text x="100" y="135" class="cs">Brahma's clock</text>`;
  s+=`<text x="100" y="1" class="ed">☀ સૃષ્ટિ · his sunrise</text><text x="100" y="200" class="ed">☾ પ્રલય · his night</text>`;
  s+=`<g class="hand"><line x1="100" y1="110" x2="100" y2="24" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="24" r="3.5" fill="var(--saffron)"/></g><circle cx="100" cy="100" r="5" fill="var(--saffron)"/>`;return s}
// Brahma's life of 100 years: two parardhas of 50; the needle sits just past the halfway mark
function lifeDial(){let s=`<circle cx="100" cy="100" r="92" fill="var(--surface)" stroke="var(--line)"/>`+
  `<path d="${sector(100,.5,179.5,60,90)}" fill="color-mix(in srgb,#7048e8 60%,transparent)"/><path d="${sector(100,180.5,359.5,60,90)}" fill="color-mix(in srgb,#7048e8 14%,transparent)"/>`;
  for(let y=0;y<100;y+=10){const [a,b]=pt2(100,y*3.6,60),[c,e]=pt2(100,y*3.6,91),[x,yy]=pt2(100,y*3.6,50);s+=`<line x1="${a}" y1="${b}" x2="${c}" y2="${e}" stroke="var(--surface)" stroke-width="1.2"/><text x="${x}" y="${yy}" class="gn${y%50?"":" b"}">${gu(y)}</text>`}
  {const [x,y]=pt2(100,90,76),[x2,y2]=pt2(100,270,76);s+=`<text x="${x}" y="${y}" class="yn" style="font-size:9px">પ્રથમ</text><text x="${x2}" y="${y2}" class="yn" style="font-size:9px;fill:var(--ink-2)">દ્વિતીય</text>`}
  s+=`<text x="100" y="124" class="cl">બ્રહ્માનું આયુષ્ય</text><text x="100" y="135" class="cs">100 years of Brahma</text>`;
  s+=`<g class="hand"><line x1="100" y1="110" x2="100" y2="14" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="14" r="3.5" fill="#7048e8"/></g><circle cx="100" cy="100" r="5" fill="#7048e8"/>`;return s}
// the mahayuga as dharma, the bull, standing on 4, 3, 2 and 1 legs (Bhagavat 1.17): yugas in the ratio 4 : 3 : 2 : 1
const YUGA=[["સત્ય","Satya",4],["ત્રેતા","Treta",3],["દ્વાપર","Dwapar",2],["કળિ","Kali",1]],YC=["#e8a33d","#d9772b","#b5532a","#6b3a2a"];
function yugaWheel(){let s=`<circle cx="100" cy="100" r="92" fill="var(--surface)" stroke="var(--line)"/>`,a=0;
  YUGA.forEach((y,i)=>{const d=y[2]*36,m=a+d/2,[x,yy]=pt2(100,m,70),[lx,ly]=pt2(100,m,40);
    s+=`<path d="${sector(100,a+.4,a+d-.4,54,90)}" fill="${YC[i]}" opacity=".88"/><text x="${x}" y="${yy}" class="yn">${y[0]}</text><text x="${lx}" y="${ly}" class="yl">${"ǀ".repeat(y[2])}</text>`;a+=d});
  s+=`<text x="100" y="122" class="cl">ચતુર્યુગ</text><text x="100" y="133" class="cs">legs of dharma</text>`;
  s+=`<g class="hand"><line x1="100" y1="110" x2="100" y2="14" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="14" r="3.5" fill="#fff" stroke="var(--ink)"/></g><circle cx="100" cy="100" r="5" fill="var(--ink)"/>`;return s}
const COSMO_CSS=`.spu .cosmo{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 18px;margin:8px 0 4px}
.spu .cosmo figure{margin:0;text-align:center}.spu .cosmo svg{width:100%;max-width:230px;height:auto;overflow:visible}
.spu .cosmo figcaption{font-size:12.5px;color:var(--ink-2);line-height:1.45;text-align:left;margin-top:6px}
.spu .cosmo figcaption b{color:var(--ink)}
.spu .cosmo .gn{font:600 9px var(--f-ui);fill:var(--ink-3);text-anchor:middle;dominant-baseline:central}.spu .cosmo .gn.b{fill:var(--ink);font-size:11px}
.spu .cosmo .mt{font:700 7px var(--f-ui);fill:#fff;pointer-events:none;text-anchor:middle;dominant-baseline:central}
.spu .cosmo .cl{font:700 10px var(--f-read);fill:var(--ink);text-anchor:middle}.spu .cosmo .cs{font:9px var(--f-ui);fill:var(--ink-3);text-anchor:middle}
.spu .cosmo .ed{font:600 8.5px var(--f-ui);fill:var(--ink-2);text-anchor:middle;dominant-baseline:central}
.spu .cosmo .yn{font:700 10.5px var(--f-ui);fill:#fff;text-anchor:middle;dominant-baseline:central}.spu .cosmo .yl{font:700 12px var(--f-ui);fill:#8a5a2b;text-anchor:middle;dominant-baseline:central;letter-spacing:1px}
.spu .cosmo .mv{opacity:.22}.spu .cosmo .mv.past{opacity:.6}.spu .cosmo .mv.now{opacity:1;stroke:var(--ink);stroke-width:1.2}
.spu .cosmo .wide{grid-column:1/-1}
.spu .sank{background:color-mix(in srgb,var(--saffron) 8%,var(--surface));border:1px solid color-mix(in srgb,var(--saffron) 30%,transparent);border-radius:10px;padding:10px 12px;font-size:13.5px;line-height:1.75;color:var(--ink)}
.spu .sank span[title]{border-bottom:1px dotted color-mix(in srgb,var(--saffron) 60%,transparent);cursor:help}
.spu .sank .t{display:block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--saffron-strong);margin-bottom:2px}
.spu .facts2{margin:0;padding-left:18px;font-size:12.5px;color:var(--ink-2);line-height:1.5}.spu .facts2 b{color:var(--ink)}
.spu .strip .c.g-cos i{display:none}
.spu .strip .c.lead{flex-direction:row;align-items:center;gap:6px}.spu .strip .c.lead svg{width:28px;height:28px;flex:none}
.spu .strip .c.lead>span{display:flex;flex-direction:column}
@media (max-width:900px){.spu .cosmo{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:560px){.spu .cosmo{grid-template-columns:minmax(0,1fr)}}`;

// scroll buttons, and a tap on a unit opens the table at its row
function wire(el,all,cell){const st=el.querySelector(".strip"),L=el.querySelector(".sw .l"),R=el.querySelector(".sw .r");
  const upd=()=>{L.hidden=st.scrollLeft<4;R.hidden=st.scrollLeft+st.clientWidth>=st.scrollWidth-4};
  st.addEventListener("scroll",upd,{passive:true});addEventListener("resize",upd);setTimeout(upd,300);
  L.onclick=()=>st.scrollBy({left:-st.clientWidth*.8});R.onclick=()=>st.scrollBy({left:st.clientWidth*.8});
  const go=ch=>{const id=ch.dataset.c,row=el.querySelector(`[data-r="${id}"]`);if(!row)return;if(!all.open)all.open=true;
    setTimeout(()=>{row.scrollIntoView({behavior:"smooth",block:"center"});row.classList.add("hl");setTimeout(()=>row.classList.remove("hl"),1600)},60)};
  st.addEventListener("click",e=>{const ch=e.target.closest(".c");if(ch)go(ch)});
  st.addEventListener("keydown",e=>{const ch=e.target.closest(".c");if(ch&&(e.key==="Enter"||e.key===" ")){e.preventDefault();go(ch)}})}
function mount(el,getState,root){
  if(!el)return;root=root||"";
  if(!document.getElementById("spu-css")){const st=document.createElement("style");st.id="spu-css";st.textContent=CSS;document.head.appendChild(st)}
  if(!document.getElementById("spu-cos")){const st=document.createElement("style");st.id="spu-cos";st.textContent=COSMO_CSS;document.head.appendChild(st)}
  let ENDS=null,T0=0;
  fetch(root+"data/home/tithi_ends.json").then(r=>r.json()).then(j=>{const b=Date.parse(j.base);let a=0;ENDS=j.e.map(d=>b+(a+=d)*60000);T0=j.t0}).catch(()=>{});
  const tithiAt=t=>{if(!ENDS||t<ENDS[0]||t>=ENDS[ENDS.length-1])return null;let lo=0,hi=ENDS.length-1;while(lo<hi){const m=(lo+hi)>>1;if(ENDS[m]>t)hi=m;else lo=m+1}
    return {n:(T0+lo-1)%30+1,start:ENDS[lo-1],end:ENDS[lo]}};
  const G=[["cos","બ્રહ્માંડ · Cosmic time"],["yr","વર્ષ · The year"],["day","દિવસ · The day"],["gh","ઘડીના ભાગ · Inside a ghadi"]];
  const ROWS={cos:["brahma","kalpa","manu","maha","yuga"],yr:["samvat","ayana","ritu","masa","paksha","tithi"],day:["vaar","half","prahar","muhurta","ghadi","pal","vipal","prati"],gh:CHAIN.map((_,i)=>"c"+i)};
  el.classList.add("spu");
  const LAB={brahma:["બ્રહ્મા","Life of Brahma"],kalpa:["કલ્પ","Kalpa"],manu:["મન્વંતર","Manvantara"],maha:["મહાયુગ","Mahayuga"],yuga:["યુગ","Yuga"],samvat:["વિ.સં.","Vikram Samvat"],ayana:["અયન","Ayana"],ritu:["ઋતુ","Ritu"],masa:["માસ","Masa"],paksha:["પક્ષ","Paksha"],tithi:["તિથિ","Tithi"],vaar:["વાર","Vaar"],half:["અહોરાત્રનો ભાગ","Day or night"],prahar:["પ્રહર","Prahar"],muhurta:["મુહૂર્ત","Muhurta"],ghadi:["ઘડી","Ghadi"],pal:["પળ","Pal"],vipal:["વિપળ","Vipal"],prati:["પ્રતિવિપળ","Prativipal"]};
  CHAIN.forEach((c,i)=>LAB["c"+i]=[c[0],c[1]]);
  const COSMO_HTML=`<div class="cosmo" data-r="bclock">
  <figure><svg viewBox="-4 -4 208 208" data-ld>${lifeDial()}</svg><figcaption data-lt></figcaption></figure>
  <figure><svg viewBox="-4 -8 208 216" data-bd>${brahmaDial()}</svg><figcaption data-bt></figcaption></figure>
  <figure><svg viewBox="-4 -4 208 208" data-yw>${yugaWheel()}</svg><figcaption data-yt></figcaption></figure>
  <div class="wide sank" data-sk></div>
  <ul class="wide facts2" data-fx></ul></div>`
;
  el.innerHTML=`<div class="sw"><button class="l" type="button" aria-label="Scroll back" hidden>‹</button><div class="strip" aria-label="Every Vedic time unit now">`+G.map(([g])=>`<span class="gt g-${g}">${{cos:"બ્રહ્માંડ",yr:"વર્ષ",day:"દિવસ",gh:"ઘડીમાં"}[g]}</span>`+(g==="cos"?`<span class="c g-cos lead" data-c="bclock" role="button" tabindex="0"><svg viewBox="-4 -4 208 208">${brahmaDial().replace(/<text[^>]*>[^<]*<\/text>/g,"")}</svg><span><em>બ્રહ્માની ઘડી</em><b>…</b></span></span>`:"")+ROWS[g].map(id=>`<span class="c g-${g}" data-c="${id}" role="button" tabindex="0"><em>${LAB[id][0]}</em><b>…</b><i></i></span>`).join("")).join("")+`</div><button class="r" type="button" aria-label="Scroll on">›</button></div><p class="hint">Swipe the line for smaller units · tap any one to read about it</p>`+
    `<details class="all"><summary>બધાં માપ સમજૂતી સાથે · All units, explained</summary><p class="sub">From the life of Brahma down to the paramanu. Cosmic time is drawn the way Jyotish counts it; the smaller units show how far through each one we are.</p>`+
    G.map(([g,t])=>`<div class="gh">${t}</div>${g==="cos"?COSMO_HTML:""}<div${g==="cos"?" hidden":""}>${ROWS[g].map(id=>`<div class="r" data-r="${id}"><div class="n"></div><div class="v"></div><div><div class="bar"><i></i></div><div class="k"></div></div></div>`).join("")}${g==="gh"?`<div class="r"><div class="n"><b>ત્રુટિ → પરમાણુ</b><small>Truti to paramanu</small></div><div class="v">${TINY.map(x=>`${x[0]} ${x[1]} = ${hu(x[3])} (${x[2]})`).join("<br>")}<small>Too quick to count on a screen: a screen redraws about every 16 ms, which is ${gu(34)} truti.</small></div><div></div></div>`:""}</div>`).join("")+
    `<p class="src">Units and ratios: Shrimad Bhagavat 3.11 (2 paramanu = 1 anu … 15 laghu = 1 ghadi, 2 ghadi = 1 muhurta). Yugas, manvantaras and the kalpa: Surya Siddhanta 1 and the Puranas, counting Kali yuga from 18 Feb 3102 BCE. Ayana and ritu follow the sidereal (Lahiri) sun; ghadi, pal and vipal count from sunrise at the place shown.</p></details>`;
  const cell={},all=el.querySelector("details.all");el.querySelectorAll("[data-r]").forEach(r=>{const id=r.dataset.r,ch=el.querySelector(`[data-c="${id}"]`);if(id==="bclock")return;
    cell[id]={n:r.querySelector(".n"),v:r.querySelector(".v"),b:r.querySelector(".bar i"),k:r.querySelector(".k"),chip:ch,cb:ch.querySelector("b"),ci:ch.querySelector("i"),open:false,last:{}}});
  all.addEventListener("toggle",()=>{for(const id in cell){cell[id].open=all.open;cell[id].last.n=cell[id].last.v=cell[id].last.w=cell[id].last.k=undefined}});
  wire(el,all,cell);
  const put=(id,n,v,frac,k,sv)=>{const c=cell[id];if(!c)return;
    if(c.last.sv!==sv){c.last.sv=sv;c.cb.innerHTML=sv}const cw=Math.max(0,Math.min(100,frac*100)).toFixed(1)+"%";if(c.last.cw!==cw){c.last.cw=cw;c.chip.style.setProperty("--f",cw)}
    const tt=(n+": "+v).replace(/<small>/g," · ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim()+(k?` (${k})`:"");if(c.last.tt!==tt){c.last.tt=tt;c.chip.title=tt}
    if(!c.open)return; // the full table is folded: skip its updates
    if(c.last.n!==n){c.last.n=n;c.n.innerHTML=n}if(c.last.v!==v){c.last.v=v;c.v.innerHTML=v}
    const w=Math.max(0,Math.min(100,frac*100)).toFixed(frac<.001?4:2)+"%";if(c.last.w!==w){c.last.w=w;c.b.style.width=w}
    if(c.last.k!==k){c.last.k=k;c.k.textContent=k}};
  const nm=(g,e)=>`<b>${g}</b><small>${e}</small>`,pct=f=>`${(f*100).toFixed(f<.01?3:1)}%`;
  let slowAt=0;
  function slow(now){const t=+now,S=getState(now);
    // cosmic: Kali yuga years gone, and where that puts us in the mahayuga, manvantara, kalpa and Brahma's life
    const k=(t-KALI)/Y,inMaha=3888000+k,inManu=27*4.32e6+inMaha,inKalpa=1972944000+k;
    put("brahma",nm("બ્રહ્માનું આયુષ્ય","Life of Brahma"),`${gu(51)}મું વર્ષ, પહેલો દિવસ<small>51st of his 100 years; 50 are complete</small>`,(50+inKalpa/4.32e9/720)/100,"51 / 100",`${gu(51)}મું વર્ષ`);
    put("kalpa",nm("કલ્પ","Kalpa · day of Brahma"),`શ્વેતવારાહ કલ્પ<small>Shveta Varaha: ${Math.floor(inKalpa).toLocaleString("en-IN")} of 4,32,00,00,000 years gone</small>`,inKalpa/4.32e9,pct(inKalpa/4.32e9),"શ્વેતવારાહ");
    put("manu",nm("મન્વંતર","Manvantara"),`${gu(7)}મો, વૈવસ્વત<small>7th of 14, Vaivasvata Manu</small>`,inManu/306.72e6,"7 / 14",`${gu(7)} વૈવસ્વત`);
    put("maha",nm("મહાયુગ","Mahayuga"),`${gu(28)}મો મહાયુગ<small>28th of 71 in this manvantara</small>`,inMaha/4.32e6,"28 / 71",`${gu(28)}/${gu(71)}`);
    put("yuga",nm("યુગ","Yuga"),`કળિયુગ, વર્ષ ${guN(k+1)}<small>Kali yuga, year ${Math.floor(k+1).toLocaleString("en-IN")} of 4,32,000 · 4th yuga of 4</small>`,k/432000,pct(k/432000),`કળિ ${guN(k+1)}`);
    // the year: samvat, ayana, ritu, masa, paksha, tithi
    const sid=sunSid(t),ras=Math.floor(sid/30),utt=sid>=270||sid<90,ayF=((sid-(utt?270:90)+360)%360)/180;
    const ti=tithiAt(t),P=S.P,tn=ti?ti.n:P?P.t:null,tf=ti?(t-ti.start)/(ti.end-ti.start):.5;
    if(P&&S.vs){const pos=(P.m-7+12)%12,f=(pos+((tn||1)-1+tf)/30)/12;
      put("samvat",nm("સંવત","Year · Vikram Samvat"),`વિ. સં. ${gu(S.vs)} · શક ${gu(S.vs-135)}<small>Month ${pos+1} of 12, counted from Kartak (Gujarati new year)</small>`,f,`${pos+1} / 12`,`${gu(S.vs)}`)}
    else put("samvat",nm("સંવત","Year · Vikram Samvat"),"…",0,"","…");
    put("ayana",nm("અયન","Ayana · half-year"),`${utt?"ઉત્તરાયણ":"દક્ષિણાયન"}<small>${utt?"Uttarayan, from Makar sankranti":"Dakshinayan, from Karka sankranti"} · Sun in ${RASHI[ras]}</small>`,ayF,pct(ayF),(utt?"ઉત્તરાયણ":"દક્ષિણાયન"));
    const ri=Math.floor(((sid-330+360)%360)/60),rf=(((sid-330+360)%360)%60)/60;
    put("ritu",nm("ઋતુ","Ritu · season"),`${RITU[ri][0]} ઋતુ<small>${RITU[ri][1]}, ${ORD(ri+1)} of 6 (2 solar months each)</small>`,rf,`${ri+1} / 6`,RITU[ri][0]);
    if(P&&tn){const sud=tn<=15,d=sud?tn:tn-15,tname=tn===15?"પૂનમ":tn===30?"અમાસ":TITHI[(tn-1)%15];
      put("masa",nm("માસ","Masa · lunar month"),`${P.adh?"અધિક ":""}${MON[P.m]}<small>${P.adh?"Adhik ":""}${MON_EN[P.m]} (amanta, ends on amas) · day ${tn} of 30</small>`,(tn-1+tf)/30,`${tn} / 30`,`${P.adh?"અધિક ":""}${MON[P.m]}`);
      put("paksha",nm("પક્ષ","Paksha · fortnight"),`${sud?"સુદ (શુક્લ)":"વદ (કૃષ્ણ)"}<small>${sud?"Sud, the waxing moon":"Vad, the waning moon"} · day ${d} of 15</small>`,(d-1+tf)/15,`${d} / 15`,`${sud?"સુદ":"વદ"} ${gu(d)}`);
      put("tithi",nm("તિથિ","Tithi · lunar day"),`${sud?"સુદ":"વદ"} ${tname}<small>${ti?`ends ${new Date(ti.end).toLocaleString("en-IN",{weekday:"short",hour:"numeric",minute:"2-digit"})}; it began ${new Date(ti.start).toLocaleString("en-IN",{weekday:"short",hour:"numeric",minute:"2-digit"})}`:"tithi at sunrise"}</small>`,tf,pct(tf),tname)}
    else ["masa","paksha","tithi"].forEach(id=>put(id,"","…",0,"","…"));
    // Brahma's clock: this kalpa is Brahma's daytime, 30 of his 60 ghadi; one Brahma-ghadi = 14.4 crore years
    const fK=inKalpa/4.32e9,bg=fK*30,bgi=Math.floor(bg),bp=(bg-bgi)*60,bpi=Math.floor(bp),bv=Math.floor((bp-bpi)*60),mI=Math.floor(fK*14),kc=Math.floor(k/108000)+1;
    const lead=el.querySelector('[data-c="bclock"]');if(lead){lead.querySelector("b").textContent=`${gu(bgi)}:${gu(pad(bpi))}:${gu(pad(bv))}`;lead.querySelector(".hand").setAttribute("transform",`rotate(${(bg*6).toFixed(3)} 100 100)`);
      lead.title=`Brahma's clock: ${bgi} ghadi ${bpi} pal ${bv} vipal since the sunrise of his day, the start of this kalpa`}
    const co=el.querySelector(".cosmo");
    if(co&&all.open){co.querySelector("[data-bd] .hand").setAttribute("transform",`rotate(${(bg*6).toFixed(3)} 100 100)`);
      co.querySelectorAll("[data-bd] .mv").forEach(m=>{const i=+m.dataset.i;m.classList.toggle("past",i<mI);m.classList.toggle("now",i===mI)});
      const lifeF=(50+fK/2/360)/100; // his day and night = 2 kalpas, his year = 360 of them; we are on day 1 of year 51
      co.querySelector("[data-ld] .hand").setAttribute("transform",`rotate(${(lifeF*360).toFixed(4)} 100 100)`);
      co.querySelector("[data-lt]").innerHTML=`<b>Brahma's age (calendar).</b> His life is 100 of his years; the first half, the <b>pratham parardha</b>, is complete. He is in his <b>51st year, on its first day</b>, so the needle sits just past the halfway mark, at ${(lifeF*100).toFixed(5)}%. Each of his years is 360 days and nights, and each day is one kalpa.`;
      co.querySelector("[data-yw] .hand").setAttribute("transform",`rotate(${(inMaha/4.32e6*360).toFixed(3)} 100 100)`);
      co.querySelector("[data-bt]").innerHTML=`<b>Brahma's day (clock).</b> That first day of his 51st year is our kalpa. On Brahma's own clock it is <b>${gu(bgi)} ઘડી ${gu(pad(bpi))} પળ ${gu(pad(bv))} વિપળ</b> since his sunrise: late morning of his day. That day is this <b>Shveta Varaha kalpa</b>, 30 ghadi of daylight that hold the 14 Manus (numbered on the saffron arc: six are over); we are in the <b>${ORD(mI+1)}, Vaivasvata</b>. At his sunset comes pralay and a night as long as the day. One of his ghadi is 14.4 crore of our years, one pal 24 lakh, one vipal 40,000.`;
      co.querySelector("[data-yt]").innerHTML=`A mahayuga of 43,20,000 years runs through four yugas in the ratio 4 : 3 : 2 : 1, as dharma, the bull, stands on four legs, then three, two and one (Bhagavat 1.17). We are in <b>Kali yuga, year ${Math.floor(k+1).toLocaleString("en-IN")}</b>, its <b>${ORD(kc)} charan</b> (quarter), in the ${ORD(28)} mahayuga of this manvantara. The Surya Siddhanta starts Kali when the mean Sun, Moon and planets met at 0° Mesha, 18 Feb 3102 BCE; <b>${Math.floor((t-KALI)/864e5).toLocaleString("en-IN")} days</b> have passed since, the Kali ahargana that Siddhanta astronomers count from.`;
      const sudX=tn&&tn<=15,dX=tn?(tn<=15?tn:tn-15):0,tLoc=!tn?"":tn===15?"પૂર્ણિમાયાં":tn===30?"અમાવાસ્યાયાં":SK_TITHI[dX-1];
      const W=(g,e)=>`<span title="${e}">${g}</span>`;
      co.querySelector("[data-sk]").innerHTML=`<span class="t">સંકલ્પ · Where we are, as a puja sankalpa says it</span>`+[
        W("અદ્ય બ્રહ્મણો","today, in Brahma's life"),W("દ્વિતીયે પરાર્ધે","in the second half of his 100 years: he is in his 51st year"),W("શ્વેતવારાહકલ્પે","in the Shveta Varaha kalpa, his present day"),
        W("વૈવસ્વતમન્વંતરે","in the 7th manvantara, of Vaivasvata Manu"),W("અષ્ટાવિંશતિતમે યુગે","in the 28th mahayuga"),W(`કલિયુગે ${["પ્રથમ","દ્વિતીય","તૃતીય","ચતુર્થ"][kc-1]}ચરણે`,`in Kali yuga, its ${ORD(kc)} quarter`),
        W("જંબૂદ્વીપે ભરતખંડે","on Jambudvipa, in Bharata-khanda"),S.vs?W(`વિક્રમ સંવત ${gu(S.vs)}`,`in Vikram Samvat ${S.vs}`):"",
        W(utt?"ઉત્તરાયણે":"દક્ષિણાયને",utt?"in Uttarayan, the Sun's northward half":"in Dakshinayan, the Sun's southward half"),W(`${SK_RITU[ri]} ઋતૌ`,`in ${RITU[ri][1]} ritu`),
        P?W(`${SK_MASA[P.m]} માસે`,`in the month of ${MON_EN[P.m]}`):"",tn?W(sudX?"શુક્લપક્ષે":"કૃષ્ણપક્ષે",sudX?"in the bright half (sud)":"in the dark half (vad)"):"",
        tn?W(`${tLoc} તિથૌ`,`on tithi ${dX} of the ${sudX?"sud":"vad"} half`):"",W(`${SK_VAAR[(S.day||now).getDay()]}વાસરે`,"on this weekday")].filter(Boolean).join(" ")+
        ` …<br><small style="color:var(--ink-3);font-size:11.5px">These words open every puja's sankalpa: they place this very moment in Brahma's life, his day, the Manu, the yuga, the year, the season, the month and the tithi. Hover or tap a phrase for its meaning.</small>`;
      co.querySelector("[data-fx]").innerHTML=[
        `A whole human life of 100 years is <b>1/400 of a Brahma-vipal</b>, far less than the blink of his eye.`,
        `All recorded history, about 5,000 years, is <b>⅛ of a Brahma-vipal</b>; the whole of Kali yuga is <b>about 11 vipal</b> on his clock.`,
        `Brahma is in his <b>51st year</b>: the first parardha of 50 years is complete and this is the first day of the second (Bhagavat 3.11). His 100 years are 311.04 trillion of ours.`].map(x=>`<li>${x}</li>`).join("")}

    return S}
  let S=null;
  function frame(){const now=new Date(),t=+now;
    if(!S||t-slowAt>1000||t>=+S.next){slowAt=t;S=slow(now)}
    const el_s=(t-S.rise)/1000,tot=(S.next-S.rise)/1000,isDay=t<+S.set,dl=(S.set-S.rise)/1000,nl=(S.next-S.set)/1000;
    const part=isDay?el_s/dl:(t-S.set)/1000/nl,wd=(S.day||S.rise).getDay();
    put("vaar",nm("વાર · અહોરાત્ર","Vaar · sunrise to sunrise"),`${VAAR[wd]}<small>${VAAR_EN[wd]}, ${(tot/3600).toFixed(2)} hours from sunrise to sunrise</small>`,el_s/tot,pct(el_s/tot),VAAR[wd]);
    put("half",nm(isDay?"દિવસ":"રાત્રિ",isDay?"Day · sunrise to sunset":"Night · sunset to sunrise"),isDay?`દિવસ ચાલે છે<small>Daylight, ${(dl/3600).toFixed(2)} h today</small>`:`રાત્રિ ચાલે છે<small>Night, ${(nl/3600).toFixed(2)} h tonight</small>`,part,pct(part),(isDay?"દિવસ":"રાત્રિ"));
    const pr=Math.min(3,Math.floor(part*4));
    put("prahar",nm("પ્રહર","Prahar · ¼ of day or night"),`${isDay?"દિવસનો":"રાત્રિનો"} ${PRAHAR[pr]}<small>${(isDay?dl:nl)/4/3600>0?`each ${((isDay?dl:nl)/4/3600).toFixed(2)} h ${isDay?"by day":"by night"}`:""}</small>`,part*4-pr,`${pr+1} / 4`,`${gu(pr+1)}/${gu(4)}`);
    // 15 muhurtas by day and 15 by night, as in the panchang line above (each about 2 ghadi)
    const mp=part*15,mu=(isDay?0:15)+Math.min(14,Math.floor(mp)),mf=mp-Math.floor(mp);
    put("muhurta",nm("મુહૂર્ત","Muhurta · 1/15 of day or night"),`${gu(mu+1)}મું મુહૂર્ત<small>${ORD(mu+1)} of 30, now ${Math.round((isDay?dl:nl)/15/60)} min each (2 ghadi on average)</small>`,mf,`${mu+1} / 30`,`${gu(mu+1)}/${gu(30)}`);
    const gh=el_s/1440,g=Math.floor(gh),p=el_s%1440/24,pi=Math.floor(p),v=el_s%24/.4,vi=Math.floor(v),pv=(el_s%.4)/(.4/60);
    put("ghadi",nm("ઘડી","Ghadi · 24 minutes"),`${gu(g)} ઘડી વીતી<small>${g} complete, now in the ${ORD(g+1)} of 60</small>`,gh-g,`${g+1} / 60`,gu(g));
    put("pal",nm("પળ","Pal · 24 seconds"),`${gu(pad(pi))} પળ<small>${pi} complete in this ghadi; 60 pal = 1 ghadi</small>`,p-pi,`${pi+1} / 60`,gu(pad(pi)));
    put("vipal",nm("વિપળ","Vipal · 0.4 second"),`${gu(pad(vi))} વિપળ<small>${vi} complete in this pal; 60 vipal = 1 pal</small>`,v-vi,`${vi+1} / 60`,gu(pad(vi)));
    put("prati",nm("પ્રતિવિપળ","Prativipal · 6.7 ms"),`${gu(pad(Math.floor(pv)))} પ્રતિવિપળ<small>60 make a vipal</small>`,pv-Math.floor(pv),`${Math.floor(pv)+1} / 60`,gu(pad(Math.floor(pv))));
    // Bhagavat chain inside the current ghadi
    let rem=el_s%1440;
    CHAIN.forEach((c,i)=>{const n=Math.floor(rem/c[3]),f=rem/c[3]-n;rem-=n*c[3];
      put("c"+i,nm(c[0],`${c[1]} · ${hu(c[3])}`),`${gu(n)} ${c[0]} વીત્યા<small>${c[2]} ${c[1].toLowerCase()} make 1 ${i?CHAIN[i-1][1].toLowerCase():"ghadi"}</small>`,f,`${n+1} / ${c[2]}`,`${gu(n)}/${gu(c[2])}`)});
    requestAnimationFrame(frame)}
  requestAnimationFrame(frame)}
/* The same ladder for clock time: from the era down to the millisecond. SPUnits.mountClock(el, getTz) */
function wall(now,tz){const o={year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric",hourCycle:"h23"};if(tz)o.timeZone=tz;
  const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",o).formatToParts(now).map(x=>[x.type,x.value]));
  return new Date(Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second,now.getMilliseconds()))} // the clock face in tz, read with UTC getters
const MN=["January","February","March","April","May","June","July","August","September","October","November","December"],WD=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const SEAS=[["Spring","from the March equinox"],["Summer","from the June solstice"],["Autumn","from the September equinox"],["Winter","from the December solstice"]];
function mountClock(el,getTz){
  if(!el)return;
  if(!document.getElementById("spu-css")){const st=document.createElement("style");st.id="spu-css";st.textContent=CSS;document.head.appendChild(st)}
  const G=[["long","Long time"],["yr","The year"],["day","The day"],["sec","Inside a second"]];
  const ROWS={long:["mil","cen","dec"],yr:["year","season","qtr","month","week"],day:["wday","date","ampm","hour","min"],sec:["s","ds","cs","ms"]};
  el.classList.add("spu");
  const LAB={mil:["Millennium"],cen:["Century"],dec:["Decade"],year:["Year"],season:["Season"],qtr:["Quarter"],month:["Month"],week:["Week"],wday:["Weekday"],date:["Date"],ampm:["Half of day"],hour:["Hour"],min:["Minute"],s:["Second"],ds:["Tenth"],cs:["Hundredth"],ms:["Millisecond"]};
  el.innerHTML=`<div class="sw"><button class="l" type="button" aria-label="Scroll back" hidden>‹</button><div class="strip" aria-label="Every clock unit now">`+G.map(([g])=>`<span class="gt g-${g}">${{long:"Ages",yr:"Year",day:"Day",sec:"Second"}[g]}</span>`+ROWS[g].map(id=>`<span class="c g-${g}" data-c="${id}" role="button" tabindex="0"><em>${LAB[id][0]}</em><b>…</b><i></i></span>`).join("")).join("")+`</div><button class="r" type="button" aria-label="Scroll on">›</button></div><p class="hint">Swipe the line for smaller units · tap any one to read about it</p>`+
    `<details class="all"><summary>All units, explained · બધાં માપ</summary><p class="sub">From the millennium down to the millisecond, in your own time zone, like the clock above.</p>`+
    G.map(([g,t])=>`<div class="gh">${t}</div><div>${ROWS[g].map(id=>`<div class="r" data-r="${id}"><div class="n"></div><div class="v"></div><div><div class="bar"><i></i></div><div class="k"></div></div></div>`).join("")}${g==="sec"?`<div class="r"><div class="n"><b>Below a millisecond</b><small>µs, ns</small></div><div class="v">1 microsecond = 1/1,000,000 s · 1 nanosecond = 1/1,000,000,000 s<small>Too quick to show: a screen redraws about every 16 ms. Since 1967 the second itself is defined by 9,192,631,770 ticks of a caesium atom.</small></div><div></div></div>`:""}</div>`).join("")+
    `<p class="src">Gregorian calendar (1582) and ISO 8601 weeks (Monday first, week 1 holds the year's first Thursday). Seasons are the northern-hemisphere astronomical ones, from the tropical sun. SI second: BIPM.</p></details>`;
  const cell={},all=el.querySelector("details.all");el.querySelectorAll("[data-r]").forEach(r=>{const id=r.dataset.r,ch=el.querySelector(`[data-c="${id}"]`);
    cell[id]={n:r.querySelector(".n"),v:r.querySelector(".v"),b:r.querySelector(".bar i"),k:r.querySelector(".k"),chip:ch,cb:ch.querySelector("b"),ci:ch.querySelector("i"),open:false,last:{}}});
  all.addEventListener("toggle",()=>{for(const id in cell){cell[id].open=all.open;cell[id].last.n=cell[id].last.v=cell[id].last.w=cell[id].last.k=undefined}});
  wire(el,all,cell);
  const put=(id,n,v,frac,k,sv)=>{const c=cell[id];if(!c)return;
    if(c.last.sv!==sv){c.last.sv=sv;c.cb.innerHTML=sv}const cw=Math.max(0,Math.min(100,frac*100)).toFixed(1)+"%";if(c.last.cw!==cw){c.last.cw=cw;c.chip.style.setProperty("--f",cw)}
    const tt=(n+": "+v).replace(/<small>/g," · ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim()+(k?` (${k})`:"");if(c.last.tt!==tt){c.last.tt=tt;c.chip.title=tt}
    if(!c.open)return; // the full table is folded: skip its updates
    if(c.last.n!==n){c.last.n=n;c.n.innerHTML=n}if(c.last.v!==v){c.last.v=v;c.v.innerHTML=v}
    const w=Math.max(0,Math.min(100,frac*100)).toFixed(2)+"%";if(c.last.w!==w){c.last.w=w;c.b.style.width=w}
    if(c.last.k!==k){c.last.k=k;c.k.textContent=k}};
  const nm=(e,g)=>`<b>${e}</b><small>${g}</small>`,pct=f=>`${(f*100).toFixed(1)}%`;
  const U=(y,m,d)=>Date.UTC(y,m,d);
  function frame(){const now=new Date(),w=wall(now,getTz()),t=+w,Y_=w.getUTCFullYear(),M=w.getUTCMonth(),D=w.getUTCDate(),h=w.getUTCHours(),mi=w.getUTCMinutes(),se=w.getUTCSeconds(),ms=w.getUTCMilliseconds();
    const y0=U(Y_,0,1),y1=U(Y_+1,0,1),yf=(t-y0)/(y1-y0);
    const mil=Math.floor((Y_-1)/1000)+1,cen=Math.floor((Y_-1)/100)+1,dec=Math.floor(Y_/10)*10;
    put("mil",nm("Millennium","સહસ્રાબ્દી"),`${ORD(mil)} millennium CE<small>years ${(mil-1)*1000+1}–${mil*1000} · year ${Y_-(mil-1)*1000} of 1,000</small>`,(Y_-(mil-1)*1000-1+yf)/1000,`${Y_-(mil-1)*1000} / 1000`,ORD(mil));
    put("cen",nm("Century","સદી"),`${ORD(cen)} century<small>years ${(cen-1)*100+1}–${cen*100} · year ${Y_-(cen-1)*100} of 100</small>`,(Y_-(cen-1)*100-1+yf)/100,`${Y_-(cen-1)*100} / 100`,ORD(cen));
    put("dec",nm("Decade","દાયકો"),`The ${dec}s<small>year ${Y_-dec+1} of 10</small>`,(Y_-dec+yf)/10,`${Y_-dec+1} / 10`,`${dec}s`);
    const doy=Math.floor((U(Y_,M,D)-y0)/864e5)+1,ndy=(y1-y0)/864e5;
    put("year",nm("Year","વર્ષ"),`${Y_} CE<small>day ${doy} of ${ndy}${ndy===366?" (leap year)":""}</small>`,yf,`${doy} / ${ndy}`,`${Y_}`);
    // astronomical season from the tropical sun
    const n=+now/864e5+2440587.5-2451545,r=Math.PI/180,g=(357.528+.9856003*n)*r,lam=((280.460+.9856474*n+1.915*Math.sin(g)+.020*Math.sin(2*g))%360+360)%360;
    const si=Math.floor(lam/90),sf=(lam%90)/90;
    put("season",nm("Season","ઋતુ (પશ્ચિમી)"),`${SEAS[si][0]}<small>northern hemisphere, ${SEAS[si][1]}</small>`,sf,`${si+1} / 4`,SEAS[si][0]);
    const q=Math.floor(M/3),q0=U(Y_,q*3,1),q1=U(Y_,q*3+3,1);
    put("qtr",nm("Quarter","ત્રિમાસ"),`Q${q+1} ${Y_}<small>${MN[q*3].slice(0,3)}–${MN[q*3+2].slice(0,3)}</small>`,(t-q0)/(q1-q0),`${q+1} / 4`,`Q${q+1}`);
    const m0=U(Y_,M,1),m1=U(Y_,M+1,1),nd=(m1-m0)/864e5;
    put("month",nm("Month","મહિનો"),`${MN[M]}<small>${ORD(M+1)} month · day ${D} of ${nd}</small>`,(t-m0)/(m1-m0),`${D} / ${nd}`,MN[M].slice(0,3));
    const wd=w.getUTCDay(),iw=(wd+6)%7,thu=new Date(U(Y_,M,D)+(3-iw)*864e5),wy=thu.getUTCFullYear(),wk=Math.floor((+thu-U(wy,0,1))/864e5/7)+1,dayStart=U(Y_,M,D);
    put("week",nm("Week","અઠવાડિયું"),`ISO week ${wk}${wy!==Y_?` of ${wy}`:""}<small>day ${iw+1} of 7 (Monday first)</small>`,(iw+(t-dayStart)/864e5)/7,`${iw+1} / 7`,`W${wk}`);
    put("wday",nm("Weekday","વાર"),`${WD[wd]}<small>midnight to midnight</small>`,(t-dayStart)/864e5,pct((t-dayStart)/864e5),WD[wd].slice(0,3));
    put("date",nm("Date","તારીખ"),`${D} ${MN[M]} ${Y_}<small>changes at midnight, the vaar at sunrise</small>`,(t-dayStart)/864e5,`${h}h / 24`,`${D}`);
    const am=h<12;put("ampm",nm(am?"AM":"PM",am?"ante meridiem · before noon":"post meridiem · after noon"),`${am?"Morning half":"Afternoon and evening half"}<small>${am?"midnight to noon":"noon to midnight"}</small>`,((h%12)*3600+mi*60+se+ms/1000)/43200,am?"1 / 2":"2 / 2",(am?"AM":"PM"));
    put("hour",nm("Hour","કલાક"),`${pad(h)}:00 hour<small>${(h%12)||12} ${am?"am":"pm"} · hour ${h+1} of 24</small>`,(mi*60+se+ms/1000)/3600,`${h+1} / 24`,pad(h));
    put("min",nm("Minute","મિનિટ"),`${pad(h)}:${pad(mi)}<small>minute ${mi+1} of 60</small>`,(se+ms/1000)/60,`${mi+1} / 60`,pad(mi));
    put("s",nm("Second","સેકન્ડ"),`${pad(se)} seconds<small>second ${se+1} of 60</small>`,ms/1000,`${se+1} / 60`,pad(se));
    const ds=Math.floor(ms/100),cs=Math.floor(ms/10)%10;
    put("ds",nm("Tenth of a second","0.1 s"),`${ds}<small>10 make a second</small>`,(ms%100)/100,`${ds+1} / 10`,`${ds}`);
    put("cs",nm("Hundredth","0.01 s"),`${cs}<small>10 make a tenth</small>`,(ms%10)/10,`${cs+1} / 10`,`${cs}`);
    put("ms",nm("Millisecond","0.001 s"),`${pad(ms%10)}<small>10 make a hundredth; 1,000 make a second</small>`,(ms%10)/10,`${ms%10+1} / 10`,pad(ms%10));
    requestAnimationFrame(frame)}
  requestAnimationFrame(frame)}
return {mount,mountClock};})();
