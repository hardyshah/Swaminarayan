/* SUR — live Indian and Western music analysis of a singing voice, for the My bhajans panel.
   window.SUR gives:
     pitch(frame, sampleRate)          → {hz, clarity} by the YIN method (de Cheveigné & Kawahara, 2002)
     swar(cents, saCents)              → Sa Re Ga… with komal/tivra and saptak, plus the Western note and cents
     guessSa(hist), guessRaag(hist)    → tonic, raag and thaat guesses from how long each note was sung
     tempo(envelope, rate)             → beats per minute, laya and a taal guess from note onsets
     trackBuffer(audioBuffer)          → pitch + onset track of a whole recording (for the original music)
     View(el, opts)                    → the on-screen meter, pitch graph, raag/taal chips and error list
     Session(view, opts)               → feeds microphone or player frames into a View and keeps a record
   Everything runs in the browser; nothing is sent anywhere.
   Pitch is kept in cents above C0 (16.35 Hz), so 1200 cents = one octave. */
(function(){
"use strict";
if(window.SUR)return;
const C0=16.351597831287414;
const hzToC=hz=>1200*Math.log2(hz/C0);
const cToHz=c=>C0*Math.pow(2,c/1200);
const mod=(a,n)=>((a%n)+n)%n;
const fold=d=>{d=mod(d+600,1200)-600;return d};           // difference folded to −600…+600 cents

/* ---------------------------------------------------------------- pitch (YIN) */
function pitch(buf,sr,minHz,maxHz){
  minHz=minHz||70;maxHz=maxHz||1100;
  const W=Math.floor(buf.length/2),tMin=Math.max(2,Math.floor(sr/maxHz)),tMax=Math.min(W-1,Math.ceil(sr/minHz));
  let rms=0;for(let i=0;i<buf.length;i++)rms+=buf[i]*buf[i];rms=Math.sqrt(rms/buf.length);
  if(rms<0.008)return{hz:0,clarity:0,rms};
  const d=new Float32Array(tMax+1);
  for(let t=tMin;t<=tMax;t++){let s=0;for(let i=0;i<W;i++){const x=buf[i]-buf[i+t];s+=x*x}d[t]=s}
  // cumulative mean normalised difference
  let run=0;for(let t=1;t<tMin;t++){let s=0;for(let i=0;i<W;i++){const x=buf[i]-buf[i+t];s+=x*x}run+=s}
  let best=-1;const cm=new Float32Array(tMax+1);
  for(let t=tMin;t<=tMax;t++){run+=d[t];cm[t]=d[t]*t/(run||1)}
  for(let t=tMin;t<=tMax;t++){if(cm[t]<0.15){while(t+1<=tMax&&cm[t+1]<cm[t])t++;best=t;break}}
  if(best<0){let m=1e9;for(let t=tMin;t<=tMax;t++)if(cm[t]<m){m=cm[t];best=t}if(m>0.35)return{hz:0,clarity:0,rms}}
  let tau=best;if(best>tMin&&best<tMax){const a=cm[best-1],b=cm[best],c=cm[best+1],den=2*(2*b-a-c);if(den)tau=best+(c-a)/den}
  return{hz:sr/tau,clarity:1-cm[best],rms};
}

/* ---------------------------------------------------------------- names */
const SW=[ // 12 swar positions above Sa
  {k:"S", en:"Sa", gu:"સા", hi:"सा", kind:""},
  {k:"r", en:"Re", gu:"રે", hi:"रे", kind:"komal"},
  {k:"R", en:"Re", gu:"રે", hi:"रे", kind:""},
  {k:"g", en:"Ga", gu:"ગ",  hi:"ग",  kind:"komal"},
  {k:"G", en:"Ga", gu:"ગ",  hi:"ग",  kind:""},
  {k:"m", en:"Ma", gu:"મ",  hi:"म",  kind:""},
  {k:"M", en:"Ma", gu:"મ",  hi:"म",  kind:"tivra"},
  {k:"P", en:"Pa", gu:"પ",  hi:"प",  kind:""},
  {k:"d", en:"Dha",gu:"ધ",  hi:"ध",  kind:"komal"},
  {k:"D", en:"Dha",gu:"ધ",  hi:"ध",  kind:""},
  {k:"n", en:"Ni", gu:"ની", hi:"नि", kind:"komal"},
  {k:"N", en:"Ni", gu:"ની", hi:"नि", kind:""}
];
const KIND_GU={komal:"કોમળ",tivra:"તીવ્ર","":"શુદ્ધ"};
const WEST=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
const WEST_FLAT=["C","D♭","D","E♭","E","F","G♭","G","A♭","A","B♭","B"];
const HARMONIUM=["Safed 1","Kali 1","Safed 2","Kali 2","Safed 3","Safed 4","Kali 3","Safed 5","Kali 4","Safed 6","Kali 5","Safed 7"];
/* c: the voice in cents above C0. sa: Sa as cents above C (0…1199). ref: cents of the madhya (middle) Sa;
   by default the Sa in octave 4. Returns the swar, its kind and saptak, and the Western note. */
function swar(c,sa,ref){
  const rel=c-sa,semi=Math.round(rel/100),cents=Math.round(rel-semi*100),pc=mod(semi,12);
  if(ref==null)ref=sa+4800;const sh=Math.floor((c-ref+50)/1200);
  const s=SW[pc],wm=Math.round(c/100),wpc=mod(wm,12),wo=Math.floor(wm/12),wc=Math.round(c-wm*100);
  return{pc,key:s.k,en:s.en,gu:s.gu,hi:s.hi,kind:s.kind,kindGu:KIND_GU[s.kind],
    saptak:sh<0?"mandra":sh>0?"taar":"madhya",saptakGu:sh<0?"મંદ્ર":sh>0?"તાર":"મધ્ય",octaveShift:sh,
    cents,west:WEST[wpc]+wo,westFlat:WEST_FLAT[wpc]+wo,westCents:wc,hz:cToHz(c)};
}
const swarLabel=(k,lang)=>{const i=SW.findIndex(s=>s.k===k);const s=SW[i];return lang==="gu"?s.gu+(s.kind==="komal"?"(કો)":s.kind==="tivra"?"(તી)":""):s.en+(s.kind==="komal"?" komal":s.kind==="tivra"?" tivra":"")};

/* ---------------------------------------------------------------- raag and thaat */
const P=s=>s.split(" ").map(k=>SW.findIndex(x=>x.k===k));
const THAAT=[["Bilawal","બિલાવલ","S R G m P D N"],["Kalyan","કલ્યાણ","S R G M P D N"],["Khamaj","ખમાજ","S R G m P D n"],["Kafi","કાફી","S R g m P D n"],
  ["Asavari","આસાવરી","S R g m P d n"],["Bhairavi","ભૈરવી","S r g m P d n"],["Bhairav","ભૈરવ","S r G m P d N"],["Poorvi","પૂર્વી","S r G M P d N"],
  ["Marwa","મારવા","S r G M P D N"],["Todi","તોડી","S r g M P d N"]].map(([en,gu,s])=>({en,gu,set:P(s)}));
const RAAG=[ // [name, Gujarati, notes used, thaat]
  ["Yaman","યમન","S R G M P D N","Kalyan"],["Bilawal","બિલાવલ","S R G m P D N","Bilawal"],["Khamaj","ખમાજ","S R G m P D n","Khamaj"],
  ["Desh","દેશ","S R G m P D n N","Khamaj"],["Kafi","કાફી","S R g m P D n","Kafi"],["Bageshri / Bhimpalasi","બાગેશ્રી / ભીમપલાસી","S R g m P D n","Kafi"],
  ["Asavari / Jaunpuri","આસાવરી / જૌનપુરી","S R g m P d n","Asavari"],["Bhairavi","ભૈરવી","S r g m P d n","Bhairavi"],["Bhairav","ભૈરવ","S r G m P d N","Bhairav"],
  ["Ahir Bhairav","આહીર ભૈરવ","S r G m P D n","Bhairav"],["Poorvi","પૂર્વી","S r G M P d N","Poorvi"],["Marwa / Sohni","મારવા / સોહની","S r G M D N","Marwa"],
  ["Todi","તોડી","S r g M P d N","Todi"],["Lalit","લલિત","S r G m M d N","Marwa"],["Bhupali","ભૂપાલી","S R G P D","Kalyan"],["Deshkar","દેશકાર","S R G P D","Bilawal"],
  ["Durga","દુર્ગા","S R m P D","Bilawal"],["Malkauns","માલકૌંસ","S g m d n","Bhairavi"],["Hamsadhwani","હંસધ્વનિ","S R G P N","Bilawal"],
  ["Shivranjani","શિવરંજની","S R g P D","Kafi"],["Dhani","ધાની","S g m P n","Kafi"],["Brindavani Sarang","વૃંદાવની સારંગ","S R m P n N","Kafi"],
  ["Megh","મેઘ","S R m P n","Kafi"],["Hindol","હિંડોલ","S G M D N","Kalyan"],["Charukeshi","ચારુકેશી","S R G m P d n","Asavari"],["Kirwani","કીરવાણી","S R g m P d N","Asavari"],
  ["Pahadi","પહાડી","S R G m P D N","Bilawal"],["Tilak Kamod","તિલક કામોદ","S R G m P D N","Khamaj"],["Malhar (Miyan ki)","મિયાં કી મલ્હાર","S R g m P D n N","Kafi"]
].map(([en,gu,s,th])=>({en,gu,set:P(s),thaat:th}));
function scoreSet(h,set){let inS=0,out=0,miss=0;for(let p=0;p<12;p++){if(set.includes(p))inS+=h[p];else out+=h[p]}for(const p of set)if(h[p]<0.015)miss++;return inS-1.6*out-0.035*miss}
/* h: 12 numbers (time spent on each swar, Sa first). Returns ranked guesses with a 0…100 confidence. */
function guessRaag(h){
  const tot=h.reduce((a,b)=>a+b,0);if(tot<=0)return{raag:[],thaat:[]};const n=h.map(x=>x/tot);
  const rank=list=>{const sc=list.map(r=>({r,s:scoreSet(n,r.set)})).sort((a,b)=>b.s-a.s);const top=sc[0].s;
    return sc.slice(0,3).map(x=>({en:x.r.en,gu:x.r.gu,thaat:x.r.thaat,notes:x.r.set.map(p=>SW[p].k).join(" "),conf:Math.max(0,Math.min(100,Math.round(100*Math.exp(-(top-x.s)*12)*Math.max(0,Math.min(1,(x.s+0.2)/1)))))}))};
  return{raag:rank(RAAG),thaat:rank(THAAT)};
}
/* fine histogram: 120 bins of 10 cents over one octave (from C). Picks the Sa that best explains the notes:
   long-held Sa and Pa, and a known thaat around it. Returns cents above C. */
function guessSa(fine){
  const tot=fine.reduce((a,b)=>a+b,0);if(tot<=0)return null;let best=null;
  for(let b=0;b<120;b++){
    const h=new Array(12).fill(0);for(let i=0;i<120;i++){const rel=mod(i-b,120);const p=mod(Math.round(rel/10),12);h[p]+=fine[i]/tot}
    const th=Math.max(...THAAT.map(t=>scoreSet(h,t.set))),ra=Math.max(...RAAG.map(r=>scoreSet(h,r.set)));
    const s=Math.max(th,ra)+0.55*h[0]+0.25*h[7]+0.1*h[5];if(!best||s>best.s)best={s,b}}
  // the Sa peak is somewhere within ±5 bins of the chosen rotation: find it, then centre on it
  let pk=best.b,pv=-1;for(let k=-5;k<=5;k++){const i=mod(best.b+k,120);if(fine[i]>pv){pv=fine[i];pk=best.b+k}}
  let w=0,m=0;for(let k=-2;k<=2;k++){const i=mod(pk+k,120);w+=fine[i];m+=fine[i]*k}
  return mod(pk*10+(w?m/w*10:0),1200);
}

/* ---------------------------------------------------------------- tempo, laya, taal */
const TAAL=[[6,"Dadra","દાદરા"],[7,"Rupak","રૂપક"],[8,"Keherwa","કહેરવા"],[10,"Jhaptal","ઝપતાલ"],[12,"Ektal","એકતાલ"],[14,"Deepchandi","દીપચંદી"],[16,"Teentaal","ત્રિતાલ"]];
/* env: onset strength sampled at `rate` per second. */
function tempo(env,rate){
  const n=env.length;if(n<rate*6)return null;
  let mean=0;for(const v of env)mean+=v;mean/=n;const e=env.map(v=>v-mean);
  const ac=lag=>{let s=0;for(let i=0;i+lag<n;i++)s+=e[i]*e[i+lag];return s/(n-lag)};
  const lo=Math.round(rate*60/240),hi=Math.round(rate*60/40);let best=0,bl=0;const a0=ac(0)||1;
  for(let l=lo;l<=hi;l++){const bpm=60*rate/l;const w=Math.exp(-Math.pow(Math.log2(bpm/110),2)/1.2); // prefer 60–180 beats a minute
    const v=ac(l)*w;if(v>best){best=v;bl=l}}
  if(!bl)return null;
  let l=bl;if(l>lo&&l<hi){const a=ac(l-1),b=ac(l),c=ac(l+1),den=a-2*b+c;if(den)l=l+0.5*(a-c)/den}
  const bpm=60*rate/l,conf=Math.max(0,Math.min(1,ac(bl)/a0*2.2));
  const laya=bpm<70?{en:"Vilambit (slow)",gu:"વિલંબિત"}:bpm<140?{en:"Madhya (medium)",gu:"મધ્ય"}:{en:"Drut (fast)",gu:"દ્રુત"};
  // taal: which cycle length makes the strongest repeating accent
  const near=L=>{let m=-1e9;const w=Math.max(2,Math.round(L*0.01));for(let k=L-w;k<=L+w;k++)if(k>0&&k<n)m=Math.max(m,ac(k));return m};
  const t=TAAL.map(([b,en,gu])=>{const L=Math.round(l*b);return{beats:b,en,gu,s:L<n/2?near(L)/a0:-1}}).filter(x=>x.s>-1).sort((a,b)=>b.s-a.s);
  // a cycle and its double (8 and 16 matra) look alike: prefer the shorter one unless the longer is clearly stronger
  let pick=t[0];for(const x of t)if(pick&&pick.beats%x.beats===0&&x.beats<pick.beats&&x.s>=pick.s*0.92)pick=x;
  return{bpm:Math.round(bpm),conf,laya,taal:pick||null,taalAlt:t.filter(x=>x!==pick).slice(0,2)};
}

/* ---------------------------------------------------------------- whole-file track (original music) */
const HOP=0.05; // seconds between stored frames (20 a second)
async function trackBuffer(buffer,onProgress){
  // mono, then down to about 11 kHz by averaging blocks of samples (a simple low-pass and decimate)
  const k=Math.max(1,Math.round(buffer.sampleRate/11025)),sr=buffer.sampleRate/k,ch=[];for(let c=0;c<buffer.numberOfChannels;c++)ch.push(buffer.getChannelData(c));
  const n=Math.floor(ch[0].length/k),x=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;for(const d of ch)for(let j=0;j<k;j++)s+=d[i*k+j];x[i]=s/(k*ch.length)}
  const W=1024,hop=Math.round(HOP*sr),frames=Math.floor((x.length-W)/hop),pc=new Int16Array(Math.max(0,frames));
  for(let f=0;f<frames;f++){
    const fr=x.subarray(f*hop,f*hop+W);const p=pitch(fr,sr,80,900);pc[f]=p.hz&&p.clarity>0.75?Math.round(hzToC(p.hz)):0;
    if(f%200===0){onProgress&&onProgress(f/frames*0.9);await new Promise(r=>setTimeout(r,0))}
  }
  // beats: rise in the energy of the sharp, high part of the sound (tabla, dholak, manjira, claps), about 86 times a second
  const eh=128,ne=Math.floor(x.length/eh),env=new Array(ne);let prev=0;
  for(let i=0;i<ne;i++){let e=0;for(let j=Math.max(2,i*eh);j<(i+1)*eh;j++){const d=x[j]-2*x[j-1]+x[j-2];e+=d*d}e=Math.sqrt(e);env[i]=Math.max(0,e-prev);prev=e}
  onProgress&&onProgress(1);
  return{hop:HOP,pitch:pc,env,envRate:sr/eh};
}
const b64=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s="";for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const unb64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Int16Array(u.buffer)};

/* ---------------------------------------------------------------- the view */
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const CSS=`
.sur{border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;margin:12px 0;background:var(--surface,#fff)}
.sur .sh{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}.sur .sh b{font-size:14.5px}
.sur .sh select{font:inherit;font-size:13px;border:1px solid var(--line,#ddd);border-radius:8px;padding:3px 6px;background:var(--paper,#fafafa);color:var(--ink,#111)}
.sur .now{display:grid;grid-template-columns:minmax(120px,auto) 1fr;gap:6px 16px;align-items:center}
.sur .big{font-size:40px;font-weight:700;line-height:1;color:var(--saffron-strong,#9a4507);min-width:110px}
.sur .big small{display:block;font-size:13px;font-weight:600;color:var(--ink-2,#555);margin-top:4px}
.sur .wst{font-size:15px;color:var(--ink-2,#555)}.sur .wst b{font-size:20px;color:var(--ink,#111)}
.sur .needle{position:relative;height:16px;border-radius:999px;background:linear-gradient(90deg,#d84315 0,#f9a825 30%,#2e7d32 45%,#2e7d32 55%,#f9a825 70%,#d84315 100%);opacity:.85;margin-top:6px}
.sur .needle i{position:absolute;top:-4px;width:4px;height:24px;border-radius:2px;background:var(--ink,#111);left:50%;transition:left .08s}
.sur .needle span{position:absolute;top:18px;font-size:11px;color:var(--ink-3,#777)}
.sur canvas{width:100%;height:170px;display:block;margin-top:22px;border-radius:8px;background:var(--sunk,#f1f1f1)}
.sur .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.sur .chips span{border:1px solid var(--line,#ddd);border-radius:10px;padding:4px 9px;font-size:12.5px;background:var(--paper,#fafafa)}.sur .chips span b{display:block;font-size:14px}
.sur .errs{list-style:none;margin:10px 0 0;padding:0;max-height:150px;overflow:auto;font-size:13px}
.sur .errs li{padding:3px 6px;border-bottom:1px solid var(--line,#eee);cursor:pointer}.sur .errs li:hover{background:var(--sunk,#eee)}
.sur .errs .t{font-variant-numeric:tabular-nums;color:var(--ink-3,#777);margin-right:6px}.sur .errs .bad{color:var(--bad,#b3261e)}.sur .errs .warn{color:#b26a00}
.sur .note{font-size:11.5px;color:var(--ink-3,#777);margin:8px 0 0}
@media(max-width:520px){.sur .now{grid-template-columns:1fr}.sur .big{font-size:34px}}`;
function View(el,o){
  o=o||{};if(!document.getElementById("sur-css")){const st=document.createElement("style");st.id="sur-css";st.textContent=CSS;document.head.appendChild(st)}
  const saOpts=WEST.map((w,i)=>`<option value="${i*100}">${w} · ${HARMONIUM[i]}</option>`).join("");
  el.innerHTML=`<div class="sur" role="group" aria-label="Sur meter">
    <div class="sh"><b>🎼 Sur meter · સૂર</b><label>Sa (tonic) <select class="sa"><option value="auto">Find it for me</option>${saOpts}</select></label></div>
    <div class="now"><div class="big" aria-live="off">–<small>sing a note</small></div><div><div class="wst">–</div>
      <div class="needle" title="How far from the exact note: left is flat, right is sharp"><i></i><span style="left:0">−50¢ flat</span><span style="left:46%">0</span><span style="right:0">sharp +50¢</span></div></div></div>
    <canvas aria-label="Pitch graph: your voice${o.withOrig?" and the original":""} over the last seconds"></canvas>
    <div class="chips"></div>
    <ul class="errs" aria-label="Singing errors"></ul>
    <p class="note">Raag, taal and laya are guesses from the notes and beats heard so far and get better after 20–30 seconds. ${o.withOrig?"The original line comes from the strongest melody in the music, so it is most reliable when the voice or harmonium leads.":""} ¢ = cents (100 cents = one semitone). Mistake checks start after a few seconds, once Sa is found, or at once if you set Sa.</p></div>`;
  const q=s=>el.querySelector(s),cv=q("canvas"),g=cv.getContext("2d");
  const api={el,saSel:q(".sa"),
    now(sw,dev){const b=q(".big"),w=q(".wst"),nd=q(".needle i");
      if(!sw){b.innerHTML=`–<small>${o.idle||"sing a note"}</small>`;w.textContent="–";nd.style.left="calc(50% - 2px)";return}
      b.innerHTML=`${esc(sw.gu)}<small>${esc(sw.en)}${sw.kind?" "+sw.kind:""} · ${esc(sw.kindGu)} · ${esc(sw.saptak)} saptak (${esc(sw.saptakGu)})</small>`;
      const c=dev==null?sw.cents:dev;
      w.innerHTML=`<b>${esc(sw.west)}</b> ${sw.westCents>=0?"+":""}${sw.westCents}¢ · ${sw.hz.toFixed(1)} Hz${dev!=null?` · <span>${Math.abs(dev)<=25?"✓ with the original":dev>0?"sharp of the original by "+dev+"¢":"flat of the original by "+(-dev)+"¢"}</span>`:""}`;
      nd.style.left=`calc(${50+Math.max(-50,Math.min(50,c))}% - 2px)`;},
    chips(list){q(".chips").innerHTML=list.map(([k,v,t])=>`<span${t?` title="${esc(t)}"`:""}>${esc(k)}<b>${esc(v)}</b></span>`).join("")},
    errors(list,onPick){const ul=q(".errs");ul.innerHTML=list.slice(-60).reverse().map(e=>`<li data-t="${e.t}"><span class="t">${fmt(e.t)}</span><span class="${e.level}">${esc(e.msg)}</span></li>`).join("");
      ul.onclick=ev=>{const li=ev.target.closest("li");if(li&&onPick)onPick(+li.dataset.t)}},
    /* draw the last `span` seconds ending at time t. v/o: Int16 cents tracks at HOP spacing (0 = silence) */
    draw(v,orig,t,sa,scale,span){span=span||10;const dpr=window.devicePixelRatio||1,W=cv.clientWidth*dpr,H=cv.clientHeight*dpr;if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;
      g.clearRect(0,0,W,H);const f1=Math.floor(t/HOP),f0=Math.max(0,f1-Math.round(span/HOP));
      // scale to the middle 90% of the notes shown, so a stray octave jump does not squash the graph
      const vals=[];for(const tr of [v,orig])if(tr)for(let f=f0;f<=f1&&f<tr.length;f++)if(tr[f])vals.push(tr[f]);vals.sort((a,b)=>a-b);
      let lo=vals.length?vals[Math.floor(vals.length*0.05)]:(sa||0)+4500,hi=vals.length?vals[Math.min(vals.length-1,Math.floor(vals.length*0.95))]:(sa||0)+5700;
      const pad=150;lo-=pad;hi+=pad;if(hi-lo<1300){const m=(hi+lo)/2;lo=m-650;hi=m+650}
      const Y=c=>H-(c-lo)/(hi-lo)*H,X=f=>(f-f0)/((f1-f0)||1)*W;
      g.font=`${11*dpr}px system-ui,sans-serif`;g.textBaseline="middle";
      if(sa!=null){for(let c=Math.floor((lo-sa)/100)*100+sa;c<=hi;c+=100){const pc=mod(Math.round((c-sa)/100),12);if(scale&&!scale.includes(pc)&&pc!==0)continue;
        g.strokeStyle=pc===0?"rgba(185,86,12,.55)":"rgba(120,120,120,.22)";g.lineWidth=pc===0?1.5*dpr:dpr;g.beginPath();g.moveTo(0,Y(c));g.lineTo(W,Y(c));g.stroke();
        if(100/(hi-lo)*H>=11*dpr||pc===0){g.fillStyle="rgba(110,110,110,.9)";g.fillText(SW[pc].gu+(SW[pc].kind==="komal"?"ᵏ":SW[pc].kind==="tivra"?"ᵗ":""),4*dpr,Y(c)-7*dpr)}}}
      const line=(tr,col,w)=>{if(!tr)return;g.strokeStyle=col;g.lineWidth=w*dpr;g.beginPath();let on=false;for(let f=f0;f<=f1&&f<tr.length;f++){const c=tr[f];if(!c){on=false;continue}const y=Y(c),x=X(f);if(on)g.lineTo(x,y);else g.moveTo(x,y);on=true}g.stroke()};
      line(orig,"rgba(90,90,90,.45)",5);line(v,"#b9560c",2.5);
    }
  };
  return api;
}
const fmt=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};

/* ---------------------------------------------------------------- session
   One recording or one playback. Feed it with frame(t, samples, sampleRate) (live) or replay a saved record.
   opts: {orig: {pitch:Int16Array, env:[]}, origOffset: seconds to shift the original (timing fix), sa: cents or null} */
function Session(view,opts){
  opts=opts||{};
  const maxF=Math.ceil((opts.maxSec||1800)/HOP)+20;const v=new Int16Array(maxF);const env=new Float32Array(maxF);
  const fine=new Float64Array(120);let fineFromOrig=false;let saManual=opts.sa!=null?opts.sa:null;
  const orig=opts.orig||null,off=Math.round((opts.origOffset||0)/HOP);
  /* time on each note, plus extra weight for the note a phrase ends on (bhajan lines usually come to rest on Sa) */
  function addFine(tr,f){const c=tr[f];if(c){fine[mod(Math.round(mod(c,1200)/10),120)]+=1;return}
    let k=f-1,n=0;while(k>=0&&tr[k]&&n<40){k--;n++}if(n>=6){const e=tr[f-1];fine[mod(Math.round(mod(e,1200)/10),120)]+=Math.min(30,n)*0.5}}
  if(orig&&saManual==null){for(let f=0;f<orig.pitch.length;f++)addFine(orig.pitch,f);fineFromOrig=true}
  let last=-1,prevE=0,errs=[],run={kind:null,from:0,n:0,info:null},lastChips=0,stats={voiced:0,good:0,lo:1e9,hi:-1e9,wob:[]},saC=null,raag=null,tmp=null;
  view.saSel.onchange=()=>{saManual=view.saSel.value==="auto"?null:+view.saSel.value;saC=null;refreshChips(true)};
  if(saManual!=null)view.saSel.value=String(Math.round(saManual/100)*100);
  let saAt=0,sum=0,cnt=0,tmpCache=null;
  function sa(){if(saManual!=null)return saManual;const t=performance.now();if(saC==null||(!fineFromOrig&&t-saAt>1500)){saAt=t;const g=guessSa(fine);if(g!=null)saC=g}return saC}
  function ref(){const s=sa();if(s==null||!cnt)return null;const m=sum/cnt;return s+1200*Math.floor((m-s+300)/1200)}
  function hist(){const s=sa();if(s==null)return null;const h=new Array(12).fill(0);for(let f=0;f<=last;f++){const c=v[f];if(c)h[mod(Math.round((c-s)/100),12)]+=1}return h}
  function scale(){return raag&&raag.raag[0]&&raag.raag[0].conf>30?P(raag.raag[0].notes):null}
  function origAt(f){const k=f-off;return orig&&k>=0&&k<orig.pitch.length?orig.pitch[k]:0}
  function flag(kind,f,info){ // errors must hold for a while before they are listed
    if(!kind){run={kind:null,n:0};return}
    if(run.kind===kind){run.n++;run.info=info;if(run.n===run.need)errs.push({t:run.from*HOP,level:run.level,msg:run.msgFn(info)});return}
    run={kind,from:f,n:1,info,need:kind==="miss"?20:6,level:kind==="out"||kind==="miss"||kind==="wrong"?"bad":"warn",msgFn:MSG[kind]||(()=>kind)}}
  const MSG={
    sharp:i=>`Sharp by ${i.d}¢ on ${i.n}${i.o?" (original: "+i.o+")":""}`,
    flat:i=>`Flat by ${-i.d}¢ on ${i.n}${i.o?" (original: "+i.o+")":""}`,
    wrong:i=>`Different swar: you sang ${i.n}, the original has ${i.o}`,
    out:i=>`${i.n} is not in raag ${i.r} (varjit swar)`,
    off:i=>`Between swars: ${Math.abs(i.d)}¢ ${i.d>0?"above":"below"} ${i.n}`,
    wobble:i=>`Unsteady note on ${i.n} (wavers ±${i.w}¢)`,
    miss:()=>`Silent while the original is singing (missed line or late entry)`
  };
  function analyse(f){
    const c=v[f],s=sa();
    if(!c){const oc=origAt(f);if(orig&&oc)flag("miss",f,{});else flag(null,f);return null}
    stats.voiced++;stats.lo=Math.min(stats.lo,c);stats.hi=Math.max(stats.hi,c);sum+=c;cnt++;
    if(s==null){flag(null,f);return null}
    const sw=swar(c,s,ref());const oc=origAt(f);let dev=null;
    if(orig&&oc){dev=Math.round(fold(c-oc));const osw=swar(oc,s);
      if(Math.abs(dev)>=70&&osw.key!==sw.key)flag("wrong",f,{n:swarLabel(sw.key),o:swarLabel(osw.key)});
      else if(dev>35)flag("sharp",f,{d:dev,n:swarLabel(sw.key),o:swarLabel(osw.key)});
      else if(dev<-35)flag("flat",f,{d:dev,n:swarLabel(sw.key),o:swarLabel(osw.key)});
      else{flag(null,f);if(Math.abs(dev)<=25)stats.good++}
    }else{
      const warm=saManual==null&&stats.voiced<120,sc=stats.voiced>200?scale():null;
      if(warm){flag(null,f);if(Math.abs(sw.cents)<=25)stats.good++}
      else if(sc&&!sc.includes(sw.pc)&&Math.abs(sw.cents)<35)flag("out",f,{n:swarLabel(sw.key),r:raag.raag[0].en});
      else if(Math.abs(sw.cents)>40)flag("off",f,{d:sw.cents,n:swarLabel(sw.key)});
      else{flag(null,f);if(Math.abs(sw.cents)<=25)stats.good++}
    }
    // steadiness over the last 0.4 s on one swar
    if(f>=8){let n=0,m=0,m2=0;for(let k=f-7;k<=f;k++){const x=v[k];if(!x||Math.abs(x-c)>80){n=0;break}n++;m+=x;m2+=x*x}
      if(n===8){const sd=Math.sqrt(Math.max(0,m2/n-(m/n)*(m/n)));stats.wob.push(sd);if(stats.wob.length>4000)stats.wob.shift();if(sd>28&&run.kind==null)flag("wobble",f,{n:swarLabel(sw.key),w:Math.round(sd)})}}
    return{sw,dev};
  }
  function refreshChips(force){
    const now=performance.now();if(!force&&now-lastChips<1000)return;lastChips=now;
    const s=sa(),h=hist();raag=h?guessRaag(h):null;
    if(orig){if(!tmpCache)tmpCache=tempo(orig.env,orig.envRate||1/HOP);tmp=tmpCache}else tmp=tempo(Array.from(env.subarray(0,last+1)),1/HOP);
    const used=h?h.map((x,i)=>[x,i]).filter(([x])=>x/(h.reduce((a,b)=>a+b,0)||1)>0.03).map(([,i])=>SW[i].gu+(SW[i].kind==="komal"?"ᵏ":SW[i].kind==="tivra"?"ᵗ":"")).join(" "):"";
    const wob=stats.wob.length?stats.wob.reduce((a,b)=>a+b,0)/stats.wob.length:null;
    const r=raag&&raag.raag[0],th=raag&&raag.thaat[0];
    view.chips([
      ["Sa (tonic) · સા",s==null?"listening…":`${WEST[mod(Math.round(s/100),12)]}${Math.abs(Math.round(s-Math.round(s/100)*100))>8?" "+(s-Math.round(s/100)*100>0?"+":"")+Math.round(s-Math.round(s/100)*100)+"¢":""} · ${HARMONIUM[mod(Math.round(s/100),12)]}`,saManual!=null?"Set by you":"Found from the notes sung"+(fineFromOrig?" in the original":"")],
      ["Raag guess · રાગ",r&&stats.voiced>60?`${r.en} ${r.conf}%`:"listening…",raag?raag.raag.map(x=>`${x.en} (${x.gu}) ${x.conf}% · ${x.notes}`).join("\n"):""],
      ["Thaat · થાટ",th&&stats.voiced>60?`${th.en} · ${th.gu}`:"–"],
      ["Swar used · સ્વર",used||"–","Notes held for at least 3% of the singing"],
      ["Laya · લય",tmp?`${tmp.laya.en} · ${tmp.bpm} BPM`:"listening…",tmp?"Beats a minute, from the "+(orig?"music's":"voice's")+" note onsets":""],
      ["Taal guess · તાલ",tmp&&tmp.taal?`${tmp.taal.en} (${tmp.taal.beats} matra)`:"listening…",tmp&&tmp.taalAlt?"Also possible: "+tmp.taalAlt.map(x=>x.en+" ("+x.beats+")").join(", "):""],
      ["Range · વિસ્તાર",stats.hi>stats.lo&&s!=null?`${swarLabel(swar(stats.lo,s).key)} (${swar(stats.lo,s,ref()).saptak}) – ${swarLabel(swar(stats.hi,s).key)} (${swar(stats.hi,s,ref()).saptak}) · ${WEST[mod(Math.round(stats.lo/100),12)]}${Math.floor(Math.round(stats.lo/100)/12)}–${WEST[mod(Math.round(stats.hi/100),12)]}${Math.floor(Math.round(stats.hi/100)/12)}`:"–"],
      [orig?"With the original":"Sur accuracy",stats.voiced?Math.round(stats.good/stats.voiced*100)+"%":"–",orig?"Share of sung time within 25 cents of the original":"Share of sung time within 25 cents of a swar"],
      ["Steadiness · સ્થિરતા",wob==null?"–":wob<12?"Steady":wob<22?"Fair":"Wavering",wob==null?"":"Average wobble on held notes: ±"+Math.round(wob)+"¢"]
    ]);
    view.errors(errs,opts.onPick);
  }
  return{
    /* live: samples from an AnalyserNode at time t seconds */
    frame(t,samples,sr){const f=Math.floor(t/HOP);if(f<=last||f>=maxF)return;
      const p=pitch(samples,sr);let e=0;for(let i=0;i<samples.length;i++)e+=samples[i]*samples[i];e=Math.log(1e-6+e);
      for(let k=last+1;k<=f;k++){v[k]=p.hz&&p.clarity>0.8?Math.round(hzToC(p.hz)):0;env[k]=Math.max(0,e-prevE);
        if(saManual==null&&!fineFromOrig)addFine(v,k);}
      prevE=e;
      const a=analyseRange(last+1,f);last=f;this.len=last+1;view.now(a&&a.sw,a&&a.dev);view.draw(v,orig&&shift(orig.pitch),t,sa(),scale());refreshChips()},
    /* playback of a saved record: jump to time t */
    seek(t){const f=Math.min(Math.floor(t/HOP),this.len-1);if(f<0)return;const c=v[f],s=sa();
      const sw=c&&s!=null?swar(c,s,ref()):null;const oc=origAt(f);view.now(sw,sw&&orig&&oc?Math.round(fold(c-oc)):null);view.draw(v,orig&&shift(orig.pitch),t,s,scale())},
    load(rec){const tr=unb64(rec.voice);v.set(tr.subarray(0,maxF));last=Math.min(tr.length,maxF)-1;this.len=last+1;
      if(!fineFromOrig&&saManual==null)for(let f=0;f<=last;f++)addFine(v,f);
      if(rec.env){const e=rec.env;for(let i=0;i<e.length&&i<maxF;i++)env[i]=e[i]/100}
      if(rec.sa!=null&&saManual==null){saManual=rec.sa;view.saSel.value=String(Math.round(rec.sa/100)*100)}
      for(let f=0;f<=last;f++)analyse(f);flag(null,last);refreshChips(true)},
    /* the record kept with the recording, so playback can show the same analysis */
    record(){const n=last+1;return{v:1,hop:HOP,sa:sa(),saSet:saManual!=null,voice:b64(v.subarray(0,n)),env:Array.from(env.subarray(0,n),x=>Math.round(x*100)),
      summary:{raag:raag&&raag.raag[0]?raag.raag[0].en:null,thaat:raag&&raag.thaat[0]?raag.thaat[0].en:null,bpm:tmp?tmp.bpm:null,taal:tmp&&tmp.taal?tmp.taal.en:null,accuracy:stats.voiced?Math.round(stats.good/stats.voiced*100):null,errors:errs.length}}},
    errors:()=>errs.slice(),
    len:0
  };
  function shift(p){if(!off)return p;if(!shift.c){const a=new Int16Array(p.length+Math.max(0,off));a.set(off>=0?p:p.subarray(-off),Math.max(0,off));shift.c=a}return shift.c}
  function analyseRange(a,b){let r=null;for(let f=a;f<=b;f++)r=analyse(f);return r}
}
window.SUR={pitch,swar,swarLabel,guessSa,guessRaag,tempo,trackBuffer,View,Session,hzToC,cToHz,HOP,RAAG,THAAT,TAAL,b64,unb64};
})();
