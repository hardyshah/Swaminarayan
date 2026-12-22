/* Site voice: the one place that decides how the site speaks.
   Default voice: Krea Seed TTS 3.0, Gujarati female, at 1.2x, through the Supabase function supabase/functions/tts (the API key stays there).
   Eight voices: female and male for Gujarati, Indian, UK and US English (compare them on voices.html).
   Every read-aloud on the site (Listen dock, PORTO, the Vachanamrut reader, the Learn and Play pages, the clocks' "How to read it?")
   already speaks through window.speechSynthesis. This file routes those utterances to the chosen online voice, and keeps all their events
   (start, end, error) working, so none of that code needs to know which voice is in use.
   If the voice is not set up, not reachable or refused, the utterance is spoken by the device's own voice, as before.
   API: window.SPVoice.{engines, engine(), set(id), cloud(), rate, prefetch(text,lang,rate), onchange(fn)}
   localStorage: sp-voice (engine id; "device" = the device's voices), sp-voice-v (one-time move of saved speeds to 1.2x). */
(function(){
"use strict";
if(window.SPVoice)return;
const ss=window.speechSynthesis,SP=window.SpeechSynthesis&&SpeechSynthesis.prototype;
const DEFAULT_ENGINE="krea-gu-f",DEFAULT_RATE=1.2;
// more voices will be added here; "cloud" ones are spoken by the tts function
const ENGINES=[
  // Krea Seed TTS 3.0 (online): a female and a male voice for Gujarati, Indian, UK and US English. Each also reads the other languages.
  {id:"krea-gu-f",label:"Gujarati · female",gu:"ગુજરાતી · સ્ત્રી",note:"Gujarati woman (Krea Seed TTS, online)",cloud:true,voice:"krea:gu-f",grp:"gu"},
  {id:"krea-gu-m",label:"Gujarati · male",gu:"ગુજરાતી · પુરુષ",note:"Gujarati man (Krea Seed TTS, online)",cloud:true,voice:"krea:gu-m",grp:"gu"},
  {id:"krea-in-f",label:"Vani · Indian English female",gu:"વાણી · ભારતીય અંગ્રેજી સ્ત્રી",note:"Vani, the site voice: a warm Indian woman who reads English and Gujarati (Krea Seed TTS, online)",cloud:true,voice:"krea:in-f",grp:"in"},
  {id:"krea-in-m",label:"Indian English · male",gu:"ભારતીય અંગ્રેજી · પુરુષ",note:"Indian English, man (Krea Seed TTS, online)",cloud:true,voice:"krea:in-m",grp:"in"},
  {id:"krea-uk-f",label:"UK English · female",gu:"બ્રિટિશ અંગ્રેજી · સ્ત્રી",note:"British English, woman (Krea Seed TTS, online)",cloud:true,voice:"krea:uk-f",grp:"uk"},
  {id:"krea-uk-m",label:"UK English · male",gu:"બ્રિટિશ અંગ્રેજી · પુરુષ",note:"British English, man (Krea Seed TTS, online)",cloud:true,voice:"krea:uk-m",grp:"uk"},
  {id:"krea-us-f",label:"US English · female",gu:"અમેરિકન અંગ્રેજી · સ્ત્રી",note:"American English, woman (Krea Seed TTS, online)",cloud:true,voice:"krea:us-f",grp:"us"},
  {id:"krea-us-m",label:"US English · male",gu:"અમેરિકન અંગ્રેજી · પુરુષ",note:"American English, man (Krea Seed TTS, online)",cloud:true,voice:"krea:us-m",grp:"us"},
  {id:"device",label:"Device voice",gu:"ઉપકરણનો અવાજ",note:"The voices built into this phone or computer (works offline)",cloud:false}];
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
// once: speeds saved before Sonic 3.6 became the default move to the new default 1.2x
if(ls.get("sp-voice-v","")!=="1"){ls.set("rd-rate",String(DEFAULT_RATE));ls.set("vc-tts-rate",String(DEFAULT_RATE));ls.set("sp-voice-v","1")}

const cfg=()=>window.SPC_CONFIG||{};
let cfgLoad=null;
function config(){if(window.SPC_CONFIG||cfgLoad)return cfgLoad||Promise.resolve();
  const me=document.currentScript&&document.currentScript.src||(document.querySelector('script[src*="site/voice.js"]')||{}).src;
  if(!me)return Promise.resolve();
  cfgLoad=new Promise(res=>{const s=document.createElement("script");s.src=new URL("collab/config.js?v=2",me).href;s.onload=s.onerror=()=>res();document.head.appendChild(s)});
  return cfgLoad}
config();
const fnUrl=()=>{const c=cfg();return c.supabaseUrl&&c.voice!==false?c.supabaseUrl.replace(/\/$/,"")+"/functions/v1/tts":""};
let down=false;try{down=sessionStorage.getItem("sp-voice-down")==="1"}catch(e){}
function markDown(){down=true;try{sessionStorage.setItem("sp-voice-down","1")}catch(e){}fire()}

const listeners=[];function fire(){listeners.forEach(f=>{try{f(API.engine())}catch(e){}})}
const engineInfo=id=>ENGINES.find(e=>e.id===id)||ENGINES[0];
const API={
  engines:ENGINES,defaultEngine:DEFAULT_ENGINE,rate:DEFAULT_RATE,
  engine(){const id=ls.get("sp-voice",DEFAULT_ENGINE);return ENGINES.some(e=>e.id===id)?id:DEFAULT_ENGINE},
  set(id){ls.set("sp-voice",id===DEFAULT_ENGINE?null:id);fire()},
  info:engineInfo,
  // true when utterances will go to a cloud voice (so callers need not look for a device voice for Gujarati)
  cloud(){return engineInfo(API.engine()).cloud&&!down&&!!(fnUrl()||!window.SPC_CONFIG)},
  onchange(f){listeners.push(f)},
  // play one sample in a given voice (the voices page); resolves when it has finished
  preview(engine,text,lang,rate){const a=new Audio();a.setAttribute("playsinline","");
    return audioFor(text,langOf({text,lang}),rate||DEFAULT_RATE,engine).then(src=>new Promise((res,rej)=>{a.src=src;a.onended=()=>res();a.onerror=rej;a.play().catch(rej);API._pv=a}))},
  prefetch(text,lang,rate){if(API.cloud()&&text)audioFor(text,langOf({text,lang}),rate).catch(()=>{})}};
window.SPVoice=API;

/* ---------- making text sound natural before it is spoken ---------- */
// Vachanamrut sections as satsangis say them
const SEC_EN={"I":"Pratham","II":"Madhya","III":"Antya"};
const SEC_GU=[[/ગ\.\s*પ્ર\.\s*(?=[૦-૯0-9])/g,"ગઢડા પ્રથમ "],[/ગ\.\s*મ\.\s*(?=[૦-૯0-9])/g,"ગઢડા મધ્ય "],[/ગ\.\s*અં\.\s*(?=[૦-૯0-9])/g,"ગઢડા અંત્ય "],
  [/(^|\s)સા\.\s*(?=[૦-૯0-9])/g,"$1સારંગપુર "],[/(^|\s)કા\.\s*(?=[૦-૯0-9])/g,"$1કારિયાણી "],[/(^|\s)લો\.\s*(?=[૦-૯0-9])/g,"$1લોયા "],
  [/(^|\s)પં\.\s*(?=[૦-૯0-9])/g,"$1પંચાળા "],[/(^|\s)વ\.\s*(?=[૦-૯0-9])/g,"$1વરતાલ "],[/(^|\s)અ\.\s*(?=[૦-૯0-9])/g,"$1અમદાવાદ "],[/(^|\s)જે\.\s*(?=[૦-૯0-9])/g,"$1જેતલપુર "]];
// Gujarati words in English sentences, spelt the way they sound. Tune by ear once the voice is live (see supabase/README.md).
const SAYAS=[["Vachanamrut","Vachanaamrut"],["Vachanamrit","Vachanaamrut"],["Shikshapatri","Shikshaa-patri"],["Swaminarayan","Swaami-naaraayan"],
  ["Shriji Maharaj","Shreeji Mahaaraaj"],["Maharaj","Mahaaraaj"],["Gadhada","Gadh-daa"],["Akshardham","Akshar-dhaam"],["Gunatitanand","Gunaateetaanand"],
  ["Muktanand","Muktaanand"],["Brahmanand","Brahmaanand"],["Premanand","Premaanand"],["Nishkulanand","Nishkulaanand"],["Ramanand","Raamaanand"],
  ["Nilkanth","Neel-kanth"],["Chhapaiya","Chhapaiyaa"],["Ghanshyam","Ghan-shyaam"],["Gopinathji","Gopinaath-ji"],["Lakshminarayan","Lakshmi-naaraayan"],
  ["Junagadh","Joonaa-gadh"],["Kalupur","Kaalupur"],["Vadtal","Vadtaal"],["Sarangpur","Saarangpur"],["Kariyani","Kaariyaani"],["Panchala","Panchaalaa"],
  ["ekantik","ekaantik"],["satsangi","satsangee"],["paramhansa","param-hansa"],["murti","moorti"],["darshan","darshan"],["aarti","aarti"],
  ["Ekadashi","Ekaadashi"],["Kaal Patrak","Kaal Patrak"],["Charanarvind","Charanaarvind"],["Vicharan","Vichaaran"],["Bhaktachintamani","Bhakta-chintaamani"]];
const SAYRE=SAYAS.filter(([a,b])=>a!==b).map(([a,b])=>[new RegExp("\\b"+a.replace(/ /g,"\\s+")+"\\b","gi"),b]);
function clean(text,lang){let t=String(text||"");
  t=t.replace(/https?:\/\/\S+/g,"").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,"")
     .replace(/\s*[•·|→←↗⟶»«▶►✓✔︎]+\s*/g,", ").replace(/[⟦⟧〔〕]/g,"").replace(/\.{3,}|…/g,". ").replace(/\s*[–—]\s*/g,", ");
  if(lang==="gu")SEC_GU.forEach(([re,s])=>t=t.replace(re,s));
  if(lang==="en"){t=t.replace(/\bGadhada\s+(I{1,3})\s*[-–]\s*(\d+)/g,(m,r,n)=>`Gadhada ${SEC_EN[r]} ${n}`).replace(/\b(Sarangpur|Kariyani|Loya|Panchala|Vartal|Vadtal|Amdavad|Ahmedabad|Ashlali|Jetalpur)\s*[-–]\s*(\d+)/g,"$1 $2")
     .replace(/\s&\s/g," and ");SAYRE.forEach(([re,s])=>t=t.replace(re,s))}
  else t=t.replace(/\s&\s/g,lang==="gu"?" અને ":lang==="hi"?" और ":" & ");
  return t.replace(/(,\s*){2,}/g,", ").replace(/^[\s,.;:]+/,"").replace(/\s+/g," ").trim()}
// tone: calm for scripture and reading, lighter on the games page (a page can set window.SP_VOICE_STYLE)
const styleOf=()=>window.SP_VOICE_STYLE||"calm";
API.clean=clean;

/* ---------- fetching Sonic audio (cached per text, language and speed) ---------- */
const cache=new Map(),MAXC=60;
function langOf(u){const l=(u.lang||(u.voice&&u.voice.lang)||document.documentElement.lang||"en").toLowerCase();
  const t=u.text||"",b=l.slice(0,2);if(/[\u0a80-\u0aff]/.test(t))return"gu";if(/[\u0900-\u097f]/.test(t))return/^(hi|mr|ne|sa)/.test(b)?b:"hi";
  // English words on a Gujarati or Hindi page: read them as English
  if(/^(gu|hi|mr|ne|sa)$/.test(b)&&/[A-Za-z]/.test(t))return"en";return b}
const speedOf=r=>Math.min(1.5,Math.max(.6,Math.round((+r||DEFAULT_RATE)*100)/100));
function audioFor(text,lang,rate,engine){
  const voice=engineInfo(engine||API.engine()).voice||"default";
  text=clean(text,lang);const emotion=styleOf();
  const k=voice+"|"+emotion+"|"+lang+"|"+speedOf(rate)+"|"+text;
  if(cache.has(k)){const p=cache.get(k);cache.delete(k);cache.set(k,p);return p}
  const p=config().then(()=>{const url=fnUrl();if(!url)throw new Error("no voice service");const c=cfg();
    return fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+(c.supabaseAnonKey||""),"apikey":c.supabaseAnonKey||""},
      body:JSON.stringify({text,lang,speed:speedOf(rate),voice,emotion})})})
    .then(r=>{if(!r.ok){const e=new Error("voice "+r.status);e.status=r.status;throw e}return r.blob()})
    .then(b=>{if(!b.size||!/audio/.test(b.type))throw new Error("no audio");return URL.createObjectURL(b)});
  p.catch(()=>cache.delete(k));
  cache.set(k,p);
  while(cache.size>MAXC){const [k0,p0]=cache.entries().next().value;cache.delete(k0);p0.then(u=>URL.revokeObjectURL(u),()=>{})}
  return p}

/* ---------- speechSynthesis, routed to Sonic ---------- */
if(!ss||!SP||!window.SpeechSynthesisUtterance)return;
const N={speak:SP.speak,cancel:SP.cancel,pause:SP.pause,resume:SP.resume};
const D=k=>Object.getOwnPropertyDescriptor(SP,k);const ND={speaking:D("speaking"),pending:D("pending"),paused:D("paused")};
const nget=(k,self)=>{try{return ND[k]&&ND[k].get?ND[k].get.call(self):false}catch(e){return false}};
const S={q:[],cur:null,paused:false,audio:null,unlocked:false};
// a tenth of a second of silence (8 kHz, 8-bit WAV), made here so no file is needed
const SILENT=(()=>{const n=800,b=new Uint8Array(44+n),v=new DataView(b.buffer),w=(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i)};
  w(0,"RIFF");v.setUint32(4,36+n,true);w(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,"data");v.setUint32(40,n,true);b.fill(128,44);
  let s="";b.forEach(c=>s+=String.fromCharCode(c));return"data:audio/wav;base64,"+btoa(s)})();
function el(){if(S.audio)return S.audio;const a=new Audio();a.preload="auto";a.setAttribute("playsinline","");S.audio=a;return a}
// iPhone and iPad play audio only from a tap: start the shared player once, silently, inside the tap that asked to speak
function unlock(){if(S.unlocked)return;S.unlocked=true;const a=el();try{a.src=SILENT;const p=a.play();p&&p.catch(()=>{})}catch(e){}}
function ev(u,type,extra){let e;
  try{e=type==="error"?new SpeechSynthesisErrorEvent("error",Object.assign({utterance:u,error:"interrupted"},extra)):new SpeechSynthesisEvent(type,Object.assign({utterance:u},extra))}
  catch(x){e=new Event(type);try{Object.assign(e,{utterance:u},extra)}catch(y){}}
  try{u.dispatchEvent(e)}catch(x){}}
function native(u){try{N.speak.call(ss,u)}catch(e){}}
function next(){if(S.cur)return;const u=S.q.shift();if(!u)return;S.cur=u;const my=u;
  const lang=langOf(u),rate=u.rate;
  audioFor(u.text,lang,rate).then(src=>{if(S.cur!==my)return;const a=el();
    // a short breath after each sentence, like a person reading
    a.onended=()=>{if(S.cur!==my)return;const gap=/[.!?।॥:]["'”’)]*\s*$/.test(my.text||"")?260:120;
      setTimeout(()=>{if(S.cur!==my)return;S.cur=null;ev(my,"end",{elapsedTime:(a.currentTime||0)*1000});next()},gap)};
    a.onerror=()=>{if(S.cur!==my)return;fallback(my)};
    a.src=src;a.playbackRate=1;a.volume=Math.max(0,Math.min(1,u.volume==null?1:u.volume));
    const p=a.play();
    const go=()=>{if(S.cur!==my)return;ev(my,"start");if(S.paused)a.pause()};
    p&&p.then?p.then(go,()=>{if(S.cur===my)fallback(my)}):go()},
  err=>{if(S.cur!==my)return;
    // not set up (503), turned off or refused: use the device voice for the rest of this visit; busy (429): just this sentence
    if(!err||err.status!==429)markDown();fallback(my)})}
function fallback(u){S.cur=null;const rest=S.q.splice(0);native(u);rest.forEach(native)}
SP.speak=function(u){
  if(this!==ss||!u||!API.cloud())return N.speak.call(this,u);
  unlock();S.q.push(u);next()};
SP.cancel=function(){
  if(this!==ss)return N.cancel.call(this);
  const was=S.cur,rest=S.q.splice(0);S.cur=null;S.paused=false;
  if(S.audio){try{S.audio.pause();S.audio.removeAttribute("src");S.audio.load()}catch(e){}}
  // like the browser: the current and waiting utterances end with an "interrupted"/"canceled" error, at once
  if(was)ev(was,"error",{error:"interrupted"});rest.forEach(x=>ev(x,"error",{error:"canceled"}));
  return N.cancel.call(this)};
SP.pause=function(){if(this===ss&&S.cur){S.paused=true;try{S.audio&&S.audio.pause()}catch(e){}if(S.cur)ev(S.cur,"pause");return}return N.pause.call(this)};
SP.resume=function(){if(this===ss&&S.cur){S.paused=false;try{const p=S.audio&&S.audio.play();p&&p.catch&&p.catch(()=>{})}catch(e){}ev(S.cur,"resume");return}return N.resume.call(this)};
const def=(k,f)=>{try{Object.defineProperty(SP,k,{configurable:true,enumerable:true,get:function(){return this===ss?f(this):nget(k,this)}})}catch(e){}};
def("speaking",self=>!!S.cur||nget("speaking",self));
def("pending",self=>S.q.length>0||nget("pending",self));
def("paused",self=>(S.paused&&!!S.cur)||nget("paused",self));
addEventListener("pagehide",()=>{try{ss.cancel()}catch(e){}});
// ask once per visit whether the voice is switched on, so the first sentence does not wait on a voice that is not there
config().then(()=>{const url=fnUrl();if(!url||down||!engineInfo(API.engine()).cloud)return;
  fetch(url,{headers:{"Authorization":"Bearer "+(cfg().supabaseAnonKey||""),"apikey":cfg().supabaseAnonKey||""}}).then(r=>r.ok?r.json():{on:false}).then(j=>{
    const kr=/^krea:/.test(engineInfo(API.engine()).voice||"");if(!j||!(kr?j.krea:(j.cartesia??j.on)))markDown()},()=>markDown())});
})();
