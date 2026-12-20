#!/usr/bin/env python3
"""Add the Van Vicharan 3D globe (vicharan/globe.js) to the published Vicharan page.

Usage: python3 tools/vicharan_globe/add_globe.py vicharan/index.html [OUT]
Patches the live page in place (or writes OUT). Safe to run twice: it does nothing if the globe is already there.
Adds: a "Van vicharan" bar with a 2D map / 3D globe switch (shown when the વન વિચરણ era is picked),
a 3D badge on that era chip, the globe host inside the map box, a bridge script that hands the page's data
to globe.js, and the globe's sources on the Sources tab.
"""
import sys

MARK = 'id="g3"'

CSS = r"""<style id="g3-css">
.vvbar{display:flex;justify-content:space-between;align-items:center;gap:12px 18px;flex-wrap:wrap;margin:12px 0 10px;padding:10px 14px;border:1px solid var(--line);border-left:5px solid var(--e2);border-radius:14px;background:var(--card)}
.vvbar[hidden]{display:none}
.vvbar .vvt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 300px}
.vvbar .vvt b{font:600 18px/1.25 var(--f-disp,inherit);color:var(--e2)}
.vvbar .vvt span{font-size:13px;color:var(--muted)}
.vvsw{display:inline-flex;gap:3px;border:1px solid var(--line);border-radius:999px;padding:3px;background:var(--bg)}
.vvsw button{border:0;background:transparent;color:var(--ink);border-radius:999px;padding:7px 16px;cursor:pointer;font:600 14px/1.1 var(--f-body,inherit);display:inline-flex;align-items:center;gap:7px}
.vvsw button small{font-weight:400;font-size:11.5px;opacity:.75}
.vvsw button svg{width:18px;height:18px;flex:none}
.vvsw button[aria-checked="true"]{background:var(--e2);color:#fff;box-shadow:0 2px 8px rgb(0 0 0 / .18)}
.vvsw button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.era .b3d{font:700 9.5px/1 var(--f-body,inherit);background:var(--e2);color:#fff;border-radius:5px;padding:2px 4px;letter-spacing:.04em;align-self:center}
.mapbox.is3d>#map{visibility:hidden}
.mapbox.is3d>.views,.mapbox.is3d>.mapctl,.mapbox.is3d>.scale,.mapbox.is3d>.legend,.mapbox.is3d>.tip{display:none}
.mapbox.is3d{background:#05070f}
.mapbox.is3d .caption{z-index:4;bottom:40px;right:10px}
.g3{position:absolute;inset:0;z-index:1;background:radial-gradient(circle at 50% 45%,#0d1630,#05070f 70%);outline:none}
.g3[hidden]{display:none}
.g3-cv{width:100%;height:100%;display:block;touch-action:none}
.g3-ov{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.g3-lb{position:absolute;left:0;top:0;white-space:nowrap;color:#fff;text-shadow:0 1px 2px #000,0 0 7px rgb(0 0 0 / .9);opacity:0;transition:opacity .25s;font:600 13px/1.1 var(--f-body,inherit)}
.g3-lb small{display:block;font-weight:400;font-size:10.5px;opacity:.82}
.g3-lb.on{opacity:1}
.g3-lb.ms b{color:#ffd76a}
.g3-rg{position:absolute;left:0;top:0;white-space:nowrap;color:rgb(255 255 255 / .62);font:italic 500 11.5px/1 var(--f-body,inherit);letter-spacing:.08em;text-shadow:0 1px 3px #000;opacity:0;transition:opacity .3s}
.g3-rg.on{opacity:1}
.g3-tip{position:absolute;left:0;top:0;z-index:3;pointer-events:none;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:8px 11px;max-width:250px;box-shadow:0 10px 28px rgb(0 0 0 / .35);opacity:0;transition:opacity .15s;font-size:13px}
.g3-tip.on{opacity:1}
.g3-tip b{font-size:15px}.g3-tip small{display:block;color:var(--muted)}.g3-tip .d{display:block;margin-top:4px}.g3-tip em{display:block;margin-top:3px;font-style:normal;color:var(--e2);font-size:12px}
.g3-bar{position:absolute;left:10px;top:10px;right:60px;display:flex;gap:6px;flex-wrap:wrap;z-index:2;pointer-events:none}
.g3b{pointer-events:auto;border:1px solid rgb(255 255 255 / .22);background:rgb(12 18 36 / .72);color:#fff;backdrop-filter:blur(6px);border-radius:999px;padding:7px 13px;cursor:pointer;font:600 13.5px/1 var(--f-body,inherit);display:inline-flex;gap:6px;align-items:center}
.g3b svg{width:15px;height:15px}
.g3b.pri{background:var(--e2);border-color:transparent}
.g3b[aria-pressed="true"]{background:#fff;color:#0c1224}
.g3b:focus-visible,.g3-zoom button:focus-visible{outline:2px solid #ffd76a;outline-offset:2px}
.g3-zoom{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:6px;z-index:2}
.g3-zoom button{width:38px;height:38px;border-radius:10px;border:1px solid rgb(255 255 255 / .22);background:rgb(12 18 36 / .72);color:#fff;font:600 20px/1 system-ui,sans-serif;cursor:pointer}
.g3-info{position:absolute;left:10px;bottom:10px;right:10px;z-index:2;font-size:11.5px;color:#dfe6f5;pointer-events:none;text-shadow:0 1px 2px #000}
.g3-info b{color:#fff}
.g3-msg{position:absolute;inset:0;display:grid;place-items:center;color:#dfe6f5;font-size:15px;text-align:center;padding:20px}
@media (max-width:620px){.g3b:not(.pri) span{display:none}.g3-info .cr{display:none}.g3-info{bottom:auto;top:96px;right:auto;font-size:11px}.vvsw button{padding:7px 12px}.g3-lb small{display:none}}
</style>
"""

BAR = """<div class="vvbar" id="vvbar" hidden>
  <div class="vvt"><b lang="gu">વન વિચરણ · નીલકંઠ વર્ણી</b><span>Nilkanth Varni’s forest journey, Ayodhya to Loj, 1792–1799. See it on the flat map or on a 3D globe.</span></div>
  <div class="vvsw" role="radiogroup" aria-label="Map view">
    <button type="button" role="radio" data-m="2d" aria-checked="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>2D નકશો<small>Map</small></button>
    <button type="button" role="radio" data-m="3d" aria-checked="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3.5 9h17M3.5 15h17"/></svg>3D ગ્લોબ<small>Globe</small></button>
  </div>
</div>
"""

BRIDGE = r"""<script>
/* Van Vicharan 3D globe: hands this page's data to vicharan/globe.js (loaded only when "3D globe" is picked). */
(function(){"use strict";
const VA=dn(1792,6,29),VB=dn(1799,8,21);
const isVan=()=>st.a===1792&&st.b===1799;
const bar=$('#vvbar'),host=$('#g3'),mb=$('#mapbox');
let mode='2d',G=null,loading=null;
const msAt=(i,a,b)=>MS.findIndex(m=>m[0]===i&&m[1]>=a&&m[1]<=b);
function route(){
  const L=[];const add=(i,day,end,days,extra)=>{const p=P[i];if(!p||p.la==null)return;const last=L[L.length-1];if(last&&last.i===i){last.days+=days;last.end=end;return;}L.push(Object.assign({i,la:p.la,lo:p.lo,day,end,days},extra||{}));};
  add(1,VA,VA,1,{ms:msAt(1,VA,VA)});
  D.stays.filter(s=>s[1]>=VA&&s[1]<VB).forEach(s=>add(s[0],s[1],s[2],s[3],{s}));
  // Bhaktachintamani stops the register does not date, put before the place that follows them on the road
  [[248,24],[250,28],[251,30]].forEach(([b,before])=>{if(L.some(x=>x.i===b))return;const bc=(D.bc||[]).find(x=>x[0]===b);const k=L.findIndex(x=>x.i===before);const p=P[b];if(!bc||k<0||!p||p.la==null)return;L.splice(k,0,{i:b,la:p.la,lo:p.lo,day:bc[1],end:bc[1],days:1,bc});});
  add(68,VB,VB,1,{ms:msAt(68,VB,VB)});
  return L;}
function rings(d){const out=[];let cur=null;d.replace(/([MLZ])([^MLZ]*)/g,(_,c,a)=>{if(c==='Z'){if(cur&&cur.length)cur.push(cur[0]);return '';}const n=a.split(/[ ,]+/).filter(Boolean).map(Number);if(c==='M'){cur=[];out.push(cur);}for(let k=0;k+1<n.length;k+=2)cur.push([n[k]/(PR.k*PR.cs)+PR.lon0,PR.lat0-n[k+1]/PR.k]);return '';});return out;}
function api(){
  const R0=route();const byI=new Map();
  R0.forEach(s=>{const o=byI.get(s.i)||{i:s.i,la:s.la,lo:s.lo,gu:P[s.i].gu,en:P[s.i].en,days:0,ms:false,bc:!!s.bc};o.days+=s.days||1;if(s.ms!=null&&s.ms>=0)o.ms=true;byI.set(s.i,o);});
  const places=[...byI.values()];places.forEach(p=>p.rank=p.days+(p.ms?1000:0));
  const css=getComputedStyle(document.documentElement);const cv=n=>(css.getPropertyValue(n)||'').trim();
  const brd={india:BM.india?rings(BM.india):[],states:[],countries:[]};
  BM.states.forEach(([n,d])=>brd.states.push(...rings(d)));
  BM.countries.forEach(([n,d])=>{if(n!=='India'&&n!=='Siachen Glacier')brd.countries.push(...rings(d));});
  return {route:R0,places,borders:brd,
    colors:{route:cv('--e2')||'#2F8F5B',pin:cv('--e2')||'#2F8F5B',gold:cv('--gold')||'#E0A800',trail:'#FFC93C'},
    regions:[{gu:'હિમાલય',en:'HIMALAYA',la:33.2,lo:76.4},{gu:'નેપાળ',en:'NEPAL',la:28.9,lo:82.4},{gu:'તિબેટ',en:'TIBET',la:33.6,lo:86.5},{gu:'બંગાળનો ઉપસાગર',en:'BAY OF BENGAL',la:15.5,lo:88.5},{gu:'અરબી સમુદ્ર',en:'ARABIAN SEA',la:16.5,lo:66.5},{gu:'હિંદ મહાસાગર',en:'INDIAN OCEAN',la:4,lo:79}],
    speed:()=>+$('#speed').value,
    travImg:()=>picURL(TV),
    tipHTML(p){const r=R.find(r=>r[0]===p.i&&r[1]>=VA&&r[1]<=VB);const bc=!r&&(D.bc||[]).find(x=>x[0]===p.i);
      return `<b lang="gu">${esc(p.gu)}</b><small>${esc(p.en)} · ${esc(P[p.i].r||'')}</small><span class="d">${r?`${tithiGu(r)}, ${vsGu(r)} · ${engShort(r[1])}`:bc?`ભક્તચિંતામણિ · about ${bc[2]}`:''}</span><em>${p.days} day${p.days===1?'':'s'} in the van vicharan · tap for details</em>`;},
    onPick(i){selectPlace(i,false);if(G)G.focus(i);},
    onPlay(on){$('#playBtn span').textContent=on?'Stop':'Play the journey';$('#playBtn').classList.toggle('pri',!on);if(on){closeSheet();}},
    onStop(s){const c=$('#caption');if(!s){c.hidden=true;$('#mstoast').classList.remove('on');return 0;}
      if(s.s)caption(s.s);else if(s.bc){c.hidden=false;c.innerHTML=`<span class="g">ભક્તચિંતામણિ · આશરે ${gnum(s.bc[2])}</span><span class="e">about ${s.bc[2]}</span><span class="p" lang="gu">${esc(P[s.i].gu)} · ${esc(P[s.i].en)}</span>`;}
      else{const r=R.find(r=>r[0]===s.i&&r[1]===s.day);c.hidden=false;c.innerHTML=`<span class="g">${r?tithiGu(r)+', '+vsGu(r):''}</span><span class="e">${engShort(s.day)}</span><span class="p" lang="gu">${esc(P[s.i].gu)} · ${esc(P[s.i].en)}</span>`;}
      if(s.ms!=null&&s.ms>=0){toast(s.ms);return 2200;}return 0;}};}
function webgl(){try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'));}catch(e){return false;}}
function setMode(m,push){
  if(m===mode)return;mode=m;
  bar.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-checked',b.dataset.m===m?'true':'false'));
  if(m==='3d'){
    if(timer)stopPlay();closeSheet();hideTip();mb.classList.add('is3d');host.hidden=false;
    if(G)G.show(true);
    else if(!loading){
      if(!webgl()){host.innerHTML='<div class="g3-msg">This browser cannot draw 3D graphics (WebGL is off), so the globe cannot be shown. The 2D map still works.</div>';}
      else{host.innerHTML='<div class="g3-msg">ગ્લોબ લોડ થાય છે… · Loading the globe…</div>';
        loading=import('./globe.js').then(mod=>{host.innerHTML='';return mod.mount(host,api());}).then(g=>{G=g;if(mode!=='3d')G.show(false);}).catch(e=>{console.warn(e);host.innerHTML='<div class="g3-msg">The globe could not be loaded. Please try again, or use the 2D map.</div>';loading=null;});}}
  }else{
    if(G)G.show(false);host.hidden=true;mb.classList.remove('is3d');$('#caption').hidden=true;$('#mstoast').classList.remove('on');
    $('#playBtn span').textContent='Play the journey';$('#playBtn').classList.add('pri');apply();}
  if(push!==false){try{history.replaceState(null,'',location.pathname+location.search+(m==='3d'?'#van-3d':''));}catch(e){}}
}
window.G3on=()=>mode==='3d';
window.G3toggle=()=>{if(G)G.toggle();};
window.G3sync=()=>{bar.hidden=!isVan();if(!isVan()&&mode==='3d')setMode('2d');};
bar.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b)setMode(b.dataset.m);});
bar.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){const m=mode==='2d'?'3d':'2d';setMode(m);bar.querySelector(`[data-m="${m}"]`).focus();e.preventDefault();}});
document.addEventListener('click',e=>{if(e.target.closest('.tvb')&&G)setTimeout(()=>G.setTrav(picURL(TV)),0);});
const _about=renderAbout;renderAbout=function(){_about();const a=$('#pbody .about');if(a)a.insertAdjacentHTML('beforeend',`<h3>The 3D globe (van vicharan)</h3><p>The globe shows the same van vicharan stops as the map, from Ayodhya (29 June 1792) to Loj (21 August 1799), in the order of the register, with the three Bhaktachintamani-only stops (Butolpur, Adikurma, Shrirangam) put where the granth places them. Arcs are drawn straight between stops, so the distance shown is as the crow flies, not the road he walked. Relief is raised about 14 times so the Himalaya can be seen.</p><p>Earth picture: <a href="https://visibleearth.nasa.gov/collection/1484/blue-marble" target="_blank" rel="noopener">NASA Visible Earth, Blue Marble</a> (public domain), with the height and water maps as packaged in <a href="https://github.com/vasturiano/three-globe/tree/master/example/img" target="_blank" rel="noopener">three-globe’s example images</a>. India outline and states: <a href="https://github.com/datameet/maps" target="_blank" rel="noopener">DataMeet maps (Survey of India boundaries)</a>. 3D drawing: <a href="https://threejs.org/" target="_blank" rel="noopener">three.js</a>.</p>`);};
G3sync();
if(/^#(van-3d|globe)$/.test(location.hash)){const b=document.querySelector('.era[data-e="van"]');if(b)b.click();setMode('3d',false);}
})();
</script>
"""


def patch(s):
    if MARK in s:
        return s, False
    def rep(old, new, count=1):
        nonlocal s
        if s.count(old) != count:
            raise SystemExit(f'expected {count} of: {old[:80]!r}, found {s.count(old)}')
        s = s.replace(old, new)
    rep('<div class="desk">', CSS + BAR + '<div class="desk">')
    rep('<g id="gDot"></g></svg>', '<g id="gDot"></g></svg>\n    <div class="g3" id="g3" hidden></div>')
    rep('${e.gu}<small>${e.a}–${e.b}</small></button>',
        '${e.gu}<small>${e.a}–${e.b}</small>${e.k===\'van\'?\'<b class="b3d" title="Also on a 3D globe">3D</b>\':\'\'}</button>')
    rep('function setRange(a,b){', 'function setRange(a,b){queueMicrotask(()=>window.G3sync&&G3sync());')
    rep("$('#playBtn').onclick=()=>timer?stopPlay():startPlay();",
        "$('#playBtn').onclick=()=>{if(window.G3on&&G3on()){G3toggle();return;}timer?stopPlay():startPlay();};")
    anchor = "new ResizeObserver(()=>apply()).observe($('#mapbox'));"
    i = s.index(anchor)
    j = s.index('</script>', i) + len('</script>')
    s = s[:j] + '\n' + BRIDGE + s[j:]
    return s, True


if __name__ == '__main__':
    src = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else src
    s, changed = patch(open(src, encoding='utf-8').read())
    open(out, 'w', encoding='utf-8').write(s)
    print('patched' if changed else 'already has the globe', out)
