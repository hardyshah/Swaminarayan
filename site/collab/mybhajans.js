/* SPB — "My bhajans": members record, upload or link bhajans into their own private space.
   Built on window.SPC (site/collab/store.js) for sign-in, so it has the same two backends:
     live → Supabase table public.bhajans + private storage bucket "bhajans" (supabase/bhajans.sql)
     demo → this browser only (localStorage + IndexedDB)
   Every item starts PRIVATE. Only its owner sees it until the owner chooses who else may:
     private  → only me
     people   → only the members whose email the owner typed
     members  → every signed-in, verified member
     public   → everyone, after a moderator has checked it (setting bhajans.reviewPublic, on by default)
   Safety runs before anything is saved (and the database repeats the checks it can):
     files  → allow-list of audio/video types, real file-signature check, size limit, double-extension and
              hidden-name tricks, embedded script/program markers, the browser must actually play it,
              audio tags stripped from MP3, duplicate detection by SHA-256
     links  → https only, allow-listed sites only, no shorteners, IP addresses, look-alike (punycode)
              names, passwords or ports in the link, no program/archive downloads, no login/KYC/prize bait
     text   → length limits, no links or contact details in notes, repeated-character spam
     spam   → per-hour and per-day limits, item and storage quotas, reports from 3 members hide an item */
(function(){
"use strict";
if(window.SPB)return;

const DEFAULTS={
  enabled:true,
  maxMB:50,                 // per file; Supabase free plan allows up to 50 MB per file
  maxMinutes:30,            // longest recording / file
  perHour:10, perDay:40,    // new items per member
  maxItems:200, quotaMB:500,// per member
  reviewPublic:true,        // items shared with everyone wait for a moderator
  reportsToHide:3,
  linkHosts:["youtube.com","youtu.be","youtube-nocookie.com","vimeo.com","soundcloud.com","spotify.com","music.apple.com","archive.org",
    "swaminarayan.faith","swaminarayan.info","vadtalmandir.org","sksst.org","bhujmandir.org","hardyshah.github.io"]
};
const VIS=[
  {k:"private",gu:"ફક્ત હું",en:"Only me",icon:"🔒"},
  {k:"people",gu:"પસંદ કરેલા સભ્યો",en:"People I choose",icon:"👥"},
  {k:"members",gu:"બધા સભ્યો",en:"All members",icon:"🏠"},
  {k:"public",gu:"બધા માટે",en:"Everyone",icon:"🌐"}
];

/* ------------------------------------------------------------------ file checks */
const TYPES={ // extension → [media, MIME sent to storage, signature family]
  mp3:["audio","audio/mpeg","mp3"], m4a:["audio","audio/mp4","ftyp"], aac:["audio","audio/aac","adts"], wav:["audio","audio/wav","wav"],
  ogg:["audio","audio/ogg","ogg"], oga:["audio","audio/ogg","ogg"], opus:["audio","audio/ogg","ogg"], flac:["audio","audio/flac","flac"],
  weba:["audio","audio/webm","ebml"], webm:["video","video/webm","ebml"], mp4:["video","video/mp4","ftyp"], m4v:["video","video/mp4","ftyp"], mov:["video","video/quicktime","ftyp"]
};
const MIMES={"audio/mpeg":"mp3","audio/mp3":"mp3","audio/mp4":"m4a","audio/x-m4a":"m4a","audio/aac":"aac","audio/x-aac":"aac","audio/wav":"wav","audio/x-wav":"wav","audio/wave":"wav","audio/vnd.wave":"wav",
  "audio/ogg":"ogg","audio/opus":"opus","audio/flac":"flac","audio/x-flac":"flac","audio/webm":"weba","video/webm":"webm","video/mp4":"mp4","video/x-m4v":"m4v","video/quicktime":"mov"};
const ALLOWED_MIMES=[...new Set(Object.values(TYPES).map(t=>t[1]))];
const DANGER_EXT=/^(exe|dll|bat|cmd|com|scr|pif|cpl|msi|msp|msc|jar|js|jse|mjs|vbs|vbe|wsf|wsh|hta|ps1|psm1|sh|bash|zsh|command|app|apk|aab|ipa|dmg|pkg|deb|rpm|iso|img|bin|run|lnk|url|reg|inf|scf|html?|xhtml|svg|php|py|pl|rb|zip|rar|7z|gz|tgz|bz2|xz|cab|docm|xlsm|pptm|torrent)$/i;
const FTYP_BRANDS=/^(M4A |M4B |M4V |M4VH|M4VP|mp41|mp42|mp71|isom|iso2|iso3|iso4|iso5|iso6|avc1|dash|qt  |3gp4|3gp5|3gp6|3g2a|MSNV|f4v |f4a |NDAS|XAVC|mmp4|crx )$/;
const BAD_MARKERS=["<script","<?php","<iframe","javascript:","vbscript:","powershell","cmd.exe","/bin/sh","wscript.","eval(","document.cookie","this program cannot be run in dos mode","%pdf-","\x7felf"];

function extOf(name){const m=String(name||"").toLowerCase().match(/\.([a-z0-9]{1,8})$/);return m?m[1]:""}
/* which family the first bytes belong to (or null) */
function sniff(b){
  const at=(o,s)=>s.split("").every((c,i)=>b[o+i]===c.charCodeAt(0));
  if(b.length<12)return null;
  if(at(0,"ID3"))return"mp3";
  if(at(4,"ftyp")){const brand=String.fromCharCode(b[8],b[9],b[10],b[11]);return FTYP_BRANDS.test(brand)?"ftyp":"ftyp?"}
  if(at(0,"RIFF")&&at(8,"WAVE"))return"wav";
  if(at(0,"OggS"))return"ogg";
  if(at(0,"fLaC"))return"flac";
  if(b[0]===0x1A&&b[1]===0x45&&b[2]===0xDF&&b[3]===0xA3)return"ebml";
  if(b[0]===0xFF&&(b[1]&0xF6)===0xF0)return"adts";               // AAC ADTS sync word, layer 00
  if(b[0]===0xFF&&(b[1]&0xE0)===0xE0&&(b[1]&0x06)!==0)return"mp3"; // MPEG audio frame sync, layer I–III
  if(at(0,"MZ"))return"exe";if(b[0]===0x7F&&at(1,"ELF"))return"exe";if(at(0,"PK"))return"zip";if(at(0,"%PDF"))return"pdf";
  if(b[0]===0xCF&&b[1]===0xFA&&b[2]===0xED&&b[3]===0xFE)return"exe";if(at(0,"#!"))return"script";
  if(/^\s*</.test(String.fromCharCode.apply(null,b.slice(0,12))))return"markup";
  return null;
}
/* program or script markers inside the bytes (text strings that never appear in plain audio/video by chance) */
function findMarkers(bytes){
  let s="";for(let i=0;i<bytes.length;i++){const c=bytes[i];s+=c>=65&&c<=90?String.fromCharCode(c+32):String.fromCharCode(c)}
  return BAD_MARKERS.filter(m=>s.indexOf(m)>=0);
}
/* checks on the name alone */
function checkName(name){
  const out=[];name=String(name||"");
  if(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\u200e\u200f]/.test(name))out.push("The file name has hidden characters that can disguise its real type.");
  const parts=name.toLowerCase().split(".").slice(1);
  if(parts.slice(0,-1).some(p=>DANGER_EXT.test(p)))out.push("The file name hides a second, unsafe type (like song.exe.mp3).");
  if(DANGER_EXT.test(extOf(name)))out.push("Programs, scripts, archives and web pages cannot be added.");
  if(name.length>180)out.push("The file name is too long.");
  return out;
}
function safeName(name){return String(name||"bhajan").normalize("NFKC").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\u200e\u200f]/g,"").replace(/[\\/:*?"<>|]+/g,"_").slice(-120)}
function id3Size(b){if(!(b[0]===0x49&&b[1]===0x44&&b[2]===0x33))return 0;const sz=(b[6]&127)<<21|(b[7]&127)<<14|(b[8]&127)<<7|(b[9]&127);return 10+sz+((b[5]&0x10)?10:0)}
async function sha256(blob){const b=await crypto.subtle.digest("SHA-256",await blob.arrayBuffer());return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
/* the browser must be able to open and play it; returns {duration, video} */
function probe(blob,isVideo){return new Promise(res=>{
  const el=document.createElement(isVideo?"video":"audio");el.preload="metadata";el.muted=true;const u=URL.createObjectURL(blob);let done=false;
  const fin=v=>{if(done)return;done=true;clearTimeout(t);el.removeAttribute("src");try{el.load()}catch(e){}URL.revokeObjectURL(u);res(v)};
  const t=setTimeout(()=>fin(null),20000);
  el.onerror=()=>fin(null);
  el.onloadedmetadata=()=>{
    const v=()=>({duration:el.duration,video:!!(el.videoWidth&&el.videoHeight)});
    if(isFinite(el.duration)&&el.duration>0)return fin(v());
    // recordings made in the browser (WebM) report no length until the end is found
    el.ondurationchange=()=>{if(isFinite(el.duration)&&el.duration>0)fin(v())};el.ontimeupdate=el.ondurationchange;
    try{el.currentTime=1e7}catch(e){fin(null)}
  };
  el.src=u;
})}
/* full check. returns {ok, issues:[{bad,ok,msg}], file, media, mime, ext, duration, sha256} */
async function checkMedia(file,opts){
  const S=Object.assign({},DEFAULTS,opts&&opts.settings),issues=[];const bad=m=>issues.push({bad:true,msg:m}),good=m=>issues.push({ok:true,msg:m});
  const r={ok:false,issues,file,media:null,mime:null,ext:null,duration:null,sha256:null};
  if(!file||!file.size){bad("The file is empty.");return r}
  checkName(file.name).forEach(bad);
  let ext=extOf(file.name);if(!TYPES[ext]&&MIMES[(file.type||"").split(";")[0]])ext=MIMES[file.type.split(";")[0]];
  const T=TYPES[ext];
  if(!T){bad(`Only audio and video files can be added (MP3, M4A, AAC, WAV, OGG, OPUS, FLAC, WEBM, MP4, MOV). "${extOf(file.name)||file.type||"unknown"}" is not allowed.`);return r}
  const declared=(file.type||"").split(";")[0];
  if(declared&&!MIMES[declared])bad(`The file says it is "${declared}", which is not an audio or video type.`);
  else if(declared&&TYPES[MIMES[declared]][2]!==T[2]&&!(T[2]==="ebml"&&MIMES[declared].startsWith("web")))bad("The file's name and its declared type do not match.");
  if(file.size>S.maxMB*1048576)bad(`Too large: ${(file.size/1048576).toFixed(1)} MB. The limit is ${S.maxMB} MB.`);
  const head=new Uint8Array(await file.slice(0,64).arrayBuffer());let fam=sniff(head);
  if(fam==="mp3"&&head[0]===0x49){ // look past the ID3 tag: real MPEG audio frames must follow it
    const n=id3Size(head),more=n<file.size?new Uint8Array(await file.slice(n,n+8192).arrayBuffer()):new Uint8Array(0);
    if(!more.some((x,i)=>x===0xFF&&i+1<more.length&&(more[i+1]&0xE0)===0xE0&&(more[i+1]&0x06)!==0))fam=null}
  if(["exe","zip","pdf","script","markup"].includes(fam))bad("This is really a "+({exe:"program",zip:"zip archive",pdf:"PDF",script:"script",markup:"web page or script"})[fam]+" with an audio/video name. Blocked.");
  else if(fam==="ftyp?")bad("This MP4/M4A file has an unknown inner format. Please export it again as standard MP4 or M4A.");
  else if(fam!==T[2])bad("The file's contents do not match its type (it may be a disguised file).");
  else good("File type checked: real "+(ext==="weba"?"WEBM":ext.toUpperCase())+" "+T[0]+".");
  const scan=[new Uint8Array(await file.slice(0,Math.min(file.size,1048576)).arrayBuffer())];
  if(file.size>1048576)scan.push(new Uint8Array(await file.slice(Math.max(1048576,file.size-262144)).arrayBuffer()));
  const marks=[...new Set(scan.flatMap(findMarkers))];
  if(marks.length)bad("Hidden program or script code was found inside the file. Blocked.");else good("No hidden program or script code found.");
  if(issues.some(i=>i.bad))return r;
  let out=file;
  if(ext==="mp3"&&head[0]===0x49){const n=id3Size(head);if(n>0&&n<file.size){out=new File([file.slice(n)],safeName(file.name),{type:T[1]});good("Tags and pictures inside the MP3 were removed.")}}
  if(out===file)out=new File([file],safeName(file.name),{type:T[1]});
  if(!opts||!opts.skipProbe){
    const p=await probe(out,T[0]==="video");
    if(!p)bad("Your browser could not play this file, so it was not added. It may be damaged or not really audio/video.");
    else{r.duration=p.duration;if(p.duration>S.maxMinutes*60+5)bad(`Too long: ${Math.round(p.duration/60)} minutes. The limit is ${S.maxMinutes} minutes.`);else good("It plays: "+mmss(p.duration)+".");
      r.media=T[0]==="video"&&!p.video?"audio":T[0]}
  }else r.media=T[0];
  r.sha256=await sha256(out);r.file=out;r.mime=T[1];r.ext=ext;r.ok=!issues.some(i=>i.bad);return r;
}
function mmss(s){s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${x}`:`${m}:${x}`}

/* ------------------------------------------------------------------ link checks */
const SHORTENERS=/(^|\.)(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|buff\.ly|rb\.gy|cutt\.ly|shorturl\.at|tiny\.cc|rebrand\.ly|s\.id|t\.ly|lnkd\.in|bl\.ink|shorte\.st|adf\.ly|linktr\.ee|on\.soundcloud\.com|spoti\.fi|fb\.me|wa\.me|t\.me)$/i;
const BAIT=/(log-?in|sign-?in|verify|verification|password|passcode|account|wallet|otp\b|kyc|bank|upi|paytm|lottery|prize|winner|gift|reward|free-?recharge|claim|crypto|bitcoin|investment|loan|casino|betting)/i;
function hostOk(h,list){h=h.toLowerCase().replace(/\.$/,"");return(list||DEFAULTS.linkHosts).some(d=>{d=String(d).toLowerCase().trim();return d&&(h===d||h.endsWith("."+d))})}
/* returns {ok, issues, url (cleaned), host, embed, media, label} */
function checkLink(raw,opts){
  const S=Object.assign({},DEFAULTS,opts&&opts.settings),issues=[];const bad=m=>issues.push({bad:true,msg:m});
  const r={ok:false,issues,url:null,host:null,embed:null,media:"video",label:null};
  let s=String(raw||"").trim();
  if(!s){bad("Please paste a link.");return r}
  if(s.length>500){bad("The link is too long.");return r}
  if(/[\s<>"'`\\]/.test(s)||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s)){bad("The link has spaces or hidden characters.");return r}
  if(!/^https:\/\//i.test(s)){bad(/^http:/i.test(s)?"Only secure links (https://) can be added.":"Please paste a full link that starts with https://");return r}
  let u;try{u=new URL(s)}catch(e){bad("This does not look like a valid link.");return r}
  const h=u.hostname.toLowerCase();r.host=h.replace(/^(www|m)\./,"");
  if(u.username||u.password)bad("Links with a hidden user name or password are not allowed.");
  if(u.port)bad("Links to unusual ports are not allowed.");
  if(/^[\d.]+$/.test(h)||h.includes(":")||h.startsWith("["))bad("Links to a bare IP address are not allowed.");
  if(h.split(".").some(p=>p.startsWith("xn--")))bad("This site name uses look-alike letters (a common phishing trick).");
  if(SHORTENERS.test(h))bad("Short links hide where they lead. Please paste the full link.");
  if(!issues.length&&!hostOk(h,S.linkHosts))bad(`Links from "${r.host}" are not on the safe list. Allowed: YouTube, Vimeo, SoundCloud, Spotify, Apple Music, archive.org and the mandir websites.`);
  const path=decodeURIComponent(u.pathname).toLowerCase();
  if(DANGER_EXT.test(extOf(path)))bad("Links that download programs, archives or web pages are not allowed.");
  if(BAIT.test(path+" "+decodeURIComponent(u.search)))bad("The link looks like a login, payment or prize page. Not allowed.");
  if(/[?&](url|redirect|redir|next|goto|continue|dest|target)=/i.test(u.search))bad("Links that redirect to another site are not allowed.");
  if(issues.length)return r;
  // known players: keep a clean link and build a privacy-friendly embed
  const yt=r.host.endsWith("youtube.com")||r.host==="youtu.be"||r.host.endsWith("youtube-nocookie.com");
  if(yt){
    let id=null,list=u.searchParams.get("list");
    if(r.host==="youtu.be")id=u.pathname.slice(1).split("/")[0];
    else if(u.pathname==="/watch")id=u.searchParams.get("v");
    else{const m=u.pathname.match(/^\/(shorts|live|embed|v)\/([^/?#]+)/);if(m)id=m[2]}
    if(id&&!/^[\w-]{11}$/.test(id))id=null;if(list&&!/^[\w-]{10,64}$/.test(list))list=null;
    if(!id&&!list){bad("Please paste a link to a YouTube video or playlist.");return r}
    r.url=id?`https://www.youtube.com/watch?v=${id}${list?"&list="+list:""}`:`https://www.youtube.com/playlist?list=${list}`;
    r.embed=id?`https://www.youtube-nocookie.com/embed/${id}${list?"?list="+list:""}`:`https://www.youtube-nocookie.com/embed/videoseries?list=${list}`;r.label="YouTube";
  }else if(r.host.endsWith("vimeo.com")){
    const m=u.pathname.match(/\/(\d{5,12})(?:\/|$)/);if(!m){bad("Please paste a link to a Vimeo video.");return r}
    r.url="https://vimeo.com/"+m[1];r.embed="https://player.vimeo.com/video/"+m[1]+"?dnt=1";r.label="Vimeo";
  }else{
    u.hash="";["utm_source","utm_medium","utm_campaign","utm_term","utm_content","fbclid","gclid","si","igsh"].forEach(k=>u.searchParams.delete(k));
    r.url=u.toString();r.label=r.host;r.media=/soundcloud|spotify|music\.apple|bhaktisound/.test(r.url)?"audio":"video";
    if(/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(path))r.media="audio";
  }
  r.ok=true;return r;
}

/* ------------------------------------------------------------------ text checks */
function checkText(t){
  const out=[];const title=String(t.title||"").trim(),notes=String(t.notes||"").trim(),singer=String(t.singer||"").trim();
  if(!title)out.push("Please give it a name.");
  if(title.length>120)out.push("The name is too long (120 letters at most).");
  if(singer.length>80)out.push("The singer's name is too long.");
  if(notes.length>1000)out.push("The notes are too long (1000 letters at most).");
  const all=title+" "+singer+" "+notes;
  if(/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|in|io|ly|xyz|top|me|info)\b/i.test(all))out.push("Please do not put links in the name or notes. Use “Add a link” for videos and audio.");
  if(/[\w.+-]+@[\w-]+\.[\w.]+/.test(all)||/(\+?\d[\d \-]{8,}\d)/.test(all))out.push("Please do not put email addresses or phone numbers in the name or notes.");
  if(/(.)\1{9,}/u.test(all))out.push("Please remove the long run of repeated letters.");
  if(BAIT.test(all)&&/(click|send|share|pay|whatsapp|call)/i.test(all))out.push("This text looks like spam.");
  return out;
}
function emails(s){return[...new Set(String(s||"").toLowerCase().split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean))]}
function checkPeople(list){const bad=list.filter(e=>!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  if(bad.length)return["These are not email addresses: "+bad.join(", ")];if(list.length>20)return["You can share with up to 20 people at a time."];return[]}

/* who may see an item (the database's row-level security does the same).
   Moderators see items shared with all members or everyone, and items shared with named people only once reported. */
function staffCan(row,viewer){return!!(viewer&&viewer.staff&&(row.visibility==="members"||row.visibility==="public"||(row.visibility==="people"&&row.status!=="ok")))}
function visible(row,viewer){
  if(viewer&&row.user_id===viewer.id)return true;
  if(staffCan(row,viewer))return true;
  if(row.visibility==="private"||row.status!=="ok")return false;
  if(row.visibility==="public")return true;
  if(!viewer||!viewer.active)return false;
  if(row.visibility==="members")return true;
  if(row.visibility==="people")return(row.shared_with||[]).includes((viewer.email||"").toLowerCase());
  return false;
}

/* ------------------------------------------------------------------ recorder */
function recorder(){
  let stream=null,rec=null,chunks=[],ctx=null,an=null,started=0,timer=null,pausedAt=0,pausedTotal=0;
  const pick=()=>["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4","audio/webm"].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||"";
  return{
    supported:()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder),
    async start(onLevel,maxSec){
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}});
      const type=pick();rec=new MediaRecorder(stream,type?{mimeType:type,audioBitsPerSecond:96000}:{audioBitsPerSecond:96000});chunks=[];
      rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};rec.start(1000);started=Date.now();
      try{ctx=new (window.AudioContext||window.webkitAudioContext)();an=ctx.createAnalyser();an.fftSize=2048;ctx.createMediaStreamSource(stream).connect(an);
        const buf=new Uint8Array(an.fftSize);const tick=()=>{if(!an)return;an.getByteTimeDomainData(buf);let m=0;for(const v of buf)m=Math.max(m,Math.abs(v-128));onLevel&&onLevel(m/128,this.elapsed());
          if(maxSec&&this.elapsed()>=maxSec)this.onMax&&this.onMax();else timer=requestAnimationFrame(tick)};tick()}catch(e){}
    },
    pause(){if(rec&&rec.state==="recording"){rec.pause();pausedAt=Date.now()}},resume(){if(rec&&rec.state==="paused"){rec.resume();pausedTotal+=Date.now()-pausedAt;pausedAt=0}},
    state(){return rec?rec.state:"inactive"},
    /* seconds recorded so far (pauses left out), and the microphone analyser for the sur meter */
    elapsed(){return((pausedAt||Date.now())-started-pausedTotal)/1000},
    tap(){return an&&ctx?{an,sr:ctx.sampleRate}:null},
    stop(){return new Promise(res=>{if(!rec||rec.state==="inactive")return res(null);const type=rec.mimeType||"audio/webm";
      rec.onstop=()=>{const base=type.split(";")[0];const ext=base==="audio/mp4"?"m4a":base==="audio/ogg"?"ogg":"weba";
        const d=new Date();const name=`recording-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}-${String(d.getHours()).padStart(2,"0")}${String(d.getMinutes()).padStart(2,"0")}.${ext}`;
        const blob=new File(chunks,name,{type:base});this.cancel(true);res(blob)};rec.stop()})},
    cancel(keep){cancelAnimationFrame(timer);an=null;if(ctx){try{ctx.close()}catch(e){}ctx=null}if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}if(!keep&&rec&&rec.state!=="inactive"){rec.onstop=null;try{rec.stop()}catch(e){}}if(!keep)chunks=[];if(!keep)rec=null}
  };
}

/* ------------------------------------------------------------------ sing along
   Plays a bhajan's music and records the member's voice over it, mixed into one file in real time.
   The music goes to the speakers/headphones and into the mix; the microphone goes only into the mix
   (never to the speakers, so there is no feedback). The music is delayed in the mix by "timing" ms to
   make up for the time sound takes to reach the ears and come back through the microphone. */
async function loadMusic(url){
  const r=await fetch(url);if(!r.ok)throw new Error("Could not load the music.");const ab=await r.arrayBuffer();
  const C=new (window.AudioContext||window.webkitAudioContext)();try{return await C.decodeAudioData(ab)}catch(e){throw new Error("This file's music could not be opened for singing along.")}finally{try{C.close()}catch(e){}}
}
function mixRecorder(){
  let ctx=null,stream=null,rec=null,chunks=[],src=null,mg=null,vg=null,an=null,raf=0,started=0,ended=null;
  const pick=()=>["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4","audio/webm"].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||"";
  return{
    /* buffer: AudioBuffer of the music. o: {music:0..1.5, voice:0..2, timing:ms, onLevel(level,sec), onEnd()} */
    async start(buffer,o){
      o=o||{};ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:"interactive"});if(ctx.state==="suspended")await ctx.resume();
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,latency:0}});
      const dest=ctx.createMediaStreamDestination();
      mg=ctx.createGain();mg.gain.value=o.music==null?.8:o.music;
      const dl=ctx.createDelay(1);dl.delayTime.value=Math.max(0,Math.min(1,(o.timing||0)/1000));
      src=ctx.createBufferSource();src.buffer=buffer;src.connect(mg);mg.connect(ctx.destination);mg.connect(dl);dl.connect(dest);
      vg=ctx.createGain();vg.gain.value=o.voice==null?1:o.voice;const mic=ctx.createMediaStreamSource(stream);mic.connect(vg);vg.connect(dest);
      an=ctx.createAnalyser();an.fftSize=2048;mic.connect(an);
      const type=pick();rec=new MediaRecorder(dest.stream,type?{mimeType:type,audioBitsPerSecond:128000}:{audioBitsPerSecond:128000});chunks=[];
      rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
      ended=o.onEnd;src.onended=()=>{if(rec&&rec.state!=="inactive")setTimeout(()=>ended&&ended(),Math.max(150,(o.timing||0)+150))};
      rec.start(1000);src.start();started=ctx.currentTime;
      const buf=new Uint8Array(an.fftSize);const tick=()=>{if(!an)return;an.getByteTimeDomainData(buf);let m=0;for(const v of buf)m=Math.max(m,Math.abs(v-128));
        const sec=ctx.currentTime-started;o.onLevel&&o.onLevel(m/128,sec,buffer.duration);if(o.maxSec&&sec>=o.maxSec){ended&&ended();return}raf=requestAnimationFrame(tick)};tick();
    },
    elapsed(){return ctx?ctx.currentTime-started:0},
    tap(){return an&&ctx?{an,sr:ctx.sampleRate}:null},
    setMusic(v){if(mg)mg.gain.setTargetAtTime(v,ctx.currentTime,.05)},
    setVoice(v){if(vg)vg.gain.setTargetAtTime(v,ctx.currentTime,.05)},
    state(){return rec?rec.state:"inactive"},
    pause(){},resume(){},
    stop(baseName){return new Promise(res=>{if(!rec||rec.state==="inactive")return res(null);const type=rec.mimeType||"audio/webm";
      rec.onstop=()=>{const b=type.split(";")[0];const ext=b==="audio/mp4"?"m4a":b==="audio/ogg"?"ogg":"weba";
        const f=new File(chunks,String(baseName||"sing-along").replace(/[^\w\- ]+/g,"").trim().slice(0,60).replace(/\s+/g,"-")+"."+ext,{type:b});this.cancel(true);res(f)};
      try{src&&src.stop()}catch(e){}rec.stop()})},
    cancel(keep){cancelAnimationFrame(raf);an=null;ended=null;try{src&&src.stop()}catch(e){}src=null;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
      if(!keep&&rec&&rec.state!=="inactive"){rec.onstop=null;try{rec.stop()}catch(e){}}if(ctx){const c=ctx;setTimeout(()=>{try{c.close()}catch(e){}},300);ctx=null}if(!keep){chunks=[];rec=null}},
    /* a rough start value for "timing": how late the voice reaches the mix compared with the music */
    guessTiming(){try{const C=ctx||new (window.AudioContext||window.webkitAudioContext)();const ms=Math.round(((C.baseLatency||0)+(C.outputLatency||0))*1000)+40;if(!ctx)C.close();return Math.min(400,Math.max(40,ms))}catch(e){return 80}}
  };
}

/* ------------------------------------------------------------------ backends */
const uid=()=>(crypto.randomUUID?crypto.randomUUID():"id-"+Date.now().toString(36)+Math.random().toString(36).slice(2));
const now=()=>new Date().toISOString();
const listeners=[];const changed=()=>listeners.forEach(f=>{try{f()}catch(e){console.error(e)}});
async function viewer(){
  const S=window.SPC;if(!S)return null;await S.whenReady();const s=await S.session();if(!s||s.guest)return null;
  const p=s.profile||{};const verified=S.verified?S.verified(s):true;
  const active=verified&&p.status==="active"&&(S.approved?S.approved(s):true);
  return{id:s.user.id,email:(s.user.email||p.email||"").toLowerCase(),name:p.name||"",active,verified,status:p.status,staff:!!(S.isAdmin&&S.isAdmin(p))&&active,session:s};
}
async function settings(){try{const s=await window.SPC.getSettings();return Object.assign({},DEFAULTS,s&&s.bhajans)}catch(e){return Object.assign({},DEFAULTS)}}
function limits(mine,S,size){
  const hr=Date.now()-36e5,day=Date.now()-864e5;
  if(mine.filter(x=>Date.parse(x.created_at)>hr).length>=S.perHour)throw new Error(`You have added ${S.perHour} items in the last hour. Please try again a little later.`);
  if(mine.filter(x=>Date.parse(x.created_at)>day).length>=S.perDay)throw new Error(`You have added ${S.perDay} items today. Please try again tomorrow.`);
  if(mine.length>=S.maxItems)throw new Error(`Your space holds ${S.maxItems} items. Please delete some first.`);
  const used=mine.reduce((a,x)=>a+(+x.file_size||0),0);if(size&&used+size>S.quotaMB*1048576)throw new Error(`Your space is full (${S.quotaMB} MB). Please delete some recordings first.`);
}
function statusFor(vis,S,staff){return vis==="public"&&S.reviewPublic&&!staff?"review":"ok"}

function Demo(){
  const KEY="spb-demo-v1";
  const load=()=>{try{const j=JSON.parse(localStorage.getItem(KEY));if(j&&j.v===1)return j}catch(e){}return null};
  let db=load();const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){throw new Error("This browser's demo storage is full.")}};
  let idb=null;const store=()=>idb||(idb=new Promise((res,rej)=>{const r=indexedDB.open("spb-demo-files",1);r.onupgradeneeded=()=>r.result.createObjectStore("f");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const put=async(k,b)=>{const d=await store();return new Promise((res,rej)=>{const t=d.transaction("f","readwrite");t.objectStore("f").put(b,k);t.oncomplete=res;t.onerror=()=>rej(t.error)})};
  const get=async k=>{const d=await store();return new Promise(res=>{const r=d.transaction("f").objectStore("f").get(k);r.onsuccess=()=>res(r.result||null);r.onerror=()=>res(null)})};
  const del=async k=>{try{const d=await store();d.transaction("f","readwrite").objectStore("f").delete(k)}catch(e){}};
  function seed(){const t=d=>new Date(Date.now()-d*864e5).toISOString();
    db={v:1,reports:[],items:[
      {id:uid(),user_id:"demo-kishore",owner_name:"Demo Kishore",kind:"link",media:"audio",title:"BhaktiSound library (shared with members)",singer:"",notes:"Sample shared item for the demo.",
        url:"https://www.swaminarayan.faith/bhaktisound/",embed:null,host:"swaminarayan.faith",visibility:"members",shared_with:[],status:"ok",reports:0,created_at:t(3),updated_at:t(3)},
      {id:uid(),user_id:"demo-kishore",owner_name:"Demo Kishore",kind:"link",media:"audio",title:"Sample item waiting for a moderator",singer:"",notes:"Shared with everyone, so a moderator checks it first.",
        url:"https://www.swaminarayan.faith/bhaktisound/",embed:null,host:"swaminarayan.faith",visibility:"public",shared_with:[],status:"review",reports:0,created_at:t(1),updated_at:t(1)}]};save()}
  if(!db)seed();
  return{
    mode:"demo",
    async list(){const v=await viewer();db=load()||db;return db.items.filter(r=>visible(r,v)).map(r=>Object.assign({},r))},
    async add(item,file){const v=await viewer();if(!v||!v.active)throw new Error("Please sign in with a verified, approved account first.");const S=await settings();
      const mine=db.items.filter(x=>x.user_id===v.id);limits(mine,S,file&&file.size);
      if(item.sha256&&mine.some(x=>x.sha256===item.sha256))throw new Error("This file is already in your space.");
      if(item.url&&mine.some(x=>x.url===item.url))throw new Error("This link is already in your space.");
      const row=Object.assign({id:uid(),user_id:v.id,owner_name:v.name||v.email.split("@")[0],reports:0,created_at:now(),updated_at:now(),file_path:null},item);
      row.status=statusFor(row.visibility,S,v.staff);
      if(file){row.file_path=v.id+"/"+row.id+"."+(item.ext||"bin");await put(row.file_path,file)}
      delete row.ext;db.items.unshift(row);save();changed();return row},
    async update(id,patch){const v=await viewer();const r=db.items.find(x=>x.id===id);if(!r||!v)throw new Error("Not found.");
      const S=await settings();
      if(r.user_id===v.id){["title","singer","notes","visibility","shared_with"].forEach(k=>{if(patch[k]!==undefined)r[k]=patch[k]});
        if(patch.visibility!==undefined&&r.status!=="hidden")r.status=statusFor(r.visibility,S,v.staff)}
      else if(staffCan(r,v)&&patch.status)r.status=patch.status;else throw new Error("You can only change your own items.");
      r.updated_at=now();save();changed();return r},
    async remove(id){const v=await viewer();const i=db.items.findIndex(x=>x.id===id&&v&&(x.user_id===v.id||staffCan(x,v)));if(i<0)throw new Error("Not found.");
      const r=db.items[i];if(r.file_path)await del(r.file_path);db.items.splice(i,1);db.reports=db.reports.filter(x=>x.item!==id);save();changed()},
    async report(id,reason){const v=await viewer();if(!v||!v.active)throw new Error("Please sign in to report.");const r=db.items.find(x=>x.id===id);if(!r||!visible(r,v)||r.user_id===v.id)throw new Error("Not found.");
      if(db.reports.some(x=>x.item===id&&x.user===v.id))throw new Error("You have already reported this.");
      db.reports.push({item:id,user:v.id,reason:String(reason||"").slice(0,300),at:now()});r.reports=db.reports.filter(x=>x.item===id).length;
      const S=await settings();if(r.reports>=S.reportsToHide&&r.status==="ok")r.status="review";save();changed()},
    async fileUrl(path){const b=await get(path);return b?URL.createObjectURL(b):null}
  };
}

function Live(){
  const sb=()=>window.SPC.client();
  const ok=r=>{if(r.error){const m=r.error.message||String(r.error);throw new Error(/row-level security|permission denied/i.test(m)?"You do not have permission to do that.":m.replace(/^.*?ERROR:\s*/,""))}return r.data};
  const BUCKET="bhajans";
  return{
    mode:"live",
    async list(){await window.SPC.whenReady();return ok(await sb().from("bhajans").select("*").order("created_at",{ascending:false}).limit(1000))},
    async add(item,file){const v=await viewer();if(!v||!v.active)throw new Error("Please sign in with a verified, approved account first.");const S=await settings();
      const mine=ok(await sb().from("bhajans").select("id,created_at,file_size,sha256,url").eq("user_id",v.id));limits(mine,S,file&&file.size);
      if(item.sha256&&mine.some(x=>x.sha256===item.sha256))throw new Error("This file is already in your space.");
      if(item.url&&mine.some(x=>x.url===item.url))throw new Error("This link is already in your space.");
      const id=uid();const row=Object.assign({id},item);delete row.ext;
      if(file){row.file_path=v.id+"/"+id+"."+item.ext;ok(await sb().storage.from(BUCKET).upload(row.file_path,file,{contentType:item.file_type,upsert:false,cacheControl:"3600"}))}
      try{const r=ok(await sb().from("bhajans").insert(row).select().single());changed();return r}
      catch(e){if(row.file_path)await sb().storage.from(BUCKET).remove([row.file_path]);throw e}},
    async update(id,patch){const r=ok(await sb().from("bhajans").update(patch).eq("id",id).select().single());changed();return r},
    async remove(id){const r=ok(await sb().from("bhajans").delete().eq("id",id).select("file_path").maybeSingle());if(r&&r.file_path)await sb().storage.from(BUCKET).remove([r.file_path]);changed()},
    async report(id,reason){ok(await sb().from("bhajan_reports").insert({bhajan_id:id,reason:String(reason||"").slice(0,300)}));changed()},
    async fileUrl(path){const d=ok(await sb().storage.from(BUCKET).createSignedUrl(path,3600));return d.signedUrl}
  };
}

/* the sur analysis kept with a recording: at most 400 KB (about 30 minutes) */
function fitAnalysis(a){if(!a||typeof a!=="object")return null;let j=JSON.stringify(a);if(j.length>400000){a=Object.assign({},a,{env:null});j=JSON.stringify(a)}return j.length>400000?null:a}
let impl=null;const B=()=>impl||(impl=window.SPC&&window.SPC.mode==="live"?Live():Demo());
window.SPB={
  DEFAULTS,VIS,TYPES,ALLOWED_MIMES,
  sniff,findMarkers,checkName,checkMedia,checkLink,checkText,checkPeople,emails,visible,hostOk,mmss,recorder,mixRecorder,loadMusic,viewer,settings,
  mode:()=>B().mode,
  on(f){listeners.push(f);return()=>{const i=listeners.indexOf(f);if(i>=0)listeners.splice(i,1)}},
  list:()=>B().list(),
  /* add a checked file or recording. c = result of checkMedia */
  async addFile(c,meta,kind){if(!c||!c.ok)throw new Error("The file did not pass the safety checks.");const t=checkText(meta);if(t.length)throw new Error(t[0]);
    const vis=VIS.some(v=>v.k===meta.visibility)?meta.visibility:"private";const people=vis==="people"?emails(meta.shared_with):[];const pe=checkPeople(people);if(pe.length)throw new Error(pe[0]);
    if(vis==="people"&&!people.length)throw new Error("Please type the email address of at least one person.");
    return B().add({kind:kind==="recording"?"recording":"file",media:c.media,title:meta.title.trim(),singer:(meta.singer||"").trim(),notes:(meta.notes||"").trim(),
      file_name:c.file.name,file_type:c.mime,file_size:c.file.size,duration:c.duration&&isFinite(c.duration)?Math.round(c.duration):null,sha256:c.sha256,ext:c.ext,
      url:null,embed:null,host:null,visibility:vis,shared_with:people,along_id:meta.along_id||null,analysis:fitAnalysis(meta.analysis)},c.file)},
  async addLink(raw,meta){const S=await settings();const c=checkLink(raw,{settings:S});if(!c.ok)throw new Error(c.issues[0].msg);const t=checkText(meta);if(t.length)throw new Error(t[0]);
    const vis=VIS.some(v=>v.k===meta.visibility)?meta.visibility:"private";const people=vis==="people"?emails(meta.shared_with):[];const pe=checkPeople(people);if(pe.length)throw new Error(pe[0]);
    if(vis==="people"&&!people.length)throw new Error("Please type the email address of at least one person.");
    return B().add({kind:"link",media:c.media,title:meta.title.trim(),singer:(meta.singer||"").trim(),notes:(meta.notes||"").trim(),file_name:null,file_type:null,file_size:null,duration:null,sha256:null,
      url:c.url,embed:c.embed,host:c.host,visibility:vis,shared_with:people})},
  async share(id,vis,people){if(!VIS.some(v=>v.k===vis))throw new Error("Unknown choice.");const list=vis==="people"?emails(people):[];const pe=checkPeople(list);if(pe.length)throw new Error(pe[0]);
    if(vis==="people"&&!list.length)throw new Error("Please type the email address of at least one person.");return B().update(id,{visibility:vis,shared_with:list})},
  async rename(id,meta){const t=checkText(meta);if(t.length)throw new Error(t[0]);return B().update(id,{title:meta.title.trim(),singer:(meta.singer||"").trim(),notes:(meta.notes||"").trim()})},
  moderate:(id,status)=>B().update(id,{status}),
  remove:id=>B().remove(id),
  report:(id,reason)=>B().report(id,reason),
  fileUrl:p=>B().fileUrl(p)
};
})();
