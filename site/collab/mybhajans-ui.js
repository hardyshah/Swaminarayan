/* "My bhajans" panel: record, upload or link bhajans into the member's own private space.
   Renders into <section id="mybhajans"> (audio.html). Needs site/collab/config.js, store.js and mybhajans.js first. */
(function(){
"use strict";
const root=document.getElementById("mybhajans");if(!root||!window.SPB||!window.SPC)return;
const B=window.SPB,S=window.SPC;
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=sel=>root.querySelector(sel),$$=sel=>[...root.querySelectorAll(sel)];
const mb=n=>!n?"0 MB":n<1048576?Math.max(1,Math.round(n/1024))+" KB":(n/1048576).toFixed(n<10485760?1:0)+" MB";
const day=s=>{try{return new Date(s).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}catch(e){return""}};

const css=`
.spb{padding:20px 20px 16px;margin:14px 0;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:var(--r,12px);box-shadow:var(--shadow,none)}
.spb h2{font-family:var(--f-read,serif);font-size:clamp(22px,4vw,28px);margin:4px 0 6px;line-height:1.2}
.spb h2 .gu{display:block;font-family:var(--f-display,serif);font-weight:400;color:var(--saffron,#b9560c);font-size:.72em}
.spb .lead{margin:0 0 12px;color:var(--ink-2,#555);font-size:14.5px;max-width:72ch}
.spb .lock{display:inline-flex;gap:6px;align-items:center;background:var(--peacock-soft,#d6e7e6);color:var(--peacock,#0e5a61);border-radius:999px;padding:3px 11px;font-size:13px;font-weight:600}
.spb .demo{display:inline-block;margin-left:6px;background:var(--saffron-soft,#f8e2cb);color:var(--saffron-strong,#9a4507);border-radius:999px;padding:3px 10px;font-size:12.5px;font-weight:600}
.spb .tabs{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0 0;border-bottom:1px solid var(--line,#ddd)}
.spb .tabs button{font:inherit;font-size:14.5px;font-weight:600;border:1px solid transparent;border-bottom:none;background:none;color:var(--ink-2,#555);padding:8px 14px;border-radius:10px 10px 0 0;cursor:pointer;margin-bottom:-1px}
.spb .tabs button[aria-selected=true]{background:var(--surface,#fff);border-color:var(--line,#ddd);color:var(--saffron-strong,#9a4507)}
.spb .pane{border:1px solid var(--line,#ddd);border-top:none;border-radius:0 0 12px 12px;padding:16px;background:var(--surface,#fff)}
.spb label{display:block;font-size:13px;font-weight:600;color:var(--ink-2,#555);margin:10px 0 4px}
.spb input[type=text],.spb input[type=url],.spb input[type=email],.spb textarea{font:inherit;font-size:15px;width:100%;box-sizing:border-box;border:1px solid var(--line,#ddd);border-radius:10px;padding:8px 11px;background:var(--paper,#fafafa);color:var(--ink,#111)}
.spb textarea{min-height:64px;resize:vertical}
.spb .row{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}@media(max-width:600px){.spb .row{grid-template-columns:1fr}}
.spb .vis{display:flex;flex-wrap:wrap;gap:6px}
.spb .vis label{display:inline-flex;gap:6px;align-items:center;margin:0;border:1px solid var(--line,#ddd);border-radius:999px;padding:5px 12px;font-weight:500;color:var(--ink,#111);cursor:pointer;font-size:14px}
.spb .vis input{accent-color:var(--saffron,#b9560c)}.spb .vis label:has(input:checked){border-color:var(--saffron,#b9560c);background:var(--saffron-soft,#f8e2cb)}
.spb .hint{font-size:12.5px;color:var(--ink-3,#777);margin:6px 0 0}
.spb .acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;align-items:center}
.spb .checks{list-style:none;margin:10px 0 0;padding:10px 12px;border-radius:10px;background:var(--sunk,#eee);font-size:13.5px}
.spb .checks li{margin:3px 0}.spb .checks .bad{color:var(--bad,#b3261e);font-weight:600}.spb .checks .ok{color:var(--good,#2f7d32)}
.spb .drop{border:2px dashed var(--line,#ccc);border-radius:12px;padding:22px;text-align:center;color:var(--ink-2,#555);cursor:pointer}
.spb .drop.over{border-color:var(--saffron,#b9560c);background:var(--saffron-soft,#f8e2cb)}
.spb .rec{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.spb .recbtn{width:64px;height:64px;border-radius:50%;border:none;background:#c62828;color:#fff;font-size:26px;cursor:pointer;box-shadow:0 0 0 4px color-mix(in srgb,#c62828 25%,transparent)}
.spb .recbtn.on{animation:spbpulse 1.4s infinite}@keyframes spbpulse{50%{box-shadow:0 0 0 10px color-mix(in srgb,#c62828 10%,transparent)}}
@media (prefers-reduced-motion:reduce){.spb .recbtn.on{animation:none}}
.spb .meter{flex:1 1 160px;height:10px;border-radius:999px;background:var(--sunk,#eee);overflow:hidden}.spb .meter i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--good,#2f7d32),var(--saffron,#b9560c))}
.spb .clock{font-variant-numeric:tabular-nums;font-size:22px;font-weight:600;min-width:72px}
.spb .err{color:var(--bad,#b3261e);font-weight:600;font-size:14px;margin:8px 0 0}.spb .okmsg{color:var(--good,#2f7d32);font-weight:600;font-size:14px;margin:8px 0 0}
.spb h3{font-size:16px;margin:20px 0 6px;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.spb h3 small{font-weight:400;color:var(--ink-3,#777);font-size:13px}
.spb .items{list-style:none;margin:0;padding:0;border-top:1px solid var(--line,#ddd)}
.spb .it{padding:10px 4px;border-bottom:1px solid var(--line,#ddd)}
.spb .it .top{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:10px;align-items:start}
.spb .it .ic{font-size:20px;line-height:1.3;text-align:center}
.spb .it b{display:block;font-weight:600;font-size:15px;overflow-wrap:anywhere}.spb .it small{display:block;color:var(--ink-3,#777);font-size:12.5px;margin-top:2px}
.spb .chip{display:inline-block;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:600;background:var(--sunk,#eee);color:var(--ink-2,#555);margin-right:4px}
.spb .chip.rv{background:var(--saffron-soft,#f8e2cb);color:var(--saffron-strong,#9a4507)}.spb .chip.hd{background:color-mix(in srgb,var(--bad,#b3261e) 15%,transparent);color:var(--bad,#b3261e)}
.spb .it .ia{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
@media(max-width:600px){.spb .it .top{grid-template-columns:30px minmax(0,1fr)}.spb .it .ia{grid-column:2;justify-content:flex-start}.spb .it .more{margin-left:0}.spb{padding:16px 14px}}
.spb .it .ia button,.spb .it .ia a{font:inherit;font-size:13px;border:1px solid var(--line,#ddd);background:var(--surface,#fff);color:var(--ink,#111);border-radius:999px;padding:4px 10px;cursor:pointer;text-decoration:none}
.spb .it .ia button:hover{background:var(--sunk,#eee)}.spb .it .ia .del{color:var(--bad,#b3261e)}
.spb .it .more{margin:10px 0 0 40px}
.spb .it audio,.spb .it video,.spb .prev audio,.spb .prev video{width:100%;max-width:560px;display:block;margin-top:6px}.spb .it video,.spb .prev video{max-height:360px;background:#000;border-radius:8px}
.spb .embed{position:relative;width:100%;max-width:560px;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#000}.spb .embed iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.spb .empty{color:var(--ink-3,#777);font-size:14px;padding:10px 4px;margin:0}
.spb .quota{height:6px;border-radius:999px;background:var(--sunk,#eee);overflow:hidden;max-width:240px;margin-top:4px}.spb .quota i{display:block;height:100%;background:var(--peacock,#0e5a61)}
.spb details.safe{margin-top:16px;font-size:13.5px;color:var(--ink-2,#555)}.spb details.safe summary{cursor:pointer;font-weight:600}.spb details.safe ul{margin:6px 0 0;padding-left:20px}
.spb .spb-sel{font:inherit;font-size:15px;width:100%;max-width:560px;border:1px solid var(--line,#ddd);border-radius:10px;padding:8px 11px;background:var(--paper,#fafafa);color:var(--ink,#111);margin-bottom:10px}
.spb .sa{border:1px solid var(--line,#ddd);border-radius:10px;padding:10px 12px;margin:0 0 14px;background:var(--sunk,#f3f3f3)}.spb .sa .vis{margin:6px 0}
.spb .sliders{display:grid;gap:6px;margin-top:8px}.spb .sliders label{display:grid;grid-template-columns:130px 1fr 64px;align-items:center;gap:8px;margin:0;font-weight:500}.spb .sliders input{accent-color:var(--saffron,#b9560c)}
.spb .surtog{display:flex;gap:8px;align-items:center;font-weight:500;margin:12px 0 0;color:var(--ink,#111)}.spb .surtog input{accent-color:var(--saffron,#b9560c)}
.spb .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}`;
if(!document.getElementById("spb-css")){const st=document.createElement("style");st.id="spb-css";st.textContent=css;document.head.appendChild(st)}
root.classList.add("spb"); // not "card": the site comment pins attach to every ".card li"

let V=null,SET=B.DEFAULTS,TAB="record",ITEMS=[],REC=null,RECFILE=null,UPCHK=null,busy=false,SING="",MUSIC={},SA=null,ORIG={},SURS=null,SURRAF=0;

function shell(inner){
  root.innerHTML=`<div class="eyebrow">મારા ભજન · My bhajans</div>
  <h2><span class="gu">ભજન રેકોર્ડ કરો, અપલોડ કરો</span>Record, upload or link your bhajans</h2>
  <p class="lead"><span class="lock">🔒 Private by default</span>${B.mode()==="demo"?'<span class="demo">Demo mode: saved in this browser only</span>':""}<br>
  Everything you add stays in your own space. Nobody else can see or play it until you choose who may: only you, people you name, all members, or everyone.</p>${inner}`;
}
function visPicker(name,cur,people){
  return `<label>Who can see it</label><div class="vis" role="radiogroup">${B.VIS.map(v=>`<label><input type="radio" name="${name}" value="${v.k}"${v.k===(cur||"private")?" checked":""}> ${v.icon} ${esc(v.en)} <span lang="gu">· ${esc(v.gu)}</span></label>`).join("")}</div>
  <div class="ppl"${cur==="people"?"":" hidden"}><label>Their email addresses <small>(members' sign-in emails, separated by commas)</small></label><input type="email" multiple class="people" value="${esc((people||[]).join(", "))}" placeholder="name@example.com, other@example.com"></div>
  <p class="hint pubhint"${cur==="public"?"":" hidden"}>${SET.reviewPublic?"Items for everyone appear after a moderator has checked them. Until then only you can see it.":"Anyone visiting the site will be able to play it."}</p>`;
}
function wireVis(box){box.querySelectorAll('.vis input').forEach(r=>r.onchange=()=>{const v=box.querySelector('.vis input:checked').value;box.querySelector(".ppl").hidden=v!=="people";box.querySelector(".pubhint").hidden=v!=="public"})}
function metaForm(prefix,title,notes){
  return `<div class="row"><div><label for="${prefix}-t">Name of the bhajan</label><input type="text" id="${prefix}-t" maxlength="120" value="${esc(title||"")}" required></div>
  <div><label for="${prefix}-s">Singer <small>(optional)</small></label><input type="text" id="${prefix}-s" maxlength="80"></div></div>
  <label for="${prefix}-n">Notes <small>(optional: raag, occasion, where it was sung)</small></label><textarea id="${prefix}-n" maxlength="1000">${esc(notes||"")}</textarea>
  <div class="visbox">${visPicker(prefix+"-v","private")}</div>`;
}
function readMeta(prefix){const box=root.querySelector("#"+prefix+"-t").closest(".pane");const vis=(box.querySelector('.vis input:checked')||{}).value||"private";
  return{title:$("#"+prefix+"-t").value,singer:$("#"+prefix+"-s").value,notes:$("#"+prefix+"-n").value,visibility:vis,shared_with:(box.querySelector(".people")||{}).value||""}}
function checksList(issues){return `<ul class="checks" aria-live="polite">${issues.map(i=>`<li class="${i.bad?"bad":"ok"}">${i.bad?"✗":"✓"} ${esc(i.msg)}</li>`).join("")}</ul>`}
function say(sel,msg,ok){const el=$(sel);if(!el)return;el.className=ok?"okmsg":"err";el.textContent=msg||""}

/* ---------------------------------------------------------------- panes */
function singable(){return ITEMS.filter(r=>r.file_path&&(r.status==="ok"||(V&&r.user_id===V.id)))}
function nowPlaying(){const au=document.getElementById("au"),t=document.getElementById("pT");return au&&au.currentSrc&&t&&t.textContent?{title:t.textContent,au}:null}
function paneRecord(){
  if(!B.recorder().supported())return `<p class="empty">This browser cannot record sound. Please try Chrome, Edge, Firefox or Safari on a phone or computer, or record on your phone and use Upload.</p>`;
  const mine=singable().filter(r=>V&&r.user_id===V.id),others=singable().filter(r=>!V||r.user_id!==V.id),np=nowPlaying();
  const opt=r=>`<option value="${esc(r.id)}"${SING===r.id?" selected":""}>${esc(r.title)}${r.duration?" ("+B.mmss(r.duration)+")":""}</option>`;
  return `<label for="spb-music">🎶 Sing along with the same music <small>(optional)</small></label>
    <select id="spb-music" class="spb-sel"><option value="">No music: record my voice only</option>
      ${mine.length?`<optgroup label="From my space">${mine.map(opt).join("")}</optgroup>`:""}
      ${others.length?`<optgroup label="Shared with me">${others.map(opt).join("")}</optgroup>`:""}
      ${np?`<optgroup label="Playing now on this page"><option value="now"${SING==="now"?" selected":""}>${esc(np.title)} (BhaktiSound)</option></optgroup>`:""}
    </select>
    <div id="spb-sa" class="sa" hidden></div>
    <div class="rec"><button class="recbtn" id="spb-rec" aria-label="Start recording">●</button>
    <div class="clock" id="spb-clock" aria-live="off">0:00</div><div class="meter" aria-hidden="true"><i id="spb-lvl"></i></div>
    <button class="btn hidden" id="spb-pause">⏸ Pause</button></div>
    <label class="surtog"><input type="checkbox" id="spb-surOn"${localStorage.getItem("spb-sur")==="off"?"":" checked"}> 🎼 Show sur, raag, taal and mistakes while I sing</label>
    <div id="spb-sur"></div>
    <p class="hint" id="spb-rechint">Tap the red button and allow the microphone. Up to ${SET.maxMinutes} minutes. Tap again to stop. The recording stays on this device until you press Save.</p>
    <div id="spb-recout"></div><p id="spb-recmsg"></p>`;
}
function paintSing(){
  const box=$("#spb-sa");if(!box)return;SING=$("#spb-music").value;
  if(!SING){box.hidden=true;box.innerHTML="";$("#spb-rechint").textContent=`Tap the red button and allow the microphone. Up to ${SET.maxMinutes} minutes. Tap again to stop. The recording stays on this device until you press Save.`;return}
  box.hidden=false;
  if(SING==="now"){
    box.innerHTML=`<p class="hint"><b>Tip:</b> the track playing above comes from the BhaktiSound website, which does not let the browser mix its music into a file. Choose how to sing:</p>
      <div class="vis"><label><input type="radio" name="spb-np" value="speakers" checked> 🔊 Speakers: the microphone records the music and my voice together</label>
      <label><input type="radio" name="spb-np" value="phones"> 🎧 Headphones: save my voice only</label></div>
      <p class="hint">For a clean mix of your voice and the music, add the music to your space first (Upload) and choose it from the list.</p>`;
    $("#spb-rechint").textContent="Tap the red button. The track starts from the beginning and recording stops when it ends, or when you tap again.";return}
  const r=ITEMS.find(x=>x.id===SING);const t=SA?SA.guessTiming():B.mixRecorder().guessTiming();
  box.innerHTML=`<p class="hint">🎧 <b>Please wear headphones</b> so only your voice reaches the microphone. The music and your voice are mixed into one file as you sing.</p>
    <div class="sliders">
      <label>Music volume <input type="range" id="spb-mv" min="0" max="150" value="80"> <output id="spb-mvo">80%</output></label>
      <label>My voice volume <input type="range" id="spb-vv" min="0" max="200" value="100"> <output id="spb-vvo">100%</output></label>
      <label>Timing fix <input type="range" id="spb-tm" min="0" max="400" step="10" value="${Math.round(t/10)*10}"> <output id="spb-tmo">${Math.round(t/10)*10} ms</output></label></div>
    <p class="hint">If your voice sounds late against the music when you play it back, raise the timing fix a little and record again.</p>`;
  for(const [id,suf] of [["mv","%"],["vv","%"],["tm"," ms"]]){const i=$("#spb-"+id);i.oninput=()=>{$("#spb-"+id+"o").textContent=i.value+suf;if(REC&&REC.setMusic){if(id==="mv")REC.setMusic(i.value/100);if(id==="vv")REC.setVoice(i.value/100)}}}
  $("#spb-tm").title="Moves the music later in the mix to match the delay of your microphone and headphones";
  $("#spb-rechint").textContent=`Tap the red button. “${r?r.title:"The music"}” starts from the beginning and recording stops when it ends, or when you tap again.`;
}
function recUI(on){$("#spb-rec").classList.toggle("on",on);$("#spb-rec").textContent=on?"■":"●";$("#spb-rec").setAttribute("aria-label",on?"Stop recording":"Start recording");$("#spb-music").disabled=on;if(!on){$("#spb-pause").classList.add("hidden");$("#spb-lvl").style.width="0"}}
/* the original's sur track, worked out once per bhajan */
async function origTrack(r,msgSel){
  if(ORIG[r.id])return ORIG[r.id];if(!window.SUR)return null;
  if(!MUSIC[r.id]){say(msgSel,"Loading the music…",true);MUSIC[r.id]=await B.loadMusic(await B.fileUrl(r.file_path))}
  ORIG[r.id]=await window.SUR.trackBuffer(MUSIC[r.id],p=>say(msgSel,"Studying the original's sur and taal… "+Math.round(p*100)+"%",true));say(msgSel,"");return ORIG[r.id]}
function startSur(rec,orig,timingMs){
  stopSurLoop();const box=$("#spb-sur");if(!box||!window.SUR||!$("#spb-surOn")||!$("#spb-surOn").checked){SURS=null;if(box)box.innerHTML="";return}
  const view=window.SUR.View(box,{withOrig:!!orig,idle:"sing a note"});SURS=window.SUR.Session(view,{orig,origOffset:(timingMs||0)/1000,maxSec:SET.maxMinutes*60+10});
  const tap=rec.tap&&rec.tap();if(!tap)return;const buf=new Float32Array(tap.an.fftSize);
  const loop=()=>{if(!SURS||!REC||REC.state()==="inactive")return;if(REC.state()==="recording"){tap.an.getFloatTimeDomainData(buf);SURS.frame(rec.elapsed(),buf,tap.sr)}SURRAF=requestAnimationFrame(loop)};loop();
}
function stopSurLoop(){cancelAnimationFrame(SURRAF);SURRAF=0}
async function stopRec(){
  if(!REC||REC.state()==="inactive")return;const r=REC,ctxInfo=r.info||{};REC=null;stopSurLoop();
  const pre=Object.assign({},ctxInfo.prefill);
  if(SURS){try{pre.analysis=Object.assign(SURS.record(),{timing:ctxInfo.timing||0,along:ctxInfo.along||null})}catch(e){console.warn(e)}}
  pre.along_id=ctxInfo.along||null;
  const f=await r.stop(ctxInfo.base);if(ctxInfo.au)ctxInfo.au.pause();recUI(false);if(f)await showRecording(f,pre)}
function paneUpload(){
  const acc=Object.keys(B.TYPES).map(e=>"."+e).join(",");
  return `<div class="drop" id="spb-drop" tabindex="0" role="button" aria-label="Choose an audio or video file">⬆ <b>Choose an audio or video file</b> or drop it here<br><small>MP3, M4A, AAC, WAV, OGG, OPUS, FLAC, WEBM, MP4, MOV · up to ${SET.maxMB} MB and ${SET.maxMinutes} minutes</small></div>
    <input type="file" id="spb-file" accept="${acc}" class="sr" tabindex="-1">
    <div id="spb-upout"></div><p id="spb-upmsg"></p>`;
}
function paneLink(){
  return `<label for="spb-url">Link to a video or audio</label><input type="url" id="spb-url" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off" spellcheck="false">
    <p class="hint">Safe sites only: YouTube, Vimeo, SoundCloud, Spotify, Apple Music, archive.org and the mandir websites. Short links, logins and downloads are blocked.</p>
    <div id="spb-urlchk"></div>${metaForm("spb-l","")}
    <div class="acts"><button class="btn pri" id="spb-lsave">Save link to my space</button></div><p id="spb-lmsg"></p>`;
}
function wirePane(){
  if(TAB==="record"&&$("#spb-rec")){
    $("#spb-music").onchange=paintSing;paintSing();
    $("#spb-surOn").onchange=e=>{localStorage.setItem("spb-sur",e.target.checked?"on":"off");if(!e.target.checked){stopSurLoop();SURS=null;$("#spb-sur").innerHTML=""}};
    $("#spb-rec").onclick=async()=>{
      if(REC&&REC.state()!=="inactive")return stopRec();
      say("#spb-recmsg","");$("#spb-recout").innerHTML="";RECFILE=null;
      const lvl=(lv,sec,dur)=>{$("#spb-lvl").style.width=Math.min(100,lv*140)+"%";$("#spb-clock").textContent=B.mmss(sec)+(dur?" / "+B.mmss(dur):"")};
      try{
        if(SING&&SING!=="now"){
          const r=ITEMS.find(x=>x.id===SING);if(!r)throw new Error("That bhajan is no longer available.");
          if(!MUSIC[r.id]){say("#spb-recmsg","Loading the music…",true);MUSIC[r.id]=await B.loadMusic(await B.fileUrl(r.file_path))}
          const buf=MUSIC[r.id];if(buf.duration>SET.maxMinutes*60+5)throw new Error(`This music is longer than ${SET.maxMinutes} minutes.`);
          const surOn=$("#spb-surOn")&&$("#spb-surOn").checked;const orig=surOn?await origTrack(r,"#spb-recmsg"):null;
          REC=B.mixRecorder();REC.info={timing:+$("#spb-tm").value,along:r.id,base:r.title+" sing along",prefill:{title:r.title+" (my rendition)",notes:"Sung along with “"+r.title+"”"+(r.singer?" by "+r.singer:"")+"."}};
          await REC.start(buf,{music:$("#spb-mv").value/100,voice:$("#spb-vv").value/100,timing:+$("#spb-tm").value,onLevel:lvl,onEnd:stopRec,maxSec:SET.maxMinutes*60});
          say("#spb-recmsg","");startSur(REC,orig,+$("#spb-tm").value);
        }else{
          REC=B.recorder();let au=null,np=null;
          if(SING==="now"){np=nowPlaying();if(!np)throw new Error("Please start a track in the player first.");au=np.au;
            const phones=(root.querySelector('input[name="spb-np"]:checked')||{}).value==="phones";
            REC.info={au,base:np.title+" sing along",prefill:{title:np.title+" (my rendition)",notes:"Sung along with “"+np.title+"” from BhaktiSound"+(phones?" (my voice only).":".")}}}
          REC.onMax=stopRec;await REC.start(lvl,SET.maxMinutes*60);startSur(REC,null,0);
          if(au){au.currentTime=0;au.play().catch(()=>{});au.addEventListener("ended",stopRec,{once:true})}
          $("#spb-pause").classList.toggle("hidden",!!au);
        }
        recUI(true);if(SING)$("#spb-pause").classList.add("hidden");else $("#spb-pause").classList.remove("hidden");
      }catch(e){if(REC)REC.cancel();REC=null;recUI(false);say("#spb-recmsg",/denied|allowed|NotAllowed/i.test(e.name+e.message)?"The microphone is blocked. Please allow it in your browser's site settings and try again.":"Could not start recording: "+e.message)}
    };
    $("#spb-pause").onclick=()=>{if(!REC)return;if(REC.state()==="recording"){REC.pause();$("#spb-pause").textContent="▶ Resume"}else{REC.resume();$("#spb-pause").textContent="⏸ Pause"}};
  }
  if(TAB==="upload"){
    const inp=$("#spb-file"),drop=$("#spb-drop");
    drop.onclick=()=>inp.click();drop.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();inp.click()}};
    drop.ondragover=e=>{e.preventDefault();drop.classList.add("over")};drop.ondragleave=()=>drop.classList.remove("over");
    drop.ondrop=e=>{e.preventDefault();drop.classList.remove("over");const f=e.dataTransfer.files;if(f.length>1)return say("#spb-upmsg","Please add one file at a time.");if(f[0])checkUpload(f[0])};
    inp.onchange=()=>{if(inp.files[0])checkUpload(inp.files[0]);inp.value=""};
  }
  if(TAB==="link"){
    let t=null;const chk=async()=>{const v=$("#spb-url").value.trim();if(!v){$("#spb-urlchk").innerHTML="";return}
      const c=B.checkLink(v,{settings:SET});$("#spb-urlchk").innerHTML=c.ok?checksList([{ok:true,msg:"Safe link: "+c.label+" ("+(c.media==="audio"?"audio":"video")+")"}])+(c.embed?`<div class="embed" style="margin-top:8px">${frame(c.embed)}</div>`:""):checksList(c.issues)};
    $("#spb-url").oninput=()=>{clearTimeout(t);t=setTimeout(chk,400)};
    wireVis($(".visbox"));
    $("#spb-lsave").onclick=()=>run("#spb-lmsg",async()=>{await B.addLink($("#spb-url").value,readMeta("spb-l"));$("#spb-url").value="";$("#spb-urlchk").innerHTML="";$("#spb-l-t").value="";$("#spb-l-s").value="";$("#spb-l-n").value="";return"Saved to your space."});
  }
}
async function showRecording(f,pre){pre=pre||{};
  $("#spb-recout").innerHTML=`<p class="hint">Checking the recording…</p>`;
  const c=await B.checkMedia(f,{settings:SET});RECFILE=c;
  if(!c.ok){$("#spb-recout").innerHTML=checksList(c.issues);return}
  const u=URL.createObjectURL(c.file);
  $("#spb-recout").innerHTML=`<div class="prev"><audio controls src="${u}"></audio></div>${checksList(c.issues)}<div class="pane" style="border:none;padding:0">${metaForm("spb-r",pre.title,pre.notes)}
    <div class="acts"><button class="btn pri" id="spb-rsave">Save recording to my space</button><button class="btn" id="spb-rdrop">Discard</button></div></div>`;
  wireVis($("#spb-recout .visbox"));
  const pa=$("#spb-recout audio");if(SURS&&pa){const S=SURS;const sync=()=>{S.seek(pa.currentTime);if(!pa.paused)requestAnimationFrame(sync)};pa.onplay=sync;pa.onseeked=sync}
  $("#spb-rdrop").onclick=()=>{URL.revokeObjectURL(u);RECFILE=null;$("#spb-recout").innerHTML="";$("#spb-clock").textContent="0:00"};
  $("#spb-rsave").onclick=()=>run("#spb-recmsg",async()=>{await B.addFile(RECFILE,Object.assign(readMeta("spb-r"),{analysis:pre.analysis||null,along_id:pre.along_id||null}),"recording");URL.revokeObjectURL(u);RECFILE=null;$("#spb-recout").innerHTML="";$("#spb-clock").textContent="0:00";return"Recording saved to your space."});
}
async function checkUpload(file){
  say("#spb-upmsg","");$("#spb-upout").innerHTML=`<p class="hint">Checking “${esc(file.name)}” for safety…</p>`;
  const c=await B.checkMedia(file,{settings:SET});UPCHK=c;
  if(!c.ok){$("#spb-upout").innerHTML=checksList(c.issues)+`<p class="err">This file was not added. Nothing was sent.</p>`;return}
  const u=URL.createObjectURL(c.file),title=file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ").trim().slice(0,120);
  $("#spb-upout").innerHTML=`<div class="prev">${c.media==="video"?`<video controls src="${u}"></video>`:`<audio controls src="${u}"></audio>`}</div>${checksList(c.issues)}<div class="pane" style="border:none;padding:0">${metaForm("spb-u",title)}
    <div class="acts"><button class="btn pri" id="spb-usave">Save to my space</button><button class="btn" id="spb-udrop">Cancel</button></div></div>`;
  wireVis($("#spb-upout .visbox"));
  $("#spb-udrop").onclick=()=>{URL.revokeObjectURL(u);UPCHK=null;$("#spb-upout").innerHTML=""};
  $("#spb-usave").onclick=()=>run("#spb-upmsg",async()=>{await B.addFile(UPCHK,readMeta("spb-u"),"file");URL.revokeObjectURL(u);UPCHK=null;$("#spb-upout").innerHTML="";return"Saved to your space."});
}
async function run(msgSel,fn){if(busy)return;busy=true;say(msgSel,"Saving…",true);try{const m=await fn();say(msgSel,m,true);await refresh()}catch(e){say(msgSel,e.message||String(e))}finally{busy=false}}
function summary(x){return[x.raag&&"Raag "+x.raag,x.taal&&"Taal "+x.taal,x.bpm&&x.bpm+" BPM",x.accuracy!=null&&"Sur "+x.accuracy+"%",x.errors!=null&&x.errors+" mistakes"].filter(Boolean).join(" · ")}
/* sur meter during playback: the analysis saved while recording, or worked out live from the sound */
async function playSur(r,m,box){
  const S=window.SUR;let orig=null;const o=r.analysis&&r.analysis.along||r.along_id;
  if(o){const src=ITEMS.find(x=>x.id===o&&x.file_path);if(src){box.innerHTML=`<p class="hint">Studying the original's sur…</p>`;try{orig=await origTrack(src,null)}catch(e){orig=null}}}
  const view=S.View(box,{withOrig:!!orig,idle:m.paused?"press play":"listening"});
  const sess=S.Session(view,{orig,origOffset:(r.analysis&&r.analysis.timing||0)/1000,onPick:t=>{m.currentTime=t;m.play().catch(()=>{})}});
  let raf=0;
  if(r.analysis&&r.analysis.voice){sess.load(r.analysis);const sync=()=>{sess.seek(m.currentTime);if(!m.paused&&box.dataset.on)raf=requestAnimationFrame(sync)};m.addEventListener("play",sync);m.addEventListener("seeked",sync);sync();
    box._stop=()=>{cancelAnimationFrame(raf);m.removeEventListener("play",sync);m.removeEventListener("seeked",sync)};return}
  // no saved analysis: listen to the player itself
  try{if(!m._spbTap){const ctx=new (window.AudioContext||window.webkitAudioContext)();const src=ctx.createMediaElementSource(m);const an=ctx.createAnalyser();an.fftSize=2048;src.connect(an);src.connect(ctx.destination);m._spbTap={ctx,an}}
    const {ctx,an}=m._spbTap;if(ctx.state==="suspended")await ctx.resume();const buf=new Float32Array(an.fftSize);
    const loop=()=>{if(!box.dataset.on)return;if(!m.paused){an.getFloatTimeDomainData(buf);sess.frame(m.currentTime,buf,ctx.sampleRate)}raf=requestAnimationFrame(loop)};loop();
    if(m.paused)m.play().catch(()=>{});box._stop=()=>cancelAnimationFrame(raf)}
  catch(e){box.innerHTML=`<p class="err">The sur meter cannot listen to this file in this browser.</p>`}
}
function frame(src){return `<iframe src="${esc(src)}" title="Video player" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`}

/* ---------------------------------------------------------------- lists */
const icon=r=>r.kind==="link"?"🔗":r.kind==="recording"?"🎙️":r.media==="video"?"🎬":"🎵";
function visChip(r){const v=B.VIS.find(x=>x.k===r.visibility)||B.VIS[0];let s=`<span class="chip">${v.icon} ${esc(v.en)}${r.visibility==="people"?" ("+(r.shared_with||[]).length+")":""}</span>`;
  if(r.status==="review")s+=`<span class="chip rv">${r.reports>=SET.reportsToHide?"Reported, waiting for a moderator":"Waiting for a moderator"}</span>`;if(r.status==="hidden")s+=`<span class="chip hd">Hidden by a moderator</span>`;return s}
function item(r,mode){
  const meta=[r.singer&&esc(r.singer),r.duration&&B.mmss(r.duration),r.file_size&&mb(r.file_size),r.kind==="link"&&esc(r.host),mode!=="mine"&&r.owner_name&&"by "+esc(r.owner_name),day(r.created_at)].filter(Boolean).join(" · ");
  let a=`<button data-a="play">▶ ${r.kind==="link"&&!r.embed?"Open":"Play"}</button>`;
  if(r.file_path&&mode!=="review"&&V&&V.active)a+=`<button data-a="sing" title="Record yourself singing over this music">🎤 Sing along</button>`;
  if(mode==="mine")a+=`<button data-a="share">Who can see</button><button data-a="edit">Edit</button><button class="del" data-a="del">Delete</button>`;
  else if(mode==="review")a+=`<button data-a="ok">✓ Approve</button><button data-a="hide">Hide</button><button class="del" data-a="del">Delete</button>`;
  else if(V&&V.active)a+=`<button data-a="report">⚑ Report</button>`;
  return `<li class="it" data-id="${esc(r.id)}" data-mode="${mode}"><div class="top"><span class="ic" aria-hidden="true">${icon(r)}</span><div><b>${esc(r.title)}</b><small>${meta}</small><small>${mode==="mine"||mode==="review"?visChip(r):""}</small>${r.notes?`<small>${esc(r.notes)}</small>`:""}</div><div class="ia">${a}</div></div><div class="more"></div></li>`;
}
function list(title,rows,mode,empty,extra){return `<h3>${title} <small>${rows.length} item${rows.length===1?"":"s"}${extra||""}</small></h3>${rows.length?`<ul class="items">${rows.map(r=>item(r,mode)).join("")}</ul>`:`<p class="empty">${empty}</p>`}`}

async function refresh(){
  try{ITEMS=await B.list()}catch(e){ITEMS=[];console.warn(e)}
  const box=$("#spb-lists");if(!box)return;
  const mine=ITEMS.filter(r=>V&&r.user_id===V.id),others=ITEMS.filter(r=>!V||r.user_id!==V.id);
  const review=V&&V.staff?others.filter(r=>r.status!=="ok"):[];
  const withMe=others.filter(r=>r.status==="ok"&&r.visibility==="people");
  const community=others.filter(r=>r.status==="ok"&&(r.visibility==="members"||r.visibility==="public"));
  let h="";
  if(V&&V.active){const used=mine.reduce((a,r)=>a+(+r.file_size||0),0),pct=Math.min(100,used/(SET.quotaMB*1048576)*100);
    h+=list("🔒 My space",mine,"mine","Nothing here yet. Record, upload or link your first bhajan above.",` · ${mb(used)} of ${SET.quotaMB} MB used`)+`<div class="quota" aria-label="Space used"><i style="width:${pct}%"></i></div>`;
    if(review.length)h+=list("🛡️ Waiting for a moderator",review,"review","");
    h+=list("👥 Shared with me",withMe,"other","When someone shares a bhajan with you, it appears here.");
  }
  h+=list("🌐 Shared by members",community,"other",V&&V.active?"No member has shared anything with everyone yet.":"Nothing shared with everyone yet. Members see more after signing in.");
  box.innerHTML=h;
  if(TAB==="record"&&$("#spb-music")&&!(REC&&REC.state()!=="inactive")&&!RECFILE){const keep=$("#spb-recmsg")?$("#spb-recmsg").outerHTML:"";$("#spb-pane").innerHTML=paneRecord();if(keep)$("#spb-recmsg").outerHTML=keep;wirePane()}
}
async function onItem(e){
  const btn=e.target.closest("button[data-a]");if(!btn)return;const li=btn.closest(".it"),id=li.dataset.id,r=ITEMS.find(x=>x.id===id);if(!r)return;const more=li.querySelector(".more");
  const a=btn.dataset.a;const err=m=>{more.innerHTML=`<p class="err">${esc(m)}</p>`};
  try{
    if(a==="play"){
      if(more.dataset.open==="play"){more.innerHTML="";more.dataset.open="";return}more.dataset.open="play";
      if(r.kind==="link"){if(r.embed)more.innerHTML=`<div class="embed">${frame(r.embed)}</div>`;else{more.innerHTML=`<p class="hint">Opens ${esc(r.host)} in a new tab.</p>`;window.open(r.url,"_blank","noopener,noreferrer")}return}
      more.innerHTML=`<p class="hint">Loading…</p>`;const u=await B.fileUrl(r.file_path);if(!u)return err("The file could not be found.");
      const main=document.getElementById("au");if(main&&!main.paused)main.pause();
      more.innerHTML=(r.media==="video"?`<video controls autoplay playsinline crossorigin="anonymous" controlslist="nodownload" src="${esc(u)}"></video>`:`<audio controls autoplay crossorigin="anonymous" controlslist="nodownload" src="${esc(u)}"></audio>`)
        +(window.SUR?`<div class="acts"><button class="btn" data-a="sur">🎼 Sur, raag, taal and mistakes</button>${r.analysis&&r.analysis.summary?`<small class="hint">${esc(summary(r.analysis.summary))}</small>`:""}</div><div class="surbox"></div>`:"");
      $$(".it audio,.it video").forEach(m=>{if(!more.contains(m))m.pause()});return}
    if(a==="share"){more.dataset.open="share";more.innerHTML=`<div class="visbox">${visPicker("spb-sv-"+id,r.visibility,r.shared_with)}</div><div class="acts"><button class="btn pri" data-a="share-save">Save</button><button class="btn" data-a="close">Cancel</button></div>`;wireVis(more.querySelector(".visbox"));return}
    if(a==="share-save"){const v=more.querySelector(".vis input:checked").value;await B.share(id,v,more.querySelector(".people").value);await refresh();return}
    if(a==="edit"){more.dataset.open="edit";more.innerHTML=`<div class="row"><div><label>Name</label><input type="text" class="e-t" maxlength="120" value="${esc(r.title)}"></div><div><label>Singer</label><input type="text" class="e-s" maxlength="80" value="${esc(r.singer||"")}"></div></div><label>Notes</label><textarea class="e-n" maxlength="1000">${esc(r.notes||"")}</textarea><div class="acts"><button class="btn pri" data-a="edit-save">Save</button><button class="btn" data-a="close">Cancel</button></div>`;return}
    if(a==="edit-save"){await B.rename(id,{title:more.querySelector(".e-t").value,singer:more.querySelector(".e-s").value,notes:more.querySelector(".e-n").value});await refresh();return}
    if(a==="del"){if(btn.dataset.sure){await B.remove(id);await refresh();return}btn.dataset.sure="1";btn.textContent="Tap again to delete";setTimeout(()=>{if(btn.isConnected){delete btn.dataset.sure;btn.textContent="Delete"}},4000);return}
    if(a==="ok"||a==="hide"){await B.moderate(id,a==="ok"?"ok":"hidden");await refresh();return}
    if(a==="report"){more.dataset.open="report";more.innerHTML=`<label>What is wrong?</label><input type="text" class="rp" maxlength="300" placeholder="For example: not a bhajan, spam, unsafe link"><div class="acts"><button class="btn pri" data-a="report-send">Send report</button><button class="btn" data-a="close">Cancel</button></div>`;return}
    if(a==="report-send"){await B.report(id,more.querySelector(".rp").value);more.innerHTML=`<p class="okmsg">Thank you. A moderator will look at it.</p>`;return}
    if(a==="sur"){const m=more.querySelector("audio,video"),box=more.querySelector(".surbox");if(!m||!box)return;if(box.dataset.on){box.innerHTML="";delete box.dataset.on;if(box._stop)box._stop();return}
      box.dataset.on="1";btn.disabled=true;try{await playSur(r,m,box)}finally{btn.disabled=false}return}
    if(a==="sing"){if(REC&&REC.state()!=="inactive")return err("Please stop the current recording first.");SING=id;setTab("record");root.scrollIntoView({behavior:"smooth",block:"start"});return}
    if(a==="close"){more.innerHTML="";more.dataset.open="";return}
  }catch(x){err(x.message||String(x))}
}

function setTab(k){TAB=k;$$(".tabs button").forEach(x=>x.setAttribute("aria-selected",x.dataset.tab===k));$("#spb-pane").innerHTML=TAB==="record"?paneRecord():TAB==="upload"?paneUpload():paneLink();wirePane()}
async function render(){
  try{await S.whenReady()}catch(e){}
  V=await B.viewer().catch(()=>null);SET=await B.settings();
  if(!SET.enabled){shell(`<p class="empty">Adding bhajans is switched off by the admin for now.</p><div id="spb-lists"></div>`);return refresh()}
  if(!V){shell(`<p>Please <a class="btn pri" href="login.html">Sign in</a> to record, upload or link your own bhajans.</p><div id="spb-lists"></div>`);return refresh()}
  if(!V.active){shell(`<p>Your account needs a verified email and mobile number${S.approved?" and the admin's approval":""} first. Please finish this on <a href="me.html">My Satsang</a>.</p><div id="spb-lists"></div>`);return refresh()}
  shell(`<div class="tabs" role="tablist">${[["record","🎙️ Record"],["upload","⬆ Upload"],["link","🔗 Add a link"]].map(([k,t])=>`<button role="tab" data-tab="${k}" aria-selected="${k===TAB}">${t}</button>`).join("")}</div>
    <div class="pane" role="tabpanel" id="spb-pane">${TAB==="record"?paneRecord():TAB==="upload"?paneUpload():paneLink()}</div>
    <details class="safe"><summary>🛡️ How your files are kept safe</summary><ul>
      <li>Only real audio and video files are accepted. Each file's inner signature is checked, so a program renamed to “.mp3” is refused.</li>
      <li>Files with hidden programs or scripts inside, double names like “song.exe.mp3”, or hidden characters in the name are refused.</li>
      <li>Your browser must be able to play the file, and it must be under ${SET.maxMB} MB and ${SET.maxMinutes} minutes. Tags and pictures inside MP3s are removed.</li>
      <li>Links must be https and from safe sites. Short links, bare IP addresses, look-alike site names, login, payment and prize pages, and downloads are refused.</li>
      <li>Up to ${SET.perHour} new items an hour and ${SET.perDay} a day; ${SET.quotaMB} MB of space each. If ${SET.reportsToHide} members report a shared item, it is hidden until a moderator checks it.</li>
      <li>Files are kept in a private store. Others can only play them through short-lived links, and only when you have shared the item with them.</li></ul></details>
    <div id="spb-lists"></div>`);
  $$(".tabs button").forEach(b=>b.onclick=()=>{if(REC&&REC.state()!=="inactive")return say("#spb-recmsg","Please stop the recording first.");setTab(b.dataset.tab)});
  await refresh();setTab(TAB);
}
root.addEventListener("click",onItem);
S.on&&S.on("auth",()=>{if(!(REC&&REC.state()!=="inactive"))render()});
window.addEventListener("beforeunload",e=>{if(REC&&REC.state()!=="inactive"||RECFILE){e.preventDefault();e.returnValue=""}});
render();
})();
