/* One navigation for the whole site, in five groups, and one floating dock.
   Loaded by site/sp.js on every page.
   - Desktop: the long row of page links in the site header becomes five group menus.
     Pages without that header (Vachanamrut pages, Kaal Patrak, Vicharan, Murti 3D) get a slim bar at the top.
   - Phone (<= 760 px): a bottom tab bar with the five groups; a tap opens a sheet of that group's pages.
   - The Contribute button and Fact of the day move into the Rangdock3 dock, so only one thing floats.
   Opt out on a page with window.SP_NO_NAV=true. */
(function(){
"use strict";
if(window.SPNav||window.SP_NO_NAV)return;
const me=document.currentScript&&document.currentScript.src;if(!me)return;
const ROOT=new URL("../",me).href; // site root
const G=[
 {k:"today",gu:"આજ",en:"Today",ic:"sun",pages:[["","આજનો સત્સંગ","Today"],["me.html","મારો સત્સંગ","My Satsang"],["news.html","સમાચાર","News"],["start.html","શરૂઆત","Start here"],["voices.html","અવાજ","Voices"]]},
 {k:"read",gu:"વાંચો",en:"Read",ic:"book",pages:[["vachanamrut-concordance/","વચનામૃત","Vachanamrut"],["vachanamrut-concordance/library.html","ગ્રંથાલય","Library"],["vachanamrut-concordance/ebooks.html","ઈ-પુસ્તકો","E-books"],["mindmap.html","સંપ્રદાય","Sampraday mindmap"],["shikshapatri-manuscript.html","હસ્તલિખિત શિક્ષાપત્રી","Handwritten Shikshapatri"]]},
 {k:"life",gu:"શ્રીજી",en:"Shriji's life",ic:"path",pages:[["kaal-patrak/","કાળ પત્રક","Kaal Patrak"],["vicharan/","વિચરણ","Vicharan map"],["life-book/","જીવન ગ્રંથ","Life book"],["charanarvind.html","ચરણારવિંદ","Charanarvind"],["vachanamrut-concordance/timeline.html","રોજનીશી","Logbook"]]},
 {k:"darshan",gu:"દર્શન",en:"Darshan",ic:"diya",pages:[["vachanamrut-concordance/live.html","લાઇવ દર્શન","Live darshan"],["audio.html","ભજન કીર્તન","Bhajan and Kirtan"],["studio.html","સંગીત સ્ટુડિયો","Music studio"],["murti-3d/","મૂર્તિ 3D","Murti 3D"],["shangaar.html","શણગાર","Shangaar"]]},
 {k:"learn",gu:"શીખો",en:"Learn",ic:"spark",pages:[["learn.html","શીખો","Learn"],["play/","રમત","Play"],["vedas.html","વેદ","Vedas"],["panchang.html","પંચાંગ","Panchang"],["vedic-time.html","વૈદિક સમય","Vedic time"],["solar-system.html","સૂર્યમંડળ","Solar system"],["universe-motion.html","બ્રહ્માંડની ગતિ","Universe motion"]]}
];
const IC={
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
 path:'<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
 diya:'<path d="M3 14c0 3 4 5 9 5s9-2 9-5H3z"/><path d="M12 11c-1.6-1.4-1.6-3.6 0-6 1.6 2.4 1.6 4.6 0 6z"/>',
 spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
 pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
 more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
 fact:'<circle cx="12" cy="10" r="5"/><path d="M9.5 18h5M10.5 21h3"/>'
};
const svg=k=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const abs=p=>new URL(p,ROOT).href;
// which page are we on? compare paths without index.html and hash
const norm=u=>{const x=new URL(u,location.href);return x.pathname.replace(/index\.html$/,"")};
const here=norm(location.href);
let cur=null,curG=null;for(const g of G)for(const p of g.pages){if(norm(abs(p[0]))===here){cur=p;curG=g}}
const css=`
.spg{display:flex;gap:2px;flex-wrap:wrap;align-items:center}
.spg-g{position:relative}
.spg-b{display:inline-flex;align-items:center;gap:6px;border:0;background:none;color:var(--ink-2,var(--sp-ink,#444));padding:7px 12px;border-radius:999px;font:500 14px/1.2 var(--f-ui,system-ui,sans-serif);cursor:pointer;white-space:nowrap}
.spg-b small{font-size:12px;opacity:.75}
.spg-b:hover,.spg-b[aria-expanded="true"]{background:var(--sunk,rgba(0,0,0,.06));color:var(--ink,#111)}
.spg-b.on{background:var(--ink,#222);color:var(--paper,#fff)}
.spg-b svg{width:16px;height:16px}
.spg-m{position:absolute;top:calc(100% + 6px);left:0;z-index:120;min-width:230px;background:var(--surface,var(--sp-card,#fff));color:var(--ink,#111);border:1px solid var(--line,rgba(0,0,0,.12));border-radius:14px;box-shadow:0 14px 40px rgba(20,20,30,.18);padding:6px;display:grid}
.spg-m[hidden]{display:none}
.spg-m a{display:flex;justify-content:space-between;gap:14px;padding:9px 12px;border-radius:10px;color:inherit;text-decoration:none;font:500 15px/1.25 var(--f-ui,system-ui,sans-serif)}
.spg-m a small{color:var(--ink-3,#888);font-size:13px}
.spg-m a:hover,.spg-m a[aria-current="page"]{background:var(--sunk,rgba(0,0,0,.06));text-decoration:none}
.spg-m a[aria-current="page"]{color:var(--saffron,#b9560c)}
.spg-strip{position:relative;z-index:60;background:color-mix(in srgb,var(--surface,#fff) 94%,transparent);border-bottom:1px solid var(--line,rgba(0,0,0,.1));font-family:var(--f-ui,system-ui,sans-serif)}
.spg-strip .in{max-width:1180px;margin:0 auto;padding:3px max(12px,env(safe-area-inset-left,0px));display:flex;align-items:center;gap:10px}
.spg-strip .home{font:600 15px/1 var(--f-ui,system-ui,sans-serif);color:var(--saffron,#b9560c);text-decoration:none;white-space:nowrap;padding:6px 4px}
.spg-tabs{display:none}
.spg-sheet{position:fixed;left:8px;right:8px;bottom:calc(70px + env(safe-area-inset-bottom,0px));z-index:130;background:var(--surface,var(--sp-card,#fff));color:var(--ink,#111);border:1px solid var(--line,rgba(0,0,0,.12));border-radius:18px;box-shadow:0 -8px 40px rgba(20,20,30,.22);padding:10px;display:grid;gap:2px;font-family:var(--f-ui,system-ui,sans-serif)}
.spg-sheet[hidden]{display:none}
.spg-sheet h3{margin:4px 8px 6px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3,#888)}
.spg-sheet a{display:flex;justify-content:space-between;align-items:center;min-height:48px;padding:0 12px;border-radius:12px;color:inherit;text-decoration:none;font-size:17px}
.spg-sheet a small{color:var(--ink-3,#888);font-size:14px}
.spg-sheet a[aria-current="page"]{background:var(--sunk,rgba(0,0,0,.06));color:var(--saffron,#b9560c)}
@media (max-width:760px){
  .top .nav.spg-replaced,.spg-strip{display:none!important}
  .spg-tabs{display:grid;grid-template-columns:repeat(6,1fr);position:fixed;left:0;right:0;bottom:0;z-index:125;background:color-mix(in srgb,var(--surface,var(--sp-card,#fff)) 96%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-top:1px solid var(--line,rgba(0,0,0,.12));padding:4px 4px max(4px,env(safe-area-inset-bottom,0px))}
  .spg-tabs button{border:0;background:none;color:var(--ink-2,#555);display:flex;flex-direction:column;align-items:center;gap:2px;min-height:54px;justify-content:center;font:600 12px/1.1 var(--f-ui,system-ui,sans-serif);border-radius:12px;cursor:pointer}
  .spg-tabs button small{font-weight:500;font-size:10.5px;opacity:.8}
  .spg-tabs button.on{color:var(--saffron,#b9560c)}
  .spg-tabs button[aria-expanded="true"],.spg-tabs button[aria-pressed="true"]{background:var(--sunk,rgba(0,0,0,.06))}
  body{padding-bottom:calc(66px + env(safe-area-inset-bottom,0px))!important}
  .rd-dock{bottom:calc(72px + env(safe-area-inset-bottom,0px))!important;right:50%!important;transform:translateX(50%);max-width:calc(100vw - 16px);overflow-x:auto}
  html:not(.spg-more) .rd-dock{display:none!important}
  .rd-toast,.rd-say{bottom:calc(140px + env(safe-area-inset-bottom,0px))!important}
}
/* one dock: these move into it */
html.spg-dock .spd-peek,html.spg-dock .spd-pan{left:auto!important;right:max(14px,env(safe-area-inset-right,0px))!important;translate:none!important;bottom:calc(78px + env(safe-area-inset-bottom,0px))!important}
@media (max-width:760px){html.spg-dock .spd-pan{right:8px!important;bottom:calc(136px + env(safe-area-inset-bottom,0px))!important}}
html.spg-dock .spc-fab,html.spg-dock .spd-btn{position:fixed!important;left:-9999px!important;bottom:auto!important;top:auto!important;opacity:0!important;pointer-events:none!important}
`;
const st=document.createElement("style");st.id="spg-css";st.textContent=css;document.head.appendChild(st);

function menuHtml(g){return g.pages.map(p=>`<a href="${esc(abs(p[0]))}"${cur===p?' aria-current="page"':""}><span>${esc(p[2])}</span><small lang="gu">${esc(p[1])}</small></a>`).join("")}
function groupsHtml(){return G.map(g=>`<div class="spg-g"><button type="button" class="spg-b${curG===g?" on":""}" aria-expanded="false" aria-haspopup="true" data-g="${g.k}">${svg(g.ic)}<span>${esc(g.en)}</span><small lang="gu">${esc(g.gu)}</small></button><div class="spg-m" role="menu" hidden>${menuHtml(g)}</div></div>`).join("")}
function wire(box){
  box.addEventListener("click",e=>{const b=e.target.closest(".spg-b");if(!b)return;const m=b.nextElementSibling,open=b.getAttribute("aria-expanded")==="true";closeAll();if(!open){b.setAttribute("aria-expanded","true");m.hidden=false;const a=m.querySelector("a");if(e.detail===0&&a)a.focus()}});
}
function closeAll(){document.querySelectorAll(".spg-b[aria-expanded=true]").forEach(b=>{b.setAttribute("aria-expanded","false");b.nextElementSibling.hidden=true});
  const sh=document.querySelector(".spg-sheet");if(sh&&!sh.hidden){sh.hidden=true;document.querySelectorAll(".spg-tabs button").forEach(x=>x.setAttribute("aria-expanded","false"))}}
document.addEventListener("click",e=>{if(!e.target.closest(".spg-g,.spg-tabs,.spg-sheet"))closeAll()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeAll()});

function start(){
  // 1. desktop: the site header row, or a slim strip where there is none
  const siteNav=[...document.querySelectorAll("header .nav, .top .nav, nav.nav")].find(n=>n.querySelector('a[href$="kaal-patrak/"],a[href$="vedic-time.html"]'));
  if(siteNav){siteNav.setAttribute("data-no-books","");siteNav.classList.add("spg","spg-replaced");siteNav.setAttribute("aria-label","Site");siteNav.innerHTML=groupsHtml();wire(siteNav)}
  else{const s=document.createElement("nav");s.className="spg-strip";s.setAttribute("aria-label","Site");
    s.setAttribute("data-no-books","");s.innerHTML=`<div class="in"><a class="home" href="${esc(ROOT)}" lang="gu">શ્રી સ્વામિનારાયણ</a><div class="spg">${groupsHtml()}</div></div>`;
    document.body.insertBefore(s,document.body.firstChild);wire(s)}
  // 2. phone: bottom tabs + sheet
  const tabs=document.createElement("nav");tabs.className="spg-tabs";tabs.setAttribute("aria-label","Site sections");
  tabs.innerHTML=G.map(g=>`<button type="button" data-g="${g.k}" class="${curG===g?"on":""}" aria-expanded="false">${svg(g.ic)}<span lang="gu">${esc(g.gu)}</span><small>${esc(g.k==="life"?"Life":g.en)}</small></button>`).join("")+`<button type="button" data-g="more" aria-pressed="false" aria-label="Tools: search, listen, language, display">${svg("more")}<span lang="gu">વધુ</span><small>Tools</small></button>`;
  const sheet=document.createElement("div");sheet.className="spg-sheet";sheet.hidden=true;sheet.setAttribute("role","dialog");sheet.setAttribute("aria-label","Pages");sheet.setAttribute("data-no-books","");tabs.setAttribute("data-no-books","");
  document.body.appendChild(sheet);document.body.appendChild(tabs);
  tabs.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
    if(b.dataset.g==="more"){closeAll();const on=document.documentElement.classList.toggle("spg-more");b.setAttribute("aria-pressed",on);return}
    const g=G.find(x=>x.k===b.dataset.g);const open=b.getAttribute("aria-expanded")==="true";
    closeAll();if(open)return;
    if(g.k==="today"&&curG!==g){location.href=abs("");return} // Today goes straight home
    sheet.innerHTML=`<h3>${esc(g.en)} · <span lang="gu">${esc(g.gu)}</span></h3>`+g.pages.map(p=>`<a href="${esc(abs(p[0]))}"${cur===p?' aria-current="page"':""}><span>${esc(p[2])}</span><small lang="gu">${esc(p[1])}</small></a>`).join("");
    sheet.hidden=false;b.setAttribute("aria-expanded","true")});
  // 3. one dock
  foldDock(0);
}
function foldDock(n){const dock=document.querySelector(".rd-dock");if(!dock){if(n<40)setTimeout(()=>foldDock(n+1),150);return}
  if(dock.querySelector('[data-act="contrib"]'))return;
  const add=(act,ic,label,sel)=>{const b=document.createElement("button");b.type="button";b.dataset.act=act;b.innerHTML=svg(ic);b.setAttribute("aria-label",label);b.dataset.tip=label;
    b.onclick=e=>{e.stopPropagation();const t=document.querySelector(sel);if(t)t.click()};b.hidden=!document.querySelector(sel);return b};
  const sep=document.createElement("span");sep.className="rd-sep";sep.setAttribute("aria-hidden","true");
  const fact=add("fact","fact","Fact of the day · આજની વાત",".spd-btn"),con=add("contrib","pen","Contribute · યોગદાન",".spc-fab");
  dock.insertBefore(con,dock.firstChild);dock.insertBefore(fact,dock.firstChild);dock.insertBefore(sep,con.nextSibling);
  document.documentElement.classList.add("spg-dock");
  // the two buttons appear a little later than the dock: show their dock buttons when they arrive
  let k=0;const iv=setInterval(()=>{fact.hidden=!document.querySelector(".spd-btn");con.hidden=!document.querySelector(".spc-fab");if(++k>40)clearInterval(iv)},250);
}
window.SPNav={groups:G};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
