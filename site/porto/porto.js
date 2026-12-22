/* PORTO — the satsang assistant on every page of the site. Loaded by site/sp.js.
   What it does, all in the browser:
   - reads the page aloud (the Rangdock3 reader, site/rd3.js), from a Listen button that is always on screen
   - opens any book the site knows (library, E-books, own PDFs), at a page
   - reads a book aloud, page by page (the books we hold as text, and the Vachanamrut)
   - finds where something is said: Vachanamrut, the book texts, kirtans in the kirtan books, bhajan recordings
   - plays bhajan recordings, opens a kirtan at its page
   - takes feedback by voice or typing and sends it to the site team (site/collab, as a comment)
   - speaks and listens in 23 languages (site/porto/lang.js); "Translate page" opens Google Translate
   Optional smart answers: with portoAI on in site/collab/config.js, questions also go to
   supabase/functions/porto, which answers in the visitor's language from the passages PORTO found.
   Data: data/porto/*.json from tools/porto/build.py. API: window.PORTO.{open,close,ask,say,stop}.
   Opt out on a page with window.SP_NO_PORTO=true. */
(function(){
"use strict";
if(window.PORTO||window.SP_NO_PORTO)return;
const me=document.currentScript&&document.currentScript.src;if(!me)return;
const ROOT=new URL("../../",me).href,DATA=ROOT+"data/porto/",V="?v=1";
window.PORTO={};

/* ---------------- small helpers ---------------- */
const $=(s,r)=>(r||document).querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}};
const put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const abs=u=>/^https?:/.test(u)?u:ROOT+u;
// digits of any Indian script -> 0-9
const DIG=/[\u0966-\u096f\u0ae6-\u0aef\u09e6-\u09ef\u0be6-\u0bef\u0c66-\u0c6f\u0ce6-\u0cef\u0d66-\u0d6f\u0a66-\u0a6f\u0b66-\u0b6f]/g;
const digits=s=>s.replace(DIG,c=>String((c.charCodeAt(0)&15)-6));
const dev2gu=s=>s.replace(/[\u0901-\u094d]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x180)); // Devanagari -> Gujarati letters
const gu2dev=s=>s.replace(/[\u0a81-\u0acd\u0ae6-\u0aef]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x180));
function scriptOf(s){const g=(s.match(/[\u0a80-\u0aff]/g)||[]).length,d=(s.match(/[\u0900-\u097f]/g)||[]).length,l=(s.match(/[A-Za-z]/g)||[]).length;
  return g>=d&&g>=l&&g?"gu":d>=l&&d?"hi":l?"en":"other"}
// a matching form that keeps string length, so places found in it are places in the original
const fold=s=>s.toLowerCase().replace(/[ીૂ]/g,c=>c==="ી"?"િ":"ુ").replace(/[\u200c\u200d]/g," ");
const tpl=(s,o)=>s.replace(/\{(\w+)\}/g,(m,k)=>o[k]!=null?o[k]:m);
const fetchJSON=(u)=>fetch(u,{credentials:"omit"}).then(r=>{if(!r.ok)throw new Error(r.status+" "+u);return r.json()});
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});

/* ---------------- language ---------------- */
let LANGS=[["en","English","en-IN","en"]],W={en:{}};
function pickLang(){const saved=get("porto-lang");if(saved)return saved;
  const ui=get("rd-ui"),sp=get("sp-lang");if(ui==="hi")return"hi";if(sp==="gu")return"gu";
  const n=(navigator.language||"en").toLowerCase().slice(0,2);return n}
let LANG="en";
const L=()=>LANGS.find(x=>x[0]===LANG)||LANGS[0];
const t=(k,o)=>{const s=(W[LANG]&&W[LANG][k])||W.en[k]||k;return o?tpl(s,o):s};

/* ---------------- data ---------------- */
let CAT=null,ROMAN=null,VACH=null,TRACKS=null;const TEXTS={};
const cat=()=>CAT||(CAT=fetchJSON(DATA+"catalog.json"+V));
const roman=()=>ROMAN||(ROMAN=fetchJSON(DATA+"roman.json"+V).catch(()=>({})));
const vach=()=>VACH||(VACH=fetchJSON(ROOT+"vachanamrut-concordance/data/text.json"+V));
const tracks=()=>TRACKS||(TRACKS=fetchJSON(DATA+"tracks.json"+V));
const bookText=id=>TEXTS[id]||(TEXTS[id]=fetchJSON(DATA+"books/"+id+".json"+V).then(j=>(j.fold=j.pages.map(fold),j)));

/* ---------------- speech out ---------------- */
const TTS={on:false,q:[],i:0,done:null};
const synth=window.speechSynthesis;
const voices=()=>{try{return synth.getVoices()||[]}catch(e){return[]}};
const voiceFor=p=>voices().find(v=>(v.lang||"").toLowerCase().replace("_","-").startsWith(p));
if(synth&&synth.addEventListener)synth.addEventListener("voiceschanged",()=>{});
// how to say one piece of text: Gujarati with a Gujarati voice, or with a Hindi voice in Devanagari letters when there is none
function voiced(text){const sc=scriptOf(text);let v;
  // the site voice (Sonic 3.6) reads Gujarati, Hindi and English as written
  if(window.SPVoice&&SPVoice.cloud())return{text,v:null,l:sc==="gu"?"gu-IN":sc==="hi"?"hi-IN":L()[2]};
  if(sc==="gu"){if((v=voiceFor("gu")))return{text,v,l:"gu-IN"};if((v=voiceFor("hi")))return{text:gu2dev(text),v,l:"hi-IN"};if((v=voiceFor("mr")))return{text:gu2dev(text),v,l:"mr-IN"};return null}
  if(sc==="hi"){const pref=LANG==="mr"||LANG==="ne"?LANG:"hi";if((v=voiceFor(pref)||voiceFor("hi")))return{text,v,l:v.lang};return null}
  const sr=L()[2];v=voiceFor(sr.toLowerCase())||voiceFor(LANG);if(v)return{text,v,l:sr};
  if(sc==="en"&&(v=voiceFor("en")))return{text,v,l:"en-IN"};return null}
// Chrome stops long utterances, so speak sentence by sentence
function chunks(s){const out=[];s=String(s).replace(/[⟦⟧]/g,"").replace(/〔[^〕]*〕/g,"").replace(/\s+/g," ").trim();
  for(let part of s.split(/(?<=[.!?।॥|;])\s+/)){
    while(part.length>230){let j=part.lastIndexOf(", ",220);if(j<80)j=part.lastIndexOf(" ",220);if(j<80)j=220;out.push(part.slice(0,j+1));part=part.slice(j+1).trim()}
    if(part)out.push(part)}
  return out.filter(x=>/[\p{L}\p{N}]/u.test(x))}
function stopReader(){const box=document.querySelector(".rd-say");if(box&&window.SPRD3)try{SPRD3.say()}catch(e){}}
function say(text,opt){opt=opt||{};if(!synth||!window.SpeechSynthesisUtterance)return false;
  stopSay(true);stopReader();const items=[];for(const p of [].concat(text))for(const c of chunks(p)){const x=voiced(c);if(x)items.push(Object.assign(x,{src:p,cap:c}))}
  if(!items.length){if(opt.warn)note(t("noVoice"));return false}
  TTS.on=true;TTS.q=items;TTS.i=0;TTS.each=opt.each||null;TTS.done=opt.done||null;paintStop();next();return true}
function next(){if(!TTS.on)return;const it=TTS.q[TTS.i];if(!it){const d=TTS.done;stopSay(true);d&&d();return}
  const u=new SpeechSynthesisUtterance(it.text);if(it.v)u.voice=it.v;u.lang=it.l;u.rate=+get("rd-rate","1.2")||1.2;
  u.onend=()=>{if(!TTS.on)return;TTS.i++;next()};u.onerror=()=>{if(!TTS.on)return;TTS.i++;next()};
  TTS.each&&TTS.each(it.src);if(J.on){jStop();jState("speak");caption("say",it.cap)}synth.speak(u);
  const nx=TTS.q[TTS.i+1];if(nx&&window.SPVoice)SPVoice.prefetch(nx.text,nx.l,u.rate)}
function stopSay(quiet){TTS.on=false;TTS.q=[];try{synth&&synth.cancel()}catch(e){}paintStop();if(!quiet)note(t("stopped"))}
addEventListener("pagehide",()=>{try{synth&&synth.cancel()}catch(e){}});
const speakOn=()=>(typeof J!=="undefined"&&J.on)||get("porto-speak","1")==="1";

/* ---------------- speech in ---------------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null,heard=false;
function listen(){if(rec){rec.stop();return}
  if(!SR){bot(esc(t("noMic")));return}
  stopSay(true);const r=new SR();rec=r;r.lang=L()[2];r.interimResults=true;r.continuous=false;r.maxAlternatives=1;heard=false;
  const inp=$(".porto-in input",PAN);inp.value="";inp.placeholder=t("listening");paintMic(true);
  r.onresult=e=>{let s="";for(let i=0;i<e.results.length;i++)s+=e.results[i][0].transcript;inp.value=s;heard=true};
  r.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed")bot(esc(t("noMic")))};
  r.onend=()=>{rec=null;paintMic(false);inp.placeholder=t("ph");if(heard&&inp.value.trim())submit(true)};
  try{r.start()}catch(e){rec=null;paintMic(false)}}

/* ---------------- the button and the panel ---------------- */
const IC={
 porto:'<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="currentColor" opacity=".14"/><path d="M16 6c-2.6 3-2.6 7 0 10 2.6-3 2.6-7 0-10z" fill="currentColor"/><path d="M7 13c.4 4 3.2 6.6 8.2 7-1-4-4-6.6-8.2-7zM25 13c-.4 4-3.2 6.6-8.2 7 1-4 4-6.6 8.2-7z" fill="currentColor" opacity=".75"/><path d="M8.5 22.5c4.3 2.4 10.7 2.4 15 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
 listen:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13.5v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="13" width="4.5" height="7" rx="2"/><rect x="16.5" y="13" width="4.5" height="7" rx="2"/></svg>',
 mic:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
 send:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l16-8-6 16-2.5-6.5z"/></svg>',
 close:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 stop:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
 wave:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>',
 globe:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/></svg>'
};
let BAR=null,PAN=null,LOG=null,FB=null;

function css(){if($("#porto-css"))return;const l=document.createElement("link");l.id="porto-css";l.rel="stylesheet";l.href=new URL("porto.css"+V,me).href;document.head.appendChild(l)}
function buildBar(){BAR=document.createElement("div");BAR.className="porto-bar";BAR.setAttribute("data-no-books","");BAR.setAttribute("role","group");BAR.setAttribute("aria-label","PORTO");
  BAR.innerHTML=`<button type="button" class="porto-listen" data-b="listen">${IC.listen}<span></span></button><button type="button" class="porto-hf" data-b="hf" aria-pressed="false">${IC.wave}</button><button type="button" class="porto-fab" data-b="porto" aria-haspopup="dialog" aria-expanded="false">${IC.porto}<b>PORTO</b></button>`;
  BAR.addEventListener("click",e=>{const b=e.target.closest("[data-b]");if(!b)return;
    if(b.dataset.b==="porto")PAN&&!PAN.hidden?close():open();
    else if(b.dataset.b==="hf")jarvis();
    else readPage()});
  document.body.appendChild(BAR);paintBar()}
function paintBar(){if(!BAR)return;const s=$(".porto-listen span",BAR);s.textContent=t("listen");$(".porto-listen",BAR).setAttribute("aria-label",t("listen")+" · "+t("c_read"));
  $(".porto-fab",BAR).setAttribute("aria-label","PORTO · "+t("sub"));const hf=$(".porto-hf",BAR);hf.setAttribute("aria-label",t("j_name"));hf.title=t("j_name")+" (Alt+J)"}
function buildPan(){PAN=document.createElement("section");PAN.className="porto-pan";PAN.setAttribute("data-no-books","");PAN.setAttribute("data-no-motion","");PAN.hidden=true;PAN.setAttribute("role","dialog");PAN.setAttribute("aria-label","PORTO");
  PAN.innerHTML=`<header><span class="porto-av">${IC.porto}</span><div class="porto-tt"><b>PORTO</b><small></small></div>
    <label class="porto-lang" title="Language">${IC.globe}<select aria-label="Language"></select></label>
    <button type="button" class="porto-x" data-a="stop" hidden>${IC.stop}</button><button type="button" class="porto-x" data-a="close">${IC.close}</button></header>
   <div class="porto-log" aria-live="polite"></div>
   <div class="porto-chips"></div>
   <label class="porto-spk"><input type="checkbox"> <span></span></label>
   <form class="porto-in" autocomplete="off"><button type="button" class="porto-mic" data-a="mic">${IC.mic}</button><input type="text" enterkeyhint="send" maxlength="600"><button type="submit" class="porto-go">${IC.send}</button></form>`;
  document.body.appendChild(PAN);LOG=$(".porto-log",PAN);
  const sel=$("select",PAN);sel.innerHTML=LANGS.map(l=>`<option value="${l[0]}">${esc(l[1])}</option>`).join("");
  sel.addEventListener("change",()=>{LANG=sel.value;put("porto-lang",LANG);paint();bot(esc(t("hello")),{speak:t("hello")})});
  const spk=$(".porto-spk input",PAN);spk.checked=speakOn();spk.addEventListener("change",()=>{put("porto-speak",spk.checked?"1":"0");if(!spk.checked)stopSay(true)});
  $(".porto-in",PAN).addEventListener("submit",e=>{e.preventDefault();submit(false)});
  PAN.addEventListener("click",onClick);
  PAN.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close()}});
  paint()}
function paint(){if(!PAN)return;const l=L();PAN.setAttribute("dir",l[4]?"rtl":"ltr");PAN.setAttribute("lang",l[0]);
  $(".porto-tt small",PAN).textContent=t("sub");$("select",PAN).value=LANG;$(".porto-in input",PAN).placeholder=t("ph");
  $(".porto-spk span",PAN).textContent=t("speak");$('[data-a="close"]',PAN).setAttribute("aria-label",t("close"));$('[data-a="stop"]',PAN).setAttribute("aria-label",t("stopAll"));
  $(".porto-mic",PAN).setAttribute("aria-label",t("mic"));$(".porto-go",PAN).setAttribute("aria-label",t("sendQ"));$(".porto-lang",PAN).title=t("lang");
  $(".porto-chips",PAN).innerHTML=["jarvis","read","open","find","bhajan","fb","tr"].map(k=>`<button type="button" data-a="chip" data-c="${k}">${esc(k==="jarvis"?t("j_name"):t("c_"+k))}</button>`).join("");
  paintBar()}
function paintMic(on){if(!PAN)return;const m=$(".porto-mic",PAN);m.classList.toggle("on",on);m.setAttribute("aria-pressed",on)}
function paintStop(){if(!PAN)return;$('[data-a="stop"]',PAN).hidden=!TTS.on}
async function open(){if(!PAN)await boot();PAN.hidden=false;BAR&&$(".porto-fab",BAR).setAttribute("aria-expanded","true");document.documentElement.classList.add("porto-open");
  if(!LOG.childElementCount){bot(esc(t("hello")));flushFeedback()}
  setTimeout(()=>$(".porto-in input",PAN).focus(),30)}
function close(){if(!PAN)return;PAN.hidden=true;if(rec)rec.stop();BAR&&$(".porto-fab",BAR).setAttribute("aria-expanded","false");document.documentElement.classList.remove("porto-open");BAR&&$(".porto-fab",BAR).focus()}

/* ---------------- messages ---------------- */
function bubble(who,html){const d=document.createElement("div");d.className="porto-m porto-"+who;d.innerHTML=html;LOG.appendChild(d);
  while(LOG.childElementCount>60)LOG.firstElementChild.remove();d.scrollIntoView({block:"nearest"});LOG.scrollTop=LOG.scrollHeight;return d}
const you=s=>bubble("you",esc(s));
function bot(html,o){const d=bubble("bot",html);if(o&&o.speak&&speakOn())say(o.speak);return d}
const note=s=>bubble("note",esc(s));

/* ---------------- understanding what was asked ---------------- */
const RX={
 stop:/^(stop|pause|quiet|silence|બંધ|રોકો|અટકો|ચૂપ|रुको|रोको|बंद|बस|थांबा)\b/i,
 help:/^(help|\?|મદદ|मदद|सहायता)$/i,
 fb:/(feedback|suggestion|suggest|complain|complaint|report a|પ્રતિભાવ|સૂચન|ફરિયાદ|અભિપ્રાય|प्रतिक्रिया|सुझाव|शिकायत|अभिप्राय|फ़ीडबैक|फीडबैक)/i,
 tr:/(translate|translation|અનુવાદ|ભાષાંતર|अनुवाद|भाषांतर)/i,
 read:/(\bread\b|\bspeak\b|recite|narrate|સંભળાવ|વાંચ|बोलो|पढ़|पढो|पढ़ो|सुनाओ|सुनाइए|वाचा|वाचून)/i,
 open:/(\bopen\b|\bshow\b|go to|take me|ખોલ|બતાવ|લઈ જા|खोल|दिखा|ले चलो|उघड)/i,
 bhajan:/(bhajan|kirtan|kirtans|bhajans|song|\bplay\b|ભજન|કીર્તન|વગાડ|ગાઓ|भजन|कीर्तन|गाना|बजाओ|चलाओ)/i,
 find:/(find|search|where|reference|refs?\b|mention|શોધ|સંદર્ભ|ક્યાં|ઉલ્લેખ|खोज|ढूंढ|ढूँढ|संदर्भ|कहाँ|कहां|शोध)/i,
 thisPage:/(this page|the page|page aloud|આ પાન|પેજ|यह पेज|यह पृष्ठ|इस पेज|हे पान)/i
};
const PAGE_RX=/(?:\bpage|\bpg\.?|\bp\.|પાન(?:ું|ા|ે)?|પૃષ્ઠ|પેજ|पृष्ठ|पेज|पन्ना|पान)\s*(?:no\.?|number|નં\.?|क्रमांक)?\s*(\d{1,4})/i;
const FILLER=/\b(please|can you|could you|would you|for me|me|the|a|an|book|books|of|in|on|about|to|from|all|which|what|is|are|said|says|say|kindly|now)\b|(કૃપા કરી|મને|માં|પુસ્તક|વિશે|નો|ની|નું|ના|ને|કરો|કરી|આપો|જોઈએ|बताओ|मुझे|में|पुस्तक|के बारे|का|की|के|को|करो|कीजिए|दीजिए)/gi;
// take out the command word (the whole word it is part of) and filler words, keep what is to be found
function strip(s,rx){return s.replace(new RegExp("[\\p{L}\\p{M}]*(?:"+rx.source+")[\\p{L}\\p{M}]*","giu"),"").replace(FILLER," ").replace(/[?!.,;:“”"'()]/g," ").replace(/\s+/g," ").trim()}

const VSEC=[["GP",["gadhada pratham","gadhada prathama","gadhada first","gadhada 1st","gadhada i ","gp","ગઢડા પ્રથમ","ગઢડા પ્ર","गढडा प्रथम"]],["S",["sarangpur","સારંગપુર","सारंगपुर"]],
 ["K",["kariyani","kariani","કારિયાણી","कारियाणी"]],["L",["loya","લોયા","लोया"]],["P",["panchala","પંચાળા","पंचाळा","पंचाला"]],["GM",["gadhada madhya","gadhada middle","gm","ગઢડા મધ્ય","गढडा मध्य"]],
 ["V",["vartal","vadtal","વરતાલ","વડતાલ","वरताल","वडताल"]],["A",["amdavad","ahmedabad","અમદાવાદ","अमदावाद","अहमदाबाद"]],["AS",["ashlali","અશ્લાલી","अश्लाली"]],
 ["J",["jetalpur","જેતલપુર","जेतलपुर"]],["GA",["gadhada antya","gadhada last","ga","ગઢડા અંત્ય","गढडा अंत्य"]]];
function vachRef(s){s=digits(s.toLowerCase());
  for(const [k,names] of VSEC)for(const n of names){const rx=new RegExp("(?:^|[^a-z\\u0a80-\\u0aff])"+n.trim().replace(/\s+/g,"\\s*")+"\\s*(?:no\\.?|number|નં\\.?)?\\s*[-:]?\\s*(\\d{1,3})(?!\\d)","i");
    const m=s.match(rx);if(m)return k+"-"+(+m[1])}
  return null}

function normTitle(s){return digits(dev2gu(String(s||"").toLowerCase())).replace(/\(.*?\)/g," ").replace(/[·:,.'’\-–—/]/g," ").replace(/\b(part|vol|volume|bhag)\b|ભાગ|भाग/g," ").replace(/\s+/g," ").trim()}
function findBook(q,books){const s=" "+normTitle(q)+" ";let best=null,bestLen=0;
  for(const b of books){const al=[];const en=normTitle(b.en),gu=normTitle(b.gu);
    if(en)al.push(en);if(gu)al.push(gu);al.push(b.id.replace(/-/g," "));
    for(const a of al){if(a.length<4)continue;
      if(s.includes(" "+a+" ")||(a.length>8&&s.includes(a))){const score=a.length+(b.text?3:0);if(score>bestLen){best=b;bestLen=score}}
      else{// the name without its part number: "satsang prabha" -> part 1
        const base=a.replace(/\s\d+$/,"");if(base!==a&&base.length>5&&s.includes(" "+base+" ")&&base.length>bestLen-1&&!best){best=b;bestLen=base.length}}}}
  return best}

async function submit(byVoice){const inp=$(".porto-in input",PAN);const q=inp.value.trim();if(!q)return;inp.value="";you(q);
  if(byVoice&&!speakOn()){$(".porto-spk input",PAN).checked=true;put("porto-speak","1")}
  try{await handle(q)}catch(e){console.warn("PORTO",e);bot(esc(t("none",{q})))}}

async function handle(q){
  if(FB){return takeFeedback(q)}
  const s=digits(q);
  if(RX.stop.test(s)){stopSay();return}
  if(JRX.on.test(s)&&!J.on){jarvis(true);return}
  if(RX.help.test(s)){bot(esc(t("hello")),{speak:t("hello")});return}
  if(RX.fb.test(s)){const rest=strip(s,RX.fb);if(rest.length>12)return confirmFeedback(q);FB=true;bot(esc(t("fbAsk")),{speak:t("fbAsk")});return}
  if(RX.tr.test(s)){return translateMenu(s)}
  const C=await cat();
  const vref=vachRef(s);const pm=s.match(PAGE_RX);const page=pm?+pm[1]:0;
  const book=vref?null:findBook(s.replace(PAGE_RX," "),C.books);
  const wantsRead=RX.read.test(s),wantsOpen=RX.open.test(s),wantsBhajan=RX.bhajan.test(s);
  if(vref){if(wantsOpen&&!wantsRead){location.href=ROOT+"vachanamrut-concordance/#v-"+vref;return}return readVach(vref)}
  if(book&&RX.find.test(s)){const term=strip(s.replace(PAGE_RX," "),RX.find);const nm=[normTitle(book.en),normTitle(book.gu)];
    let rest=normTitle(term);for(const n of nm)if(n)rest=rest.replace(n,"").replace(n.replace(/\s\d+$/,""),"");rest=rest.trim();
    if(rest)return findAll(rest,false,book)}
  if(book&&(wantsRead||wantsOpen||page)){
    if(wantsRead||(page&&!wantsOpen))return readBook(book,page||1);
    return openBook(book,page)}
  if(wantsRead&&!book&&(RX.thisPage.test(s)||strip(s,RX.read).length<3))return readPage();
  if(wantsOpen){const pg=C.pages.find(p=>{const a=normTitle(p.en),b=normTitle(p.gu);const x=" "+normTitle(s)+" ";return(a.length>3&&x.includes(" "+a))||(b.length>2&&x.includes(b))});
    if(pg){bot(esc(t("goPage",{b:LANG==="gu"?pg.gu:pg.en})));location.href=ROOT+pg.u;return}
    if(book)return openBook(book,page)}
  if(wantsBhajan)return findBhajan(strip(s,RX.bhajan));
  if(book&&!RX.find.test(s))return openBook(book,page);
  const term=strip(s,RX.find);
  if(aiOn())return askAI(q,term||q);
  return findAll(term||q)}

/* ---------------- read this page ---------------- */
function readPage(){if(window.SPRD3&&!document.querySelector(".rd-say")){stopSay(true);SPRD3.say();if(PAN&&!PAN.hidden)note(t("pageRead"));return}
  if(document.querySelector(".rd-say")){SPRD3.say();return}
  // no Rangdock3 on this page: read the main text ourselves
  const m=document.querySelector("main")||document.body;const parts=[...m.querySelectorAll("h1,h2,h3,p,li")].filter(e=>e.offsetParent&&!e.closest(".porto-pan,nav")).map(e=>e.innerText.trim()).filter(Boolean);
  if(!say(parts,{warn:true}))open()}

/* ---------------- books ---------------- */
function bookName(b){return LANG==="gu"&&b.gu?b.gu:(b.en||b.gu)}
function bookLink(b,page){if(b.site)return abs(b.site);if(b.pdf)return abs(b.pdf)+(page?"#page="+page:"");if(b.url)return b.url+(page&&/\.pdf($|\?)/i.test(b.url)?"#page="+page:"");return abs(b.lib||"vachanamrut-concordance/library.html")}
function openBook(b,page){const u=bookLink(b,page);window.open(u,"_blank","noopener");
  bot(`${esc(t("opened",{b:bookName(b)}))} <a href="${esc(u)}" target="_blank" rel="noopener">${esc(t("open"))} ↗</a>`,{speak:t("opened",{b:bookName(b)})})}
async function chooseBook(){const C=await cat();const list=C.books.filter(b=>b.text);
  const d=bot(`<p>${esc(t("whichBook"))}</p><div class="porto-list">${list.map(b=>`<button type="button" data-a="readbook" data-b="${esc(b.id)}">${esc(bookName(b))}</button>`).join("")}
   <button type="button" data-a="vach" data-v="GP-1">${esc(t("vach"))}</button></div>`,{speak:t("whichBook")});return d}
let READER=null; // {id,p,el}
async function readBook(b,page){
  if(b.text==="vachanamrut")return readVach("GP-"+(page||1));
  if(!b.text){openBook(b,page);note(t("noText",{b:bookName(b)}));return}
  const j=await bookText(b.text);const n=j.pages.length;let p=Math.min(Math.max(1,page||1),n);
  // skip blank pages
  while(p<n&&!j.pages[p-1].trim())p++;
  const el=bot("");READER={b,p,el,n};renderPage(true)}
function renderPage(speak){const R=READER;if(!R)return;bookText(R.b.text).then(j=>{const txt=j.pages[R.p-1]||"";
  R.el.innerHTML=`<div class="porto-book"><div class="porto-bh"><b>${esc(t("reading",{b:bookName(R.b),p:R.p,n:R.n}))}</b></div>
   <div class="porto-txt" lang="gu">${txt.split("\n").map(x=>`<p>${esc(x)}</p>`).join("")}</div>
   <div class="porto-acts"><button type="button" data-a="pg" data-d="-1" ${R.p<=1?"disabled":""}>‹ ${esc(t("prev"))}</button>
   <button type="button" data-a="pgsay">${IC.listen} ${esc(t("readAloud"))}</button>
   <button type="button" data-a="pg" data-d="1" ${R.p>=R.n?"disabled":""}>${esc(t("next"))} ›</button>
   <a href="${esc(bookLink(R.b,R.p))}" target="_blank" rel="noopener">${esc(t("open"))} PDF ↗</a></div></div>`;
  LOG.scrollTop=LOG.scrollHeight;if(speak)sayPage()})}
function sayPage(){const R=READER;if(!R)return;bookText(R.b.text).then(j=>{const paras=(j.pages[R.p-1]||"").split("\n").filter(x=>x.trim().length>1);
  const ps=[...R.el.querySelectorAll(".porto-txt p")];
  say(paras,{warn:true,each:src=>{ps.forEach(p=>p.classList.toggle("on",p.textContent===src));const on=ps.find(p=>p.textContent===src);on&&on.scrollIntoView({block:"nearest"})},
    done:()=>{if(READER===R&&R.p<R.n){R.p++;renderPage(true)}}})})}

const vclean=s=>String(s).replace(/<[^>]+>/g,"").replace(/[⟦⟧]/g,"").replace(/〔[^〕]*〕/g,"");
async function readVach(id){const D=await vach();const v=D.v.find(x=>x.id===id)||D.v.find(x=>x.id===id.replace(/-0*/,"-"));
  if(!v){bot(esc(t("none",{q:id})));return}
  const sec=D.sections.find(s=>s.k===v.sec)||{};const title=`${LANG==="gu"?sec.gu:sec.en} ${v.n||""} · ${v.title||""}`;
  const paras=v.paras.map(p=>vclean(p[1]));
  const el=bot(`<div class="porto-book"><div class="porto-bh"><b>${esc(t("vach"))}: ${esc(title)}</b></div>
   <div class="porto-txt" lang="gu">${paras.map(x=>`<p>${esc(x)}</p>`).join("")}</div>
   <div class="porto-acts"><button type="button" data-a="vsay">${IC.listen} ${esc(t("readAloud"))}</button><a href="${esc(ROOT+"vachanamrut-concordance/#v-"+v.id)}">${esc(t("openReader"))} ↗</a></div></div>`);
  READER=null;el._paras=paras;sayEl(el)}
function sayEl(el){const ps=[...el.querySelectorAll(".porto-txt p")];
  say(el._paras,{warn:true,each:src=>{ps.forEach(p=>p.classList.toggle("on",p.textContent===src));const on=ps.find(p=>p.textContent===src);on&&on.scrollIntoView({block:"nearest"})}})}

/* ---------------- finding references ---------------- */
async function terms(q){q=digits(q.trim());const sc=scriptOf(q);let words=q.split(/\s+/).filter(w=>w.length>1);
  if(sc==="hi")words=words.map(dev2gu);
  else if(sc==="en"){const R=await roman();words=words.map(w=>{const k=w.toLowerCase().replace(/[^a-z]/g,"");return R[k]||R[k.replace(/a$/,"")]||R[k+"a"]||w})}
  return words.map(fold).filter(w=>w.length>1)}
function snippet(orig,f,ws){let i=-1,len=0;const ph=ws.join(" ");if(ws.length>1&&(i=f.indexOf(ph))>=0)len=ph.length;else for(const w of ws){const k=f.indexOf(w);if(k>=0&&(i<0||k<i)){i=k;len=w.length}}if(i<0)return esc(orig.slice(0,160));
  const a=Math.max(0,orig.lastIndexOf(" ",Math.max(0,i-80))),b=Math.min(orig.length,i+len+120);
  let out=esc(orig.slice(a,i))+"<mark>"+esc(orig.slice(i,i+len))+"</mark>"+esc(orig.slice(i+len,b));return(a>0?"… ":"")+out+(b<orig.length?" …":"")}
const hasAll=(f,ws)=>ws.every(w=>f.includes(w));
async function findAll(q,quiet,only){const ws=await terms(q);if(!ws.length){chooseBook();return[]}
  const box=bot(`<p class="porto-wait">${esc(t("searching"))}</p>`);const groups={vach:[],kir:[],book:[],title:[]};const passages=[];
  const C=await cat();
  const onlyV=only&&only.text==="vachanamrut";
  if(!only||onlyV){if(!onlyV){
  // titles of books
  for(const b of C.books){const f=fold((b.en||"")+" "+(b.gu||""));if(hasAll(f,ws)||hasAll(f,q.toLowerCase().split(/\s+/).filter(Boolean)))groups.title.push(b)}
  // kirtans by their first line
  for(const k of C.kirtans){const f=fold(k[0]);if(hasAll(f,ws))groups.kir.push(k)}
  }
  // Vachanamrut
  try{const D=await vach();for(const v of D.v)for(const p of v.paras){const o=vclean(p[1]),f=fold(o);if(hasAll(f,ws)){groups.vach.push({v,o,f});break}}}catch(e){}
  }
  render();
  // the book texts, one by one
  for(const b of C.books.filter(x=>x.text&&x.text!=="vachanamrut"&&(!only||x===only))){const w=box.querySelector(".porto-wait");if(w)w.textContent=t("searchBooks",{b:bookName(b)});
    try{const j=await bookText(b.text);j.fold.forEach((f,i)=>{if(hasAll(f,ws))groups.book.push({b,p:i+1,o:j.pages[i],f})})}catch(e){}}
  const ph=ws.join(" ");if(ws.length>1)for(const k of["vach","book"])groups[k].sort((a,b)=>(b.f.includes(ph)?1:0)-(a.f.includes(ph)?1:0));
  render(true);return passages;
  function render(done){const n=groups.vach.length+groups.kir.length+groups.book.length;
    let h=`<p>${esc(n?t("found",{n,q}):done?t("none",{q}):t("searching"))}</p>`;if(!done)h+=`<p class="porto-wait">${esc(t("searching"))}</p>`;
    const sec=(title,items,fn,key)=>{if(!items.length)return"";const show=items.slice(0,5);return`<div class="porto-g"><h4>${esc(title)} · ${items.length}</h4><ul>${show.map(fn).join("")}</ul>${items.length>5?`<button type="button" class="porto-more" data-a="more" data-k="${key}">${esc(t("more",{n:items.length}))}</button>`:""}</div>`};
    const vfn=x=>`<li><button type="button" class="porto-ref" data-a="vach" data-v="${esc(x.v.id)}"><b>${esc(x.v.id)}</b> ${esc(x.v.title||"")}</button><div class="porto-sn" lang="gu">${snippet(x.o,x.f,ws)}</div></li>`;
    const kfn=k=>{const kb=C.kirtanBooks[k[2]]||[k[2],k[2],""];return`<li><button type="button" class="porto-ref" data-a="url" data-u="${esc(kb[2]+(k[4]?"#page="+k[4]:""))}" lang="gu"><b>${esc(k[0])}</b></button><div class="porto-sn">${esc(k[1]?k[1]+" · ":"")}${esc(kb[0])}${k[3]?", p. "+k[3]:""}</div></li>`};
    const bfn=x=>`<li><button type="button" class="porto-ref" data-a="readbook" data-b="${esc(x.b.id)}" data-p="${x.p}"><b>${esc(bookName(x.b))}</b> · ${esc(t("pg",{p:x.p}))}</button><div class="porto-sn" lang="gu">${snippet(x.o,x.f,ws)}</div></li>`;
    const tfn=b=>`<li><button type="button" class="porto-ref" data-a="${b.text?"readbook":"openbook"}" data-b="${esc(b.id)}"><b>${esc(bookName(b))}</b></button></li>`;
    h+=sec(t("vach"),groups.vach,vfn,"vach")+sec(t("books"),groups.book,bfn,"book")+sec(t("kirtans"),groups.kir,kfn,"kir")+sec(t("books")+" ("+t("open")+")",groups.title,tfn,"title");
    box.innerHTML=h;box._all={groups,vfn,kfn,bfn,tfn};LOG.scrollTop=LOG.scrollHeight;
    passages.length=0;for(const x of groups.vach.slice(0,4))passages.push({book:"Vachanamrut "+x.v.id,page:String(x.v.p0||""),text:x.o.slice(0,1200)});
    for(const x of groups.book.slice(0,4))passages.push({book:x.b.en,page:String(x.p),text:x.o.slice(0,1200)});
    if(done&&speakOn())say(n?t("found",{n,q}):t("none",{q}))}}

/* ---------------- bhajans and kirtans ---------------- */
let AUDIO=null;
async function findBhajan(q){const C=await cat();if(!q){q=""}
  const ws=q?await terms(q):[];const lat=q.toLowerCase().split(/\s+/).filter(w=>w.length>1);
  const kir=ws.length?C.kirtans.filter(k=>hasAll(fold(k[0]+" "+k[1]),ws)||hasAll(fold(k[0]+" "+k[1]),lat)):[];
  let trk=[];try{const T=await tracks();for(const al of T.albums)for(const tr of al[3]){const f=(tr[0]+" "+al[0]+" "+al[1]).toLowerCase();if(!lat.length||lat.every(w=>f.includes(w)))trk.push([tr[0],al[0],al[1],T.base+tr[1]]);if(!lat.length&&trk.length>=8)break}}catch(e){}
  const n=kir.length+trk.length;
  let h=`<p>${esc(n?t("found",{n,q:q||t("c_bhajan")}):t("none",{q}))}</p>`;
  if(trk.length)h+=`<div class="porto-g"><h4>${esc(t("bhajans"))} · ${trk.length}</h4><ul>${trk.slice(0,8).map(x=>`<li><button type="button" class="porto-ref" data-a="play" data-u="${esc(x[3])}" data-t="${esc(x[0])}">▶ <b>${esc(x[0])}</b></button><div class="porto-sn">${esc(x[1])}${x[2]?" · "+esc(x[2]):""}</div></li>`).join("")}</ul></div>`;
  if(kir.length)h+=`<div class="porto-g"><h4>${esc(t("kirtans"))} · ${kir.length}</h4><ul>${kir.slice(0,8).map(k=>{const kb=C.kirtanBooks[k[2]]||[k[2],"",""];return`<li><button type="button" class="porto-ref" data-a="url" data-u="${esc(kb[2]+(k[4]?"#page="+k[4]:""))}" lang="gu"><b>${esc(k[0])}</b></button><div class="porto-sn">${esc(k[1]?k[1]+" · ":"")}${esc(kb[0])}${k[3]?", p. "+k[3]:""}</div></li>`}).join("")}</ul></div>`;
  h+=`<p><a href="${esc(ROOT+"audio.html")}">${esc(t("c_bhajan"))} ↗</a> · <a href="${esc(C.audioSrc||"https://www.swaminarayan.faith/bhaktisound/")}" target="_blank" rel="noopener">Bhakti Sound ↗</a></p>`;
  bot(h,{speak:n?t("found",{n,q:q||t("c_bhajan")}):t("none",{q})})}
function play(u,title,btn){stopSay(true);stopReader();if(!/^https:\/\/www\.swaminarayan\.faith\//.test(u))return;
  if(!AUDIO){AUDIO=document.createElement("audio");AUDIO.controls=true;AUDIO.preload="none";AUDIO.className="porto-audio"}
  AUDIO.src=u;AUDIO.title=title;btn.closest("li").appendChild(AUDIO);AUDIO.play().catch(()=>{})}

/* ---------------- feedback ---------------- */
function feedbackProblem(s){if(/https?:\/\/|www\.|\.(com|net|org|in|io|ru|xyz)\b/i.test(s))return true;
  if(/\d[\d\s-]{8,}\d/.test(s))return true;if(/[\w.+-]+@[\w-]+\.[\w.]+/.test(s))return true;
  if(window.SPC&&SPC.scanText){try{const w=SPC.scanText(s);if(w&&w.length)return true}catch(e){}}return false}
function takeFeedback(q){FB=false;if(/^(cancel|no|રદ|ના|रद्द|नहीं)$/i.test(q.trim()))return note(t("stopped"));confirmFeedback(q)}
function confirmFeedback(q){const text=q.replace(/^\s*(feedback|પ્રતિભાવ|प्रतिक्रिया)\s*[:,-]?\s*/i,"").trim();
  if(text.length<6){FB=true;bot(esc(t("fbShort")));return}
  if(feedbackProblem(text)){FB=true;bot(esc(t("fbBad")),{speak:t("fbBad")});return}
  const d=bot(`<p>${esc(t("fbConfirm"))}</p><blockquote>${esc(text)}</blockquote><div class="porto-acts"><button type="button" class="porto-pri" data-a="fbsend">${esc(t("send"))}</button><button type="button" data-a="fbno">${esc(t("cancel"))}</button></div>`,{speak:t("fbConfirm")});
  d._fb=text}
async function sendFeedback(text){const item={text,page:location.pathname+location.hash,title:document.title,at:new Date().toISOString(),lang:LANG};
  if(await postFeedback(item))return bot(esc(t("fbSent")),{speak:t("fbSent")});
  const list=JSON.parse(get("porto-fb","[]")||"[]");list.push(item);put("porto-fb",JSON.stringify(list.slice(-20)));
  bot(`${esc(t("fbSaved"))} <a href="${esc(ROOT+"login.html")}">${esc(t("signIn"))} ↗</a>`,{speak:t("fbSaved")})}
async function postFeedback(item){try{
  if(!window.SPC){if(!window.SPC_CONFIG)await loadScript(ROOT+"site/collab/config.js");await loadScript(ROOT+"site/collab/store.js")}
  await SPC.whenReady();const s=await SPC.session();if(!s||s.guest||!SPC.verified(s))return false;
  await SPC.createContribution({kind:"comment",page:SPC.pageKey?SPC.pageKey():location.pathname,title:"PORTO feedback",anchor_label:"PORTO feedback",
    body:`${item.text}\n\n(Said to PORTO on "${item.title}", ${item.page}, language ${item.lang})`});return true}catch(e){console.warn("PORTO feedback",e);return false}}
async function flushFeedback(){const list=JSON.parse(get("porto-fb","[]")||"[]");if(!list.length)return;const left=[];
  for(const it of list){if(!(await postFeedback(it)))left.push(it)}put("porto-fb",left.length?JSON.stringify(left):null);if(left.length<list.length)note(t("fbSent"))}

/* ---------------- translate the page ---------------- */
function translateMenu(s){const named=LANGS.find(l=>s.toLowerCase().includes(l[1].toLowerCase())||new RegExp("\\b"+({gu:"gujarati",hi:"hindi",mr:"marathi",bn:"bengali|bangla",ta:"tamil",te:"telugu",kn:"kannada",ml:"malayalam",pa:"punjabi",or:"odia|oriya",ur:"urdu",ne:"nepali",es:"spanish",fr:"french",de:"german",pt:"portuguese",it:"italian",ru:"russian",ar:"arabic",zh:"chinese",ja:"japanese",sw:"swahili",en:"english"}[l[0]]||"^$")+"\\b","i").test(s));
  if(named)return translateTo(named[3]);
  bot(`<p>${esc(t("trAsk"))}</p><div class="porto-list">${LANGS.map(l=>`<button type="button" data-a="tr" data-l="${l[3]}">${esc(l[1])}</button>`).join("")}</div>`)}
function translateTo(code){if(!/^https:/.test(location.href)){note(t("trLocal"));return}
  const l=LANGS.find(x=>x[3]===code);note("Google Translate → "+(l?l[1]:code)+" ↗");
  window.open("https://translate.google.com/translate?sl=auto&tl="+encodeURIComponent(code)+"&u="+encodeURIComponent(location.href),"_blank","noopener")}

/* ---------------- smart answers (optional) ---------------- */
const aiOn=()=>{const c=window.SPC_CONFIG;return!!(c&&c.portoAI&&c.supabaseUrl&&c.supabaseAnonKey)};
async function askAI(q,term){const passages=["gu","hi","en"].includes(scriptOf(term))?await findAll(term,true):[];const C=await cat();const c=window.SPC_CONFIG;
  const main=(document.querySelector("main")||document.body).innerText.slice(0,6000);
  const wait=bot(`<p class="porto-wait">…</p>`);
  try{const r=await fetch(c.supabaseUrl.replace(/\/$/,"")+"/functions/v1/porto",{method:"POST",headers:{"content-type":"application/json",apikey:c.supabaseAnonKey,authorization:"Bearer "+c.supabaseAnonKey},
      body:JSON.stringify({q,lang:L()[1],page:{title:document.title,url:location.href,text:main},passages:passages.slice(0,8),books:C.books.filter(b=>b.text||b.pdf).map(b=>b.en)})});
    const j=await r.json();if(!r.ok||j.error)throw new Error(j.error||r.status);
    wait.innerHTML=esc(j.answer||"").replace(/\n/g,"<br>")||esc(t("none",{q}));if(j.answer&&speakOn())say(j.answer);
    const b=j.book?findBook(j.book,C.books):null;
    if(j.action==="read_page")readPage();else if(j.action==="stop")stopSay();
    else if((j.action==="read_book"||j.action==="open_book")&&b)j.action==="read_book"?readBook(b,j.page||1):openBook(b,j.page||0);
    else if(j.action==="feedback"&&j.feedback)confirmFeedback(j.feedback);
    else if(j.action==="bhajan")findBhajan((j.search||[]).join(" ")||term);
    else if(!passages.length&&j.search&&j.search.length)findAll(j.search.join(" "))}
  catch(e){wait.innerHTML=esc(t("aiErr"))}}

/* ---------------- Jarvis mode: hands-free, eyes-free ----------------
   For anyone who cannot look at or touch the screen (blind, driving, cooking) and, with the captions, for the deaf.
   PORTO reads the page title and its sections, then listens: a section number or name, "next", "previous",
   "repeat", "stop", "continue", "sections", "more", "help", "exit" — or any PORTO request (read a Vachanamrut,
   find a word, open a book). After each section it asks again. Everything said and heard is shown as captions.
   Without a microphone: keys 1–9, N, P, R, S, Esc. The mode stays on from page to page (localStorage porto-jarvis);
   browsers need one tap or key press on each new page before they allow speech, so a large prompt asks for it. */
const J={on:false,secs:[],i:-1,rec:null,want:false,listening:false,page:0,cap:null,gate:null};
const NUMW={en:["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty"],
 gu:["શૂન્ય","એક","બે","ત્રણ","ચાર","પાંચ","છ","સાત","આઠ","નવ","દસ","અગિયાર","બાર","તેર","ચૌદ","પંદર","સોળ","સત્તર","અઢાર","ઓગણીસ","વીસ"],
 hi:["शून्य","एक","दो","तीन","चार","पांच","छह","सात","आठ","नौ","दस","ग्यारह","बारह","तेरह","चौदह","पंद्रह","सोलह","सत्रह","अठारह","उन्नीस","बीस"]};
const ORD={first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,ninth:9,tenth:10,last:-1};
const JRX={
 next:/^(next|next one|go on|forward|આગળ|પછીનું|આગલું|अगला|आगे|पुढे)$/i,
 prev:/^(previous|back|go back|before|પાછળ|પાછલું|પહેલાંનું|पिछला|पीछे|मागे)$/i,
 again:/^(repeat|again|once more|say again|ફરી|ફરીથી|ફરી વાંચો|फिर से|दोबारा|पुन्हा)$/i,
 pause:/^(stop|pause|wait|quiet|hold on|બંધ|રોકો|થોભો|અટકો|रुको|रोको|बंद|थांबा)$/i,
 cont:/^(continue|resume|go ahead|play|ચાલુ|ચાલુ કરો|આગળ વાંચો|जारी|चालू|पढ़ते रहो|सुरू)$/i,
 list:/^(sections|list|menu|contents|what is here|what's here|what is on this page|options|વિભાગ|વિભાગો|શું છે|યાદી|भाग|सूची|क्या है|मेनू)$/i,
 more:/^(more|rest|others|વધુ|બીજા|और|बाकी)$/i,
 all:/^(read all|whole page|read everything|everything|આખું પાનું|બધું વાંચો|पूरा पेज|सब पढ़ो)$/i,
 help:/^(help|what can i say|commands|મદદ|मदद)$/i,
 exit:/^(exit|quit|stop listening|close|goodbye|exit jarvis|jarvis off|hands free off|બહાર|બંધ કરો જાર્વિસ|જાર્વિસ બંધ|बाहर|जार्विस बंद)$/i,
 on:/(jarvis|hands[ -]?free|જાર્વિસ|હાથ વગર|जार्विस|बिना हाथ)/i
};
function caption(kind,text){if(!J.cap)return;const el=J.cap.querySelector(kind==="you"?".pj-you":".pj-say");el.textContent=text||"";
  if(kind==="say")J.cap.querySelector(".pj-you").textContent=""}
function jState(s){if(!J.cap)return;J.cap.dataset.s=s;const b=J.cap.querySelector(".pj-st");b.textContent=s==="listen"?"🎙 "+t("listening"):s==="speak"?"🔊":"⏸";}
function buildCap(){if(J.cap)return;const d=document.createElement("div");d.className="porto-jarvis";d.setAttribute("data-no-books","");d.setAttribute("role","region");d.setAttribute("aria-label",t("j_name"));
  d.innerHTML=`<div class="pj-top"><b>${IC.porto} ${esc(t("j_name"))}</b><span class="pj-st" aria-live="polite"></span>
    <span class="pj-keys">${esc(t("j_keys"))}</span><button type="button" class="pj-x" aria-label="${esc(t("close"))}">${IC.close}</button></div>
   <div class="pj-say" lang="gu"></div><div class="pj-you"></div>`;
  d.querySelector(".pj-x").addEventListener("click",()=>jarvis(false));document.body.appendChild(d);J.cap=d;document.documentElement.classList.add("porto-j")}
// a short tone so someone not looking knows PORTO is listening
let AC=null;function beep(f){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f||880;g.gain.value=.0001;
  o.connect(g);g.connect(AC.destination);const n=AC.currentTime;g.gain.exponentialRampToValueAtTime(.12,n+.02);g.gain.exponentialRampToValueAtTime(.0001,n+.18);o.start(n);o.stop(n+.2)}catch(e){}}

// text still hidden by the reveal-on-scroll motion has an empty innerText: fall back to textContent
const txtOf=el=>(el.innerText.trim()?el.innerText:el.textContent).replace(/\s+/g," ").trim();
function sections(){const m=document.querySelector("main")||document.body;
  const els=[...m.querySelectorAll("h1,h2,h3,h4,p,li,blockquote,dd,figcaption,[role=heading]")].filter(el=>el.offsetParent!==null&&
    !el.closest(".porto-pan,.porto-bar,.porto-jarvis,.rd-dock,.rd-say,.rd-cmd,.sp-tm,.spg-sheet,.spg-tabs,nav,footer,[aria-hidden='true'],script,style")&&
    !(el.matches("li")&&el.querySelector("p,li"))&&txtOf(el).length>1);
  const out=[];let cur=null;
  for(const el of els){const isH=/^H[1-4]$/.test(el.tagName)||el.getAttribute("role")==="heading";const txt=txtOf(el);
    if(isH){cur={title:txt.slice(0,120),el,parts:[]};out.push(cur)}
    else{if(!cur||cur.parts.length>=40){cur={title:txt.split(/[.।]/)[0].slice(0,80),el,parts:[],auto:true};out.push(cur)}cur.parts.push({el,txt})}}
  return out.filter(s=>s.parts.length||!s.auto)}
function secName(s,i){return`${i+1}, ${s.title}`}
function announce(from){J.secs=sections();const n=J.secs.length;const title=(document.querySelector("h1")||{}).innerText||document.title;
  if(!n){jSay([title,t("j_sorry")]);return}
  J.page=from||0;const show=J.secs.slice(J.page,J.page+8);const lines=[];
  if(!from)lines.push(t("j_page",{t:title.replace(/\s+/g," ").trim(),n}));
  lines.push(t("j_list")+":");show.forEach((s,k)=>lines.push(secName(s,J.page+k)));
  const left=n-(J.page+show.length);if(left>0)lines.push(t("j_more",{n:left}));
  jSay(lines)}
function readSec(i){if(i<0||i>=J.secs.length){jSay([t("j_last")]);return}J.i=i;const s=J.secs[i];
  const parts=[s.title].concat(s.parts.map(p=>p.txt));const els=[s.el].concat(s.parts.map(p=>p.el));
  document.querySelectorAll(".pj-on").forEach(e=>e.classList.remove("pj-on"));
  s.el.scrollIntoView({behavior:"smooth",block:"center"});
  const ok=say(parts,{each:src=>{const k=parts.indexOf(src);document.querySelectorAll(".pj-on").forEach(e=>e.classList.remove("pj-on"));
      const el=els[k];if(el){el.classList.add("pj-on");el.scrollIntoView({behavior:"smooth",block:"center"})}},
    done:()=>{document.querySelectorAll(".pj-on").forEach(e=>e.classList.remove("pj-on"));jSay([i+1<J.secs.length?t("j_end",{s:s.title}):t("j_last")])}});
  if(!ok){caption("say",parts.join(" "));jListen()}}
function jSay(lines){jStop();const ok=say(lines,{done:jListen});if(!ok){caption("say",lines.join(" "));jListen()}}
function jListen(){if(!J.on)return;if(!SR){jState("pause");caption("say",t("j_noMic"));return}
  if(J.rec)return;const r=new SR();J.rec=r;r.lang=L()[2];r.interimResults=true;r.continuous=false;r.maxAlternatives=3;let heard="";
  r.onstart=()=>{jState("listen");beep(880)};
  r.onresult=e=>{heard="";for(let k=0;k<e.results.length;k++)heard+=e.results[k][0].transcript;caption("you",t("j_heard",{q:heard}))};
  r.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"){J.noMic=true;caption("say",t("j_noMic"))}};
  r.onend=()=>{J.rec=null;if(!J.on)return;const q=heard.trim();
    if(q){jCommand(q)}else if(!TTS.on&&!J.noMic){setTimeout(jListen,250)}else jState("pause")};
  try{r.start()}catch(e){J.rec=null}}
function jStop(){if(J.rec){try{J.rec.abort()}catch(e){}J.rec=null}}
function numberIn(q){const s=digits(q.toLowerCase()).replace(/^(section|number|part|વિભાગ|નંબર|भाग|नंबर|नम्बर)\s*/,"").replace(/[.?!]/g,"").trim();
  if(/^\d{1,3}$/.test(s))return+s;for(const k in NUMW){const i=NUMW[k].indexOf(s);if(i>0)return i}
  if(ORD[s]!=null)return ORD[s]===-1?J.secs.length:ORD[s];return 0}
async function jCommand(q){caption("you",t("j_heard",{q}));const s=q.trim().replace(/[.?!।]+$/,"");
  if(JRX.exit.test(s))return jarvis(false);
  if(JRX.pause.test(s)){stopSay(true);jState("pause");caption("say",t("stopped"));return setTimeout(jListen,400)}
  if(JRX.cont.test(s)){return readSec(Math.max(0,J.i))}
  if(JRX.next.test(s))return readSec(J.i+1);
  if(JRX.prev.test(s))return readSec(Math.max(0,J.i-1));
  if(JRX.again.test(s))return J.i>=0?readSec(J.i):announce(0);
  if(JRX.list.test(s))return announce(0);
  if(JRX.more.test(s))return announce(J.page+8<J.secs.length?J.page+8:0);
  if(JRX.all.test(s))return readAll(0);
  if(JRX.help.test(s))return jSay([t("j_on"),t("j_keys")]);
  const n=numberIn(s);if(n>0)return readSec(n-1);
  // a section by its name
  const f=fold(s);if(f.length>2){const k=J.secs.findIndex(x=>fold(x.title).includes(f)||f.includes(fold(x.title))&&x.title.length>3);if(k>=0)return readSec(k)}
  // anything else: an ordinary PORTO request (read a Vachanamrut, find a word, open a page…)
  const was=LOG?LOG.childElementCount:0;
  try{if(!PAN)await boot();you(q);await handle(q)}catch(e){}
  // handle() speaks its own answer; when it is done (or said nothing), listen again
  const wait=()=>{if(!J.on)return;if(TTS.on)return setTimeout(wait,400);
    if(LOG&&LOG.childElementCount===was+1){jSay([t("j_sorry")])}else jListen()};
  setTimeout(wait,600)}
function readAll(i){if(i>=J.secs.length)return jSay([t("j_last")]);J.i=i;const s=J.secs[i];const parts=[s.title].concat(s.parts.map(p=>p.txt));
  s.el.scrollIntoView({behavior:"smooth",block:"center"});if(!say(parts,{done:()=>readAll(i+1)}))caption("say",parts.join(" "))}
function jKeys(e){if(!J.on||e.target.closest&&e.target.closest("input,textarea,select,[contenteditable]"))return;if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key;let hit=true;
  if(/^[1-9]$/.test(k)){stopSay(true);jStop();readSec(+k-1)}else if(k==="n"||k==="N"){stopSay(true);jStop();readSec(J.i+1)}
  else if(k==="p"||k==="P"){stopSay(true);jStop();readSec(Math.max(0,J.i-1))}else if(k==="r"||k==="R"){stopSay(true);jStop();J.i>=0?readSec(J.i):announce(0)}
  else if(k==="s"||k==="S"){stopSay(true);jState("pause")}else if(k==="l"||k==="L"){stopSay(true);jStop();announce(0)}
  else if(k==="Escape"){jarvis(false)}else hit=false;if(hit)e.preventDefault()}
function jarvis(on){if(on===undefined)on=!J.on;J.on=on;put("porto-jarvis",on?"1":null);
  if(BAR){const b=$(".porto-hf",BAR);b&&b.setAttribute("aria-pressed",on)}
  if(!on){jStop();stopSay(true);if(J.cap){J.cap.remove();J.cap=null}document.documentElement.classList.remove("porto-j");document.querySelectorAll(".pj-on").forEach(e=>e.classList.remove("pj-on"));
    say(t("j_off"));return}
  if(PAN&&!PAN.hidden)close();buildCap();say([t("j_on")],{done:()=>announce(0)})||(caption("say",t("j_on")),announce(0))}
// one tap or key on a new page lets the browser speak again
function jGate(){const g=document.createElement("button");g.type="button";g.className="porto-gate";g.setAttribute("data-no-books","");
  g.innerHTML=`${IC.porto}<b>${esc(t("j_name"))}</b><span>${esc(t("j_tap"))}</span>`;document.body.appendChild(g);J.gate=g;
  const go=e=>{if(e&&e.type==="keydown"&&e.key==="Escape"){g.remove();removeEventListener("keydown",go,true);jarvis(false);return}
    if(e)e.preventDefault();g.remove();removeEventListener("keydown",go,true);jarvis(true)};
  g.addEventListener("click",go);addEventListener("keydown",go,true);setTimeout(()=>g.focus(),50)}

/* ---------------- clicks inside the panel ---------------- */
async function onClick(e){const x=e.target.closest("[data-a]");if(!x)return;const a=x.dataset.a;const C=CAT?await CAT:null;
  if(a==="close")close();else if(a==="stop")stopSay();else if(a==="mic")listen();
  else if(a==="chip"){const c=x.dataset.c;
    if(c==="jarvis")jarvis(true);else if(c==="read")readPage();else if(c==="open")chooseBook();
    else if(c==="find"){const i=$(".porto-in input",PAN);i.focus();bot(esc(t("ph")))}
    else if(c==="bhajan")findBhajan("");else if(c==="fb"){FB=true;bot(esc(t("fbAsk")),{speak:t("fbAsk")})}else if(c==="tr")translateMenu("")}
  else if(a==="readbook"){const b=(await cat()).books.find(y=>y.id===x.dataset.b);if(b)readBook(b,+x.dataset.p||1)}
  else if(a==="openbook"){const b=(await cat()).books.find(y=>y.id===x.dataset.b);if(b)openBook(b,0)}
  else if(a==="vach")readVach(x.dataset.v);
  else if(a==="url"){const u=x.dataset.u;if(/^https:\/\//.test(u)||!/^[a-z]+:/i.test(u))window.open(abs(u),"_blank","noopener")}
  else if(a==="pg"&&READER){READER.p=Math.min(READER.n,Math.max(1,READER.p+(+x.dataset.d)));stopSay(true);renderPage(false)}
  else if(a==="pgsay")sayPage();else if(a==="vsay")sayEl(x.closest(".porto-m"));
  else if(a==="play")play(x.dataset.u,x.dataset.t,x);
  else if(a==="fbsend"){const m=x.closest(".porto-m");x.disabled=true;sendFeedback(m._fb)}else if(a==="fbno"){note(t("stopped"))}
  else if(a==="tr")translateTo(x.dataset.l);
  else if(a==="more"){const m=x.closest(".porto-m"),A=m._all;if(!A)return;const k=x.dataset.k;const fn={vach:A.vfn,kir:A.kfn,book:A.bfn,title:A.tfn}[k];
    x.previousElementSibling.innerHTML=A.groups[k].slice(0,200).map(fn).join("");x.remove()}}

/* ---------------- start ---------------- */
async function boot(){if(PAN)return;try{if(!window.PORTO_WORDS)await loadScript(new URL("lang.js"+V,me).href)}catch(e){}
  if(window.PORTO_LANGS){LANGS=window.PORTO_LANGS;W=window.PORTO_WORDS}
  LANG=pickLang();if(!LANGS.some(l=>l[0]===LANG))LANG="en";buildPan()}
function start(){css();buildBar();
  // load the words now (small), so the Listen label is in the visitor's language
  boot().then(paintBar);
  addEventListener("keydown",e=>{if(e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.key==="p"||e.key==="P"||e.code==="KeyP")){e.preventDefault();PAN&&!PAN.hidden?close():open()}
    else if(e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.code==="KeyJ"||e.key==="j"||e.key==="J")){e.preventDefault();boot().then(()=>jarvis())}});
  addEventListener("keydown",jKeys);
  // the hands-free mode carries on from the last page: one tap or key to let the browser speak here
  if(get("porto-jarvis")==="1")boot().then(()=>setTimeout(jGate,600));
  if(/[#&?]jarvis\b/.test(location.href))boot().then(()=>setTimeout(jGate,600))}
Object.assign(window.PORTO,{jarvis:on=>boot().then(()=>jarvis(on)),open,close,ask:q=>open().then(()=>{you(q);return handle(q)}),say,stop:()=>stopSay(true),readPage});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
