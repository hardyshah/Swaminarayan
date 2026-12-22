/* Rangdock3 theme gallery, with the Rangdock4 ideas brought into the site's theme menu (.sp-tm):
   - every colour theme is a card with a mini web page drawn in its colours, its name, a one-line mood and a contrast badge (AAA, AA or Low; * when the accent is below 3:1)
   - group chips and a search box
   - live preview: with a mouse or trackpad, pointing at a card shows it on the whole page; moving away restores the page; clicking keeps it (touch screens skip the preview)
   - click the chosen card again to swap its two accent colours
   - Make my theme: one colour + Light or Dark builds a full theme (background, surface, ink, muted, lines, an accent made readable at 4.5:1,
     a complementary second accent and soft tints); up to 6 are kept on this device under "Mine"
   - Copy as CSS: the current theme as :root{…} for reuse on another page
   It reads the colours of each theme from the page's own theme rules (html:root[data-palette="…"]), so it works with theme.js and with the
   theme menus written into Kaal Patrak and Vicharan, without changing them. Loaded by rd3.js.
   Saved per viewer in localStorage: rd-mine (custom themes), rd-mine-on (the custom theme in use), rd-swap (theme whose accents are swapped). */
(function(){
"use strict";
if(window.SPGallery)return;
const R=document.documentElement;
const MAP=window.SP_THEME_MAP||{bg:"--paper",card:"--surface",ink:"--ink",muted:"--ink-2",line:"--line",acc:"--saffron",accS:"--saffron-soft",acc2:"--peacock",acc2S:"--peacock-soft",c1:"--sunk",warn:"--saffron-strong"};
const KEYS=["bg","card","ink","muted","line","acc","accS","acc2","acc2S","c1","c2","c3","c4","warn","warnS"];
const get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}};
const put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const FINE=matchMedia("(hover:hover) and (pointer:fine)"),DARKQ=matchMedia("(prefers-color-scheme: dark)");
const gu=()=>{try{return (localStorage.getItem("sp-lang")||"both")!=="en"}catch(e){return true}};
const T=(en,g)=>gu()?`${en} · ${g}`:en;

/* ---------------- colour maths: hex <-> OKLCH, WCAG contrast ---------------- */
function hexRgb(h){h=String(h||"").trim();if(/^rgb/.test(h)){const m=h.match(/[\d.]+/g)||[0,0,0];return m.slice(0,3).map(x=>+x/255)}
  h=h.replace("#","");if(h.length===3)h=h.split("").map(c=>c+c).join("");const n=parseInt(h.slice(0,6),16);if(isNaN(n))return null;return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
const toLin=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4),toGam=c=>c<=.0031308?12.92*c:1.055*Math.pow(c,1/2.4)-.055;
function rgbOklch(rgb){const[r,g,b]=rgb.map(toLin);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  const L=.2104542553*l+.793617785*m-.0040720468*s,A=1.9779984951*l-2.428592205*m+.4505937099*s,B=.0259040371*l+.7827717662*m-.808675766*s;
  return[L,Math.hypot(A,B),(Math.atan2(B,A)*180/Math.PI+360)%360]}
function oklchLin(L,C,H){const a=C*Math.cos(H*Math.PI/180),b=C*Math.sin(H*Math.PI/180);
  const l=Math.pow(L+.3963377774*a+.2158037573*b,3),m=Math.pow(L-.1055613458*a-.0638541728*b,3),s=Math.pow(L-.0894841775*a-1.291485548*b,3);
  return[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]}
const inGamut=v=>v.every(x=>x>=-1e-4&&x<=1+1e-4);
function oc(L,C,H){L=Math.min(1,Math.max(0,L));let lo=0,hi=C,v=oklchLin(L,C,H);
  if(!inGamut(v)){for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(inGamut(oklchLin(L,mid,H)))lo=mid;else hi=mid}v=oklchLin(L,lo,H)}
  return"#"+v.map(x=>Math.round(Math.min(1,Math.max(0,toGam(Math.min(1,Math.max(0,x)))))*255).toString(16).padStart(2,"0")).join("").toUpperCase()}
function lum(hex){const c=hexRgb(hex);if(!c)return 0;const[r,g,b]=c.map(toLin);return .2126*r+.7152*g+.0722*b}
function ratio(a,b){const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
// move lightness away from the background until the colour reads at the wanted ratio
function fit(L,C,H,bg,want,dark){let h=oc(L,C,H);for(let i=0;i<100&&ratio(h,bg)<want;i++){L+=dark?.01:-.01;h=oc(L,C,H)}return h}

/* ---------------- Make my theme ---------------- */
function makeTheme(hex,mode){const rgb=hexRgb(hex)||[.76,.25,.05];let[L,C,H]=rgbOklch(rgb);C=Math.max(C,.06);const h2=(H+180)%360,t=Math.min(C,.16);
  const d=mode==="dark",o={};
  if(!d){o.bg=oc(.975,Math.min(t*.12,.012),H);o.card=oc(.997,.004,H);o.ink=oc(.22,Math.min(t*.2,.03),H);
    o.muted=fit(.5,Math.min(t*.25,.035),H,o.bg,4.6,false);o.line=oc(.9,Math.min(t*.2,.02),H);
    o.acc=fit(Math.min(L,.62),C,H,o.bg,4.6,false);o.accS=oc(.94,Math.min(t*.35,.05),H);
    o.acc2=fit(.56,Math.max(t*.8,.08),h2,o.bg,4.6,false);o.acc2S=oc(.94,.04,h2);
    o.c1=oc(.95,.035,H);o.c2=oc(.95,.03,(H+120)%360);o.c3=oc(.96,.04,(H+240)%360);o.c4=oc(.95,.03,h2);
    o.warn=fit(.42,t*.9,H,o.bg,7,false);o.warnS=oc(.93,.05,H)}
  else{o.bg=oc(.17,Math.min(t*.12,.014),H);o.card=oc(.21,Math.min(t*.12,.016),H);o.ink=oc(.94,.015,H);
    o.muted=fit(.74,Math.min(t*.2,.03),H,o.bg,4.6,true);o.line=oc(.32,Math.min(t*.2,.025),H);
    o.acc=fit(Math.max(L,.7),C,H,o.bg,4.6,true);o.accS=oc(.29,Math.min(t*.4,.06),H);
    o.acc2=fit(.76,Math.max(t*.7,.08),h2,o.bg,4.6,true);o.acc2S=oc(.28,.04,h2);
    o.c1=oc(.25,.03,H);o.c2=oc(.25,.025,(H+120)%360);o.c3=oc(.26,.03,(H+240)%360);o.c4=oc(.25,.025,h2);
    o.warn=fit(.82,t*.7,H,o.bg,7,true);o.warnS=oc(.27,.05,H)}
  return o}

/* ---------------- the page's themes, read from its theme rules ---------------- */
let PAL=null;
function readPalettes(){if(PAL)return PAL;PAL={};const re=/^html:root\[data-palette="([^"]+)"\](\[data-mode="dark"\])?$/;
  const take=(r,inMedia)=>{if(inMedia||!r.selectorText)return;const m=r.selectorText.trim().match(re);if(!m)return;
    const p=PAL[m[1]]||(PAL[m[1]]={l:{},d:{}}),face=m[2]?p.d:p.l;
    for(const k of KEYS){if(!MAP[k])continue;const v=r.style.getPropertyValue(MAP[k]).trim();if(v)face[k]=v}
    if(!m[2]&&r.style.getPropertyValue("color-scheme").trim()==="dark")p.dark=true};
  for(const sh of document.styleSheets){let rules;try{rules=sh.cssRules}catch(e){continue}if(!rules)continue;for(const r of rules)take(r,!!r.media)}
  return PAL}
function isDark(){const m=R.getAttribute("data-mode");return m==="dark"||(m==="system"&&DARKQ.matches)}
function face(id){const p=readPalettes()[id];if(!p)return null;return p.dark?p.l:isDark()?Object.assign({},p.l,p.d):p.l}

/* ---------------- custom themes (Mine) and accent swap, applied as inline variables ---------------- */
function mine(){try{const a=JSON.parse(get("rd-mine","[]"));return Array.isArray(a)?a:[]}catch(e){return[]}}
function setVars(o,scheme){for(const k of KEYS)if(MAP[k]&&o[k])R.style.setProperty(MAP[k],o[k]);if(scheme)R.style.setProperty("color-scheme",scheme)}
function clearVars(){for(const k of KEYS)if(MAP[k])R.style.removeProperty(MAP[k]);R.style.removeProperty("color-scheme")}
function overrides(){// re-apply after theme.js repaints (it fires "sp-theme")
  const on=get("rd-mine-on",""),t=on&&mine().find(x=>x.id===on);
  if(on&&!t)put("rd-mine-on",null);
  if(t){setVars(t.v,t.mode==="dark"?"dark":"light");R.setAttribute("data-rd-mine",t.id);return}
  R.removeAttribute("data-rd-mine");
  const sw=get("rd-swap",""),pal=R.getAttribute("data-palette");
  if(sw&&sw!==pal){put("rd-swap",null)}
  else if(sw&&!get("sp-accent","")){const f=face(pal);if(f&&f.acc&&f.acc2){R.style.setProperty(MAP.acc,f.acc2);R.style.setProperty(MAP.acc2,f.acc);
    if(MAP.accS&&f.acc2S)R.style.setProperty(MAP.accS,f.acc2S);if(MAP.acc2S&&f.accS)R.style.setProperty(MAP.acc2S,f.accS)}}}
let busy=false;
addEventListener("sp-theme",()=>{if(busy)return;busy=true;try{overrides();if(menu)paintCards()}finally{busy=false}});

/* ---------------- moods (one line per theme) ---------------- */
const MOOD={rangdock3:"House look: warm paper, kesar and maroon",sandhya:"Evening aarti: lamp red and soft violet",yamuna:"River teal with clay",kamal:"Lotus pink with leaf green",
 mor:"Peacock blue with gold",akshar:"Clean white with kesar",["aarti-gold"]:"Gold lamp light on a night ground",chandrika:"Moonlit navy and gold",
 ivory:"Mandir marble and kesar",kesar:"Bright dawn saffron with teal",tulsi:"Calm tulsi green",neel:"Indigo ink with kesar",chandan:"Sandalwood night",
 lavender:"Soft lavender",mint:"Fresh mint",peach:"Warm peach",sky:"Clear sky blue",rose:"Gentle rose",lemon:"Light lemon",saffron:"The site's first look",
 orchid:"Bold orchid",electric:"Night with electric lime",sage:"Sage and sand",cocoa:"Cocoa and cream",highlighter:"Highlighter yellow",mist:"Grey mist with gold",
 blaze:"Blaze orange",sunflower:"Sunflower yellow"};

/* ---------------- styles ---------------- */
const CSS=`
html .sp-tm.rd-gal{width:min(468px,calc(100vw - 28px))!important}
.rd-gal .g-bar{display:grid;gap:8px;margin:0 0 12px}
.rd-gal .g-chips{display:flex;flex-wrap:wrap;gap:5px}
.rd-gal .g-chips button{min-height:32px!important;border:1px solid var(--rd-line);background:none;color:var(--rd-ink);border-radius:999px;padding:3px 11px;font:inherit;font-size:12.5px;cursor:pointer}
.rd-gal .g-chips button[aria-pressed="true"]{background:var(--rd-acc);border-color:var(--rd-acc);color:var(--rd-card)}
.rd-gal .g-q{width:100%;box-sizing:border-box;border:1px solid var(--rd-line);background:var(--rd-card);color:var(--rd-ink);border-radius:12px;padding:8px 12px;font:inherit;font-size:14px}
.rd-gal .pl.g-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.rd-gal .g-grid>button{display:flex!important;flex-direction:column;align-items:stretch;gap:6px;padding:6px!important;border:1.5px solid var(--rd-line)!important;border-radius:14px!important;background:var(--rd-card)!important;position:relative;text-align:left;transition:transform .2s var(--rd-ease,ease),border-color .2s}
.rd-gal .g-grid>button:hover{transform:translateY(-2px)}
.rd-gal .g-grid>button[aria-checked="true"]{border-color:var(--rd-acc)!important;box-shadow:0 0 0 3px var(--rd-ring)}
.rd-gal .g-mini{display:grid;grid-template-rows:12px auto;border-radius:9px;overflow:hidden;background:var(--b);border:1px solid var(--l);height:74px}
.rd-gal .g-band{background:var(--h)}
.rd-gal .g-body{display:grid;grid-template-columns:1.3fr 1fr;gap:6px;padding:6px 7px}
.rd-gal .g-body>span{display:grid;gap:4px;align-content:start}
.rd-gal .g-hd{height:6px;width:85%;border-radius:3px;background:var(--f)}
.rd-gal .g-tx{height:4px;width:70%;border-radius:2px;background:var(--m)}
.rd-gal .g-bt{display:flex;gap:4px;margin-top:2px}.rd-gal .g-bt i{height:10px;width:28px;border-radius:5px;background:var(--a)}.rd-gal .g-bt i+i{background:none;box-shadow:inset 0 0 0 1.5px var(--a2)}
.rd-gal .g-cd{background:var(--s);border:1px solid var(--l);border-radius:5px;padding:4px;display:grid;gap:3px}
.rd-gal .g-st{display:flex;gap:2px;margin-top:1px}.rd-gal .g-st i{flex:1;height:5px;border-radius:2px}
.rd-gal .g-nm{display:grid;gap:1px;padding:0 3px;line-height:1.25;color:var(--rd-ink)}
.rd-gal .g-nm b{font-size:13px}.rd-gal .g-nm small{font-size:11.5px;color:var(--rd-muted)}
.rd-gal .g-nm .g-md{font-size:11.5px;color:var(--rd-muted);display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
.rd-gal .g-bd{position:absolute;top:10px;right:10px;font-size:10.5px;font-weight:700;letter-spacing:.02em;padding:1px 6px;border-radius:999px;background:rgba(255,255,255,.92);color:#1d1d1d;box-shadow:0 1px 2px rgba(0,0,0,.2)}
.rd-gal .g-bd[data-lv="low"]{background:#7a1d00;color:#fff}
.rd-gal .g-grid .ck{position:absolute;top:10px;left:10px;width:20px;height:20px;border-radius:50%;background:var(--rd-acc);color:var(--rd-card);display:grid;place-items:center;font-size:12px}
.rd-gal .g-grid .g-x{position:absolute;bottom:8px;right:8px;min-height:0!important;width:26px;height:26px;border:0;border-radius:50%;background:none;color:var(--rd-muted);cursor:pointer;font-size:16px;line-height:1}
.rd-gal .g-make{display:grid;gap:8px;margin-top:8px}
.rd-gal .g-make .g-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.rd-gal .g-make input[type=color]{width:48px;height:36px;border:1px solid var(--rd-line);border-radius:10px;background:none;padding:2px;cursor:pointer}
.rd-gal .g-make .g-seg{display:inline-grid;grid-auto-flow:column;gap:3px;background:color-mix(in oklch,var(--rd-ink) 6%,transparent);border-radius:10px;padding:3px}
.rd-gal .g-make .g-seg button{min-height:32px!important;border:0;background:none;border-radius:8px;padding:3px 12px;font:inherit;font-size:13px;color:var(--rd-muted);cursor:pointer}
.rd-gal .g-make .g-seg button[aria-checked="true"]{background:var(--rd-card);color:var(--rd-ink);box-shadow:0 1px 3px rgba(0,0,0,.15)}
.rd-gal .g-act{border:1px solid var(--rd-acc);background:var(--rd-acc);color:var(--rd-card);border-radius:10px;padding:6px 14px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}
.rd-gal .g-act.g-ghost{background:none;color:var(--rd-acc)}
.rd-gal .g-note{font-size:12px;color:var(--rd-muted);margin:0;text-transform:none;letter-spacing:normal;font-weight:400}
.rd-gal .g-make>b{font-size:14px;color:var(--rd-ink);text-transform:none;letter-spacing:normal}
.rd-gal [hidden]{display:none!important}
html.rd-previewing *{transition:none!important}
/* two views of one menu: the dock's Themes button shows the gallery, its Display button shows seeing and reading */
.sp-tm.rd-gal[data-rd-view="themes"]>.grp:not(.g-theme):not(.g-keep){display:none!important}
.sp-tm.rd-gal[data-rd-view="display"]>:is(.g-bar,.g-theme,.g-keep.g-ac){display:none!important}
@media (max-width:420px){.rd-gal .g-mini{height:64px}}
@media (prefers-reduced-motion:reduce){.rd-gal .g-grid>button:hover{transform:none}}
html[data-rd-motion="paused"] .rd-gal .g-grid>button:hover{transform:none}`;
const st=document.createElement("style");st.id="rd3-gallery-css";st.textContent=CSS;document.head.appendChild(st);

/* ---------------- cards ---------------- */
function badge(f){if(!f||!f.ink||!f.bg)return{t:"",lv:""};const r=ratio(f.ink,f.bg),a=f.acc?ratio(f.acc,f.bg):9;
  const lv=r>=7?"AAA":r>=4.5?"AA":"Low";return{t:lv+(a<3?"*":""),lv:lv.toLowerCase(),tip:`Text ${r.toFixed(1)}:1 · accent ${a.toFixed(1)}:1`}}
function mini(f){const dk=lum(f.bg||"#fff")<.2;
  const vars=`--b:${f.bg};--s:${f.card||f.bg};--f:${f.ink};--m:${f.muted||f.ink};--l:${f.line||f.muted};--a:${f.acc};--a2:${f.acc2||f.acc};--h:${dk?(f.card||f.bg):(f.warn||f.acc2||f.ink)}`;
  return`<span class="g-mini" aria-hidden="true" style="${esc(vars)}"><span class="g-band"></span><span class="g-body"><span><span class="g-hd"></span><span class="g-tx"></span><span class="g-tx" style="width:55%"></span><span class="g-bt"><i></i><i></i></span></span>
   <span class="g-cd"><span class="g-tx" style="width:80%"></span><span class="g-tx" style="width:60%"></span><span class="g-st"><i style="background:${esc(f.acc)}"></i><i style="background:${esc(f.acc2||f.acc)}"></i><i style="background:${esc(f.warn||f.c1||f.ink)}"></i></span></span></span></span>`}
function cardInner(f,en,g,mood){const b=badge(f);
  return`${mini(f)}<span class="g-nm"><b>${esc(en)}</b>${g?`<small>${esc(g)}</small>`:""}${mood?`<span class="g-md">${esc(mood)}</span>`:""}</span>${b.t?`<span class="g-bd" data-lv="${b.lv}" title="${esc(b.tip)}">${b.t}</span>`:""}<span class="ck" aria-hidden="true">✓</span>`}
function paintCards(){if(!menu)return;
  menu.querySelectorAll(".g-grid>button[data-p]").forEach(b=>{const f=face(b.dataset.p);if(f&&f.bg)b.innerHTML=cardInner(f,b.dataset.en,b.dataset.gu,MOOD[b.dataset.p]||"")});
  const on=get("rd-mine-on","");
  menu.querySelectorAll(".g-grid>button[data-mine]").forEach(b=>b.setAttribute("aria-checked",b.dataset.mine===on));
  if(on)menu.querySelectorAll(".g-grid>button[data-p]").forEach(b=>b.setAttribute("aria-checked","false"))}

/* ---------------- preview on hover ---------------- */
let snap=null,committed=false,outT=0;
function preview(id,kind){if(!snap)snap={pal:R.getAttribute("data-palette"),css:R.getAttribute("style")||"",mine:R.getAttribute("data-rd-mine")};
  R.classList.add("rd-previewing");R.setAttribute("style",snap.css);clearVars();
  if(MAP.acc)R.style.removeProperty(MAP.acc);
  if(kind==="mine"){const t=mine().find(x=>x.id===id);if(t)setVars(t.v,t.mode==="dark"?"dark":"light")}else R.setAttribute("data-palette",id);
  try{dispatchEvent(new CustomEvent("rangdock:change",{detail:{id,preview:true}}))}catch(e){}}
function restore(){if(!snap)return;const s=snap;snap=null;R.setAttribute("data-palette",s.pal);if(s.css)R.setAttribute("style",s.css);else R.removeAttribute("style");
  requestAnimationFrame(()=>R.classList.remove("rd-previewing"));try{dispatchEvent(new CustomEvent("rangdock:change",{detail:{id:s.pal,preview:false}}))}catch(e){}}
function endPreview(){if(committed){snap=null;committed=false;R.classList.remove("rd-previewing");return}restore()}

/* ---------------- Mine ---------------- */
function mineGroup(){const list=mine(),on=get("rd-mine-on","");
  return`<h3>${esc(T("Mine","મારા"))}</h3><div class="pl g-grid" role="radiogroup" aria-label="Mine">${list.map(t=>`<button type="button" role="radio" data-mine="${esc(t.id)}" data-en="${esc(t.name)}" aria-checked="${t.id===on}">${cardInner(t.v,t.name,"",t.mode==="dark"?"Made by you · dark":"Made by you · light")}<span class="g-x" role="button" tabindex="0" data-del="${esc(t.id)}" aria-label="Remove ${esc(t.name)}">×</span></button>`).join("")}</div>
  <div class="g-make"><b>${esc(T("Make my theme","મારો રંગ બનાવો"))}</b><p class="g-note">${esc("Pick one colour; the rest is built from it and kept readable.")}</p>
   <div class="g-row"><input type="color" value="#c2410c" aria-label="Your colour"><span class="g-seg" role="radiogroup" aria-label="Light or dark"><button type="button" role="radio" data-mk="light" aria-checked="${!isDark()}">${esc(T("Light","દિવસ"))}</button><button type="button" role="radio" data-mk="dark" aria-checked="${isDark()}">${esc(T("Dark","રાત્રિ"))}</button></span>
   <button type="button" class="g-act" data-make>${esc(T("Make","બનાવો"))}</button></div>
   <div class="g-row"><button type="button" class="g-act g-ghost" data-copy>${esc(T("Copy as CSS","CSS નકલ"))}</button></div></div>`}
function makeMine(hex,mode){const list=mine();const n=list.length?Math.max(...list.map(t=>+t.id.split("-")[1]||0))+1:1;
  const t={id:"mine-"+n,name:"My theme "+n,hex,mode,v:makeTheme(hex,mode)};list.unshift(t);while(list.length>6)list.pop();
  put("rd-mine",JSON.stringify(list));return t}
function useMine(id){put("rd-mine-on",id);put("rd-swap",null);clearVars();overrides();paintCards();say("Theme kept")}
function delMine(id){put("rd-mine",JSON.stringify(mine().filter(t=>t.id!==id)));if(get("rd-mine-on","")===id){put("rd-mine-on",null);clearVars();
    try{dispatchEvent(new Event("sp-theme"))}catch(e){}}renderMine()}
function renderMine(){const g=menu&&menu.querySelector(".g-mine");if(!g)return;g.innerHTML=mineGroup();filter()}
function copyCss(){const cs=getComputedStyle(R);const lines=KEYS.filter(k=>MAP[k]).map(k=>`  ${MAP[k]}:${cs.getPropertyValue(MAP[k]).trim()}; /* ${k} */`);
  const txt=`:root{\n${lines.join("\n")}\n}`;const done=()=>say("CSS copied");
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done,()=>fallback(txt,done));else fallback(txt,done)}
function fallback(txt,done){const ta=document.createElement("textarea");ta.value=txt;ta.style.cssText="position:fixed;opacity:0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done()}catch(e){}ta.remove()}
function say(msg){if(window.SPRD3&&window.SPRD3.toast)return window.SPRD3.toast(msg);const el=document.createElement("div");el.className="rd-toast";el.setAttribute("role","status");el.textContent=msg;document.body.appendChild(el);setTimeout(()=>el.remove(),2600)}

/* ---------------- search and group chips ---------------- */
let chip="all";
function filter(){if(!menu)return;const q=(menu.querySelector(".g-q")||{}).value||"";const nq=q.trim().toLowerCase();
  menu.querySelectorAll(".grp.g-theme").forEach(g=>{const inChip=chip==="all"||g.dataset.g===chip;let any=false;
    g.querySelectorAll(".g-grid>button").forEach(b=>{const hay=(b.dataset.en+" "+(b.dataset.gu||"")+" "+(MOOD[b.dataset.p]||"")).toLowerCase();const ok=inChip&&(!nq||hay.includes(nq));b.hidden=!ok;if(ok)any=true});
    const mk=g.querySelector(".g-make");if(mk)mk.hidden=!inChip||!!nq;g.hidden=!any&&!(mk&&!mk.hidden)})}

/* ---------------- turn the theme menu into the gallery ---------------- */
let menu=null;
function enhance(m){if(m.classList.contains("rd-gal"))return;readPalettes();
  const groups=[...m.querySelectorAll(".grp")].filter(g=>g.querySelector(".pl button[data-p]"));if(!groups.length)return;
  m.classList.add("rd-gal");menu=m;
  groups.forEach((g,i)=>{const h=g.querySelector("h3");const label=(h&&h.textContent||"Themes").split(" · ")[0].trim();g.classList.add("g-theme");g.dataset.g="g"+i;g.dataset.label=label;
    const pl=g.querySelector(".pl");pl.classList.add("g-grid");
    pl.querySelectorAll("button[data-p]").forEach(b=>{if(!b.dataset.en){const bb=b.querySelector("b"),sm=b.querySelector("small");b.dataset.en=bb?bb.textContent.trim():b.dataset.p;b.dataset.gu=sm?sm.textContent.trim():""}})});
  const mg=document.createElement("div");mg.className="grp g-theme g-mine";mg.dataset.g="mine";mg.dataset.label="Mine";mg.innerHTML=mineGroup();
  const last=groups[groups.length-1];last.after(mg);
  const bar=document.createElement("div");bar.className="g-bar";
  const chips=[["all",T("All","બધા")],...groups.map(g=>[g.dataset.g,g.dataset.label]),["mine",T("Mine","મારા")]];
  bar.innerHTML=`<div class="g-chips" role="group" aria-label="Theme groups">${chips.map(([k,l])=>`<button type="button" data-chip="${k}" aria-pressed="${k===chip}">${esc(l)}</button>`).join("")}</div>
   <input class="g-q" type="search" placeholder="${esc(T("Find a theme","રંગ શોધો"))}" aria-label="Find a theme">`;
  groups[0].before(bar);
  // light or dark and seeing-and-reading stay above the (long) gallery so they are one glance away
  const md=[...m.children].find(x=>x.classList&&x.classList.contains("grp")&&x.querySelector(".md")),rg=m.querySelector(".rd-grp");
  [rg,md].forEach(x=>{if(x&&x.parentNode===m)m.insertBefore(x,m.firstChild)});
  if(md)md.classList.add("g-keep");const ac=[...m.children].find(x=>x.classList&&x.classList.contains("grp")&&x.querySelector(".ac"));if(ac){ac.classList.add("g-keep","g-ac");mg.after(ac)}
  paintCards();filter();
  // events: capture phase, so they run before the menu's own click handler
  m.addEventListener("click",e=>{const x=e.target.closest("[data-del]");if(x){e.stopPropagation();e.preventDefault();delMine(x.dataset.del);return}
    const c=e.target.closest("[data-chip]");if(c){e.stopPropagation();chip=c.dataset.chip;bar.querySelectorAll("[data-chip]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.chip===chip));filter();return}
    const mk=e.target.closest("[data-mk]");if(mk){e.stopPropagation();mk.parentNode.querySelectorAll("[data-mk]").forEach(b=>b.setAttribute("aria-checked",b===mk));return}
    if(e.target.closest("[data-make]")){e.stopPropagation();const g=m.querySelector(".g-mine");const hex=g.querySelector("input[type=color]").value;const md=(g.querySelector('[data-mk][aria-checked="true"]')||{}).dataset;
      const t=makeMine(hex,md?md.mk:"light");committed=true;snap=null;useMine(t.id);renderMine();return}
    if(e.target.closest("[data-copy]")){e.stopPropagation();copyCss();return}
    const mb=e.target.closest(".g-grid>button[data-mine]");if(mb){e.stopPropagation();committed=true;snap=null;R.classList.remove("rd-previewing");useMine(mb.dataset.mine);return}
    const pb=e.target.closest(".g-grid>button[data-p]");if(pb){const id=pb.dataset.p,wasMine=!!get("rd-mine-on",""),same=!wasMine&&id===(snap?snap.pal:R.getAttribute("data-palette"));
      if(snap){restore()}committed=false;
      if(wasMine){put("rd-mine-on",null);clearVars()}
      if(same&&!get("sp-accent","")){e.stopPropagation();const on=get("rd-swap","")===id;put("rd-swap",on?null:id);clearVars();overrides();say(on?"Accents back":"Accents swapped")}
      else{put("rd-swap",null);if(wasMine&&id===R.getAttribute("data-palette")){e.stopPropagation();overrides();try{dispatchEvent(new Event("sp-theme"))}catch(e2){}}}
      setTimeout(paintCards,0)}},true);
  m.addEventListener("input",e=>{if(e.target.classList.contains("g-q"))filter()});
  m.addEventListener("keydown",e=>{const b=e.target.closest&&e.target.closest(".g-grid>button");if(!b||!/^Arrow/.test(e.key))return;
    const all=[...m.querySelectorAll(".g-grid>button")].filter(x=>!x.hidden&&x.offsetParent);const i=all.indexOf(b);const step=e.key==="ArrowLeft"||e.key==="ArrowUp"?(e.key==="ArrowUp"?-2:-1):(e.key==="ArrowDown"?2:1);
    const n=all[Math.min(all.length-1,Math.max(0,i+step))];if(n){e.preventDefault();e.stopPropagation();n.focus()}},true);
  if(FINE.matches){
    m.addEventListener("pointerover",e=>{if(e.pointerType&&e.pointerType!=="mouse"&&e.pointerType!=="pen")return;const b=e.target.closest(".g-grid>button");if(!b)return;
      clearTimeout(outT);committed=false;if(b.dataset.p)preview(b.dataset.p,"theme");else if(b.dataset.mine)preview(b.dataset.mine,"mine")});
    m.addEventListener("pointerout",e=>{const b=e.target.closest(".g-grid>button");if(!b)return;if(e.relatedTarget&&b.contains(e.relatedTarget))return;
      const to=e.relatedTarget&&e.relatedTarget.closest&&e.relatedTarget.closest(".g-grid>button");if(to)return;clearTimeout(outT);outT=setTimeout(endPreview,90)})}
  new MutationObserver(()=>{if(!document.body.contains(m)){if(snap)restore();menu=null}}).observe(m.parentNode||document.body,{childList:true})}

new MutationObserver(ms=>{for(const x of ms)for(const n of x.addedNodes){if(n.nodeType===1&&n.classList.contains("sp-tm"))requestAnimationFrame(()=>enhance(n))}})
  .observe(document.body||R,{childList:true,subtree:true});
const ex=document.querySelector(".sp-tm");if(ex)enhance(ex);
overrides();

window.SPGallery={version:4,makeTheme,preview(id,kind){preview(id,kind||"theme")},restore,
  schemes(){const p=readPalettes();return Object.keys(p).map(id=>({id,light:p[id].l,dark:p[id].dark?p[id].l:Object.assign({},p[id].l,p[id].d),mood:MOOD[id]||""}))},
  mine,contrast:ratio};
})();
