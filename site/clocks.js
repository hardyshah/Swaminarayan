/* Two analog clocks side by side: Vedic time (60 ghadi from sunrise; ghadi, pal and vipal hands) and clock time (12 hours).
   SPClocks.mount(el, getDay, tz) — getDay() returns {rise,set,next} Dates for the current Hindu day; tz is an IANA zone or null. */
window.SPClocks=(function(){
"use strict";
const GD="૦૧૨૩૪૫૬૭૮૯",gu=n=>String(n).replace(/\d/g,d=>GD[d]),pad=n=>String(n).padStart(2,"0");
const C=100,pt=(deg,r)=>{const a=(deg-90)*Math.PI/180;return [C+r*Math.cos(a),C+r*Math.sin(a)]};
const f=n=>n.toFixed(2);
// choghadiya: 8 in daylight, 8 at night; order depends on the weekday (same tables as the home page)
const CH=[["ઉદ્વેગ","Udveg","b"],["ચલ","Chal","n"],["લાભ","Labh","g"],["અમૃત","Amrut","g"],["કાળ","Kaal","b"],["શુભ","Shubh","g"],["રોગ","Rog","b"]];
const CH_DAY=[0,3,6,2,5,1,4],CH_NIGHT=[5,1,4,0,3,6,2];
const R_CI=99,R_CO=113,R_CT=106,R_LAB=124; // choghadiya band inner/outer/text radius, outer label radius
function band(d0,d1,r0,r1){const [a,b]=pt(d0,r1),[c,d]=pt(d1,r1),[e,g]=pt(d1,r0),[h,k]=pt(d0,r0),l=d1-d0>180?1:0;
  return `M${f(a)} ${f(b)}A${r1} ${r1} 0 ${l} 1 ${f(c)} ${f(d)}L${f(e)} ${f(g)}A${r0} ${r0} 0 ${l} 0 ${f(h)} ${f(k)}Z`}
// a path along a circle for upright text: runs clockwise on the top half, anticlockwise on the bottom half
function textArc(d0,d1,r){const m=((d0+d1)/2)%360,[x0,y0]=pt(d0,r),[x1,y1]=pt(d1,r),l=d1-d0>180?1:0;
  return (m>100&&m<260)?`M${f(x1)} ${f(y1)}A${r} ${r} 0 ${l} 0 ${f(x0)} ${f(y0)}`:`M${f(x0)} ${f(y0)}A${r} ${r} 0 ${l} 1 ${f(x1)} ${f(y1)}`}
const hm=sec=>{const m=Math.round(sec/60);return `${Math.floor(m/60)} h ${pad(m%60)} m`};
const gp=sec=>{const p=Math.round(sec/24);return `${gu(Math.floor(p/60))} ઘડી ${gu(pad(p%60))} પળ`};
function arc(d0,d1,r){const [x0,y0]=pt(d0,r),[x1,y1]=pt(d1,r);return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${d1-d0>180?1:0} 1 ${f(x1)} ${f(y1)}`}
function hand(cls,len,w,tail,cap){return `<g class="h ${cls}"><line x1="${C}" y1="${C+tail}" x2="${C}" y2="${C-len}" stroke-width="${w}" stroke-linecap="round"/>${cap||""}</g>`}
const CSS=`.spc{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:18px;align-items:start}
.spc figure{margin:0;text-align:center}
.spc svg{width:100%;max-width:260px;height:auto;display:block;margin:0 auto;overflow:visible}
.spc figcaption{margin-top:6px;font-size:13px;color:var(--ink-2);line-height:1.35}
.spc figcaption b{display:block;font-family:var(--f-read);font-size:17px;color:var(--ink)}
.spc .rd{font-family:var(--f-read);font-weight:600;font-size:20px;font-variant-numeric:tabular-nums;color:var(--ink);margin-top:2px}
.spc .lg{display:flex;justify-content:center;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--ink-3);margin-top:4px}
.spc .lg i{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:4px}
.spc .h line{stroke:var(--ink)} .spc .h.v line,.spc .h.s line{stroke:var(--saffron)} .spc .h.p line,.spc .h.mm line{stroke:var(--spc-blue)} .spc{--spc-blue:color-mix(in srgb,#1971c2 72%,var(--ink))}
.spc .face{fill:var(--surface);stroke:var(--line)} .spc .tk{stroke:var(--ink-3)} .spc .tk.b{stroke:var(--ink-2)}
.spc .num{fill:var(--ink-2);font-family:var(--f-ui);font-size:12px;text-anchor:middle;dominant-baseline:central}
.spc .num.b{fill:var(--ink);font-weight:600;font-size:14px}
.spc .day{stroke:var(--saffron)} .spc .night{stroke:var(--peacock)}
.spc svg.vc{max-width:340px}
.spc .cg{transition:opacity .4s} .spc .cg path.s{stroke:var(--surface);stroke-width:.8}
.spc .cg.g path.s{fill:#2f9e44} .spc .cg.b path.s{fill:#e03131} .spc .cg.n path.s{fill:#1c7ed6}
.spc .cg text{fill:#fff;font-family:var(--f-ui);font-size:7.2px;font-weight:600;text-anchor:middle;dominant-baseline:central;pointer-events:none}
.spc .cg{opacity:.22} .spc .cg.near{opacity:.9} .spc .cg.now{opacity:1} .spc .cg.now path.s{stroke:var(--ink);stroke-width:1.6}
.spc .alab{font-family:var(--f-ui);font-size:7.6px;fill:var(--ink-2);text-anchor:middle;dominant-baseline:central}
.spc .alab.d{fill:color-mix(in srgb,var(--saffron) 80%,var(--ink))} .spc .alab.n{fill:color-mix(in srgb,var(--peacock) 80%,var(--ink))}
.spc .sunl{font-family:var(--f-ui);font-size:8.4px;fill:var(--ink);font-weight:600;dominant-baseline:central}
.spc .sunl tspan.t{font-weight:400;fill:var(--ink-2)}
.spc .ex{margin:6px auto 0;max-width:380px;font-size:12.5px;color:var(--ink-2);line-height:1.45;text-align:left}
.spc .ex b{display:inline;font-family:inherit;font-size:inherit;color:var(--ink)}
.spc .ex .chog{font-weight:600} .spc .ex .g{color:#2b8a3e} .spc .ex .b{color:#c92a2a} .spc .ex .n{color:#1971c2}
@media (max-width:640px){.spc{grid-template-columns:minmax(0,1fr);gap:26px}}
@media (max-width:420px){.spc .rd{font-size:16px}.spc figcaption b{font-size:15px}}`;
function vedicFace(){let s=`<circle class="face" cx="${C}" cy="${C}" r="96"/><path class="day" id="vc-day" fill="none" stroke-width="5" stroke-linecap="round"/><path class="night" id="vc-night" fill="none" stroke-width="5" stroke-linecap="round" opacity=".7"/>`;
  for(let i=0;i<60;i++){const big=i%5===0,[x0,y0]=pt(i*6,84),[x1,y1]=pt(i*6,big?75:80);s+=`<line class="tk${big?" b":""}" x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke-width="${big?1.8:.8}"/>`}
  for(let i=0;i<60;i+=5){const [x,y]=pt(i*6,65);s+=`<text class="num${i%15===0?" b":""}" x="${f(x)}" y="${f(y)}">${gu(i)}</text>`}
  // choghadiya band outside the face, arc-length labels, then sunrise and sunset markers on top
  s+=`<g id="vc-ch"></g><g id="vc-lab"></g><g id="vc-rise"></g><g id="vc-set"></g>`;
  s+=`<text class="num" x="${C}" y="${C+30}" style="font-size:10px">ઘડી · ghadi</text>`;
  s+=hand("g",44,5,8)+hand("p",68,3,12)+hand("v",80,1.4,16,`<circle cx="${C}" cy="${C-80}" r="2.6" fill="var(--saffron)"/>`);
  s+=`<circle cx="${C}" cy="${C}" r="7" fill="var(--saffron)"/><circle cx="${C}" cy="${C}" r="3" fill="var(--surface)"/>`;return s}
function clockFace(){let s=`<circle class="face" cx="${C}" cy="${C}" r="96"/><path class="day" id="sc-day" fill="none" stroke-width="5" stroke-linecap="round" opacity=".5"/>`;
  for(let i=0;i<60;i++){const big=i%5===0,[x0,y0]=pt(i*6,84),[x1,y1]=pt(i*6,big?75:80);s+=`<line class="tk${big?" b":""}" x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke-width="${big?1.8:.8}"/>`}
  for(let i=1;i<=12;i++){const [x,y]=pt(i*30,65);s+=`<text class="num${i%3===0?" b":""}" x="${f(x)}" y="${f(y)}">${i}</text>`}
  s+=`<text class="num" id="sc-ap" x="${C}" y="${C+30}" style="font-size:10px"></text>`;
  s+=hand("hh",44,5,8)+hand("mm",68,3,12)+hand("s",80,1.4,16,`<circle cx="${C}" cy="${C-80}" r="2.6" fill="var(--saffron)"/>`);
  s+=`<circle cx="${C}" cy="${C}" r="7" fill="var(--ink)"/><circle cx="${C}" cy="${C}" r="3" fill="var(--surface)"/>`;return s}
// a sun dot on the rim with a tick through the choghadiya band and the clock time beside it
const sunMark=(deg,txt,time)=>{const [x,y]=pt(deg,96),[x0,y0]=pt(deg,R_CI-1),[x1,y1]=pt(deg,R_CO+4),[tx,ty]=pt(deg,R_CO+8);
  const a=((deg%360)+360)%360,anc=a<12||a>348?"middle":a<180?"start":"end",dy=a<12||a>348?-5:(a>168&&a<192?5:0);
  return `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke="var(--saffron)" stroke-width="1.6"/><circle cx="${f(x)}" cy="${f(y)}" r="4.5" fill="var(--saffron)" stroke="var(--surface)" stroke-width="1.5"/><text class="sunl" x="${f(tx)}" y="${f(ty+dy)}" text-anchor="${anc}">${txt} <tspan class="t">${time}</tspan></text>`};
const clockStr=p=>`${(p.h%12)||12}:${pad(p.m)} ${p.h<12?"am":"pm"}`;
function partsIn(d,tz){const o={hour:"numeric",minute:"numeric",second:"numeric",hourCycle:"h23"};if(tz)o.timeZone=tz;
  const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",o).formatToParts(d).map(x=>[x.type,x.value]));return {h:+p.hour,m:+p.minute,s:+p.second}}
function mount(el,getDay,getTz){
  if(!document.getElementById("spc-css")){const st=document.createElement("style");st.id="spc-css";st.textContent=CSS;document.head.appendChild(st)}
  el.classList.add("spc");
  el.innerHTML=`<figure><svg class="vc" viewBox="-46 -40 292 280" role="img" aria-label="Vedic clock with sunrise, sunset and choghadiya">${vedicFace()}</svg>
    <figcaption><b>વૈદિક ઘડિયાળ · Vedic clock</b><div class="rd" data-v></div><div class="lg"><span><i style="background:var(--ink)"></i>ghadi</span><span><i style="background:var(--spc-blue)"></i>pal</span><span><i style="background:var(--saffron)"></i>vipal</span></div><div>૦ = sunrise · one turn = ૬૦ ઘડી = one day</div>
    <div class="lg"><span><i style="background:var(--saffron)"></i>day (sunrise→sunset)</span><span><i style="background:var(--peacock)"></i>night</span><span><i style="background:#2f9e44"></i>good</span><span><i style="background:#1c7ed6"></i>chal</span><span><i style="background:#e03131"></i>avoid</span></div>
    <div class="ex" data-ex></div></figcaption></figure>
   <figure><svg viewBox="-12 -12 224 224" role="img" aria-label="Clock time">${clockFace()}</svg>
    <figcaption><b>ઘડિયાળ · Clock time</b><div class="rd" data-s></div><div class="lg"><span><i style="background:var(--ink)"></i>hour</span><span><i style="background:var(--spc-blue)"></i>minute</span><span><i style="background:var(--saffron)"></i>second</span></div><div data-z>12 = noon and midnight</div></figcaption></figure>`;
  const [V,S]=el.querySelectorAll("svg"),q=(r,s)=>r.querySelector(s);
  const rot=(g,deg)=>g.setAttribute("transform",`rotate(${f(deg)} ${C} ${C})`);
  let key="",segs=[],cur=-1;
  // the Vedic hands are a different color from the clock's: ghadi ink, pal peacock, vipal saffron
  
  function frame(){
    const now=new Date(),H=getDay(now),tz=getTz();
    const el_s=(now-H.rise)/1000,total=(H.next-H.rise)/1000,dayDeg=(H.set-H.rise)/1000/1440*6;
    if(key!==+H.rise+String(tz)){key=+H.rise+String(tz);
      q(V,"#vc-day").setAttribute("d",arc(0,dayDeg,92));q(V,"#vc-night").setAttribute("d",arc(dayDeg,Math.min(359.5,total/1440*6),92));
      const r=partsIn(H.rise,tz),st=partsIn(H.set,tz),toD=p=>((p.h%12)*30+p.m*.5);
      const nr=partsIn(H.next,tz),dayS=(H.set-H.rise)/1000,nightS=(H.next-H.set)/1000,endDeg=Math.min(359.5,total/1440*6);
      q(V,"#vc-rise").innerHTML=sunMark(0,"ઉદય",clockStr(r));q(V,"#vc-set").innerHTML=sunMark(dayDeg,"અસ્ત",clockStr(st));
      // labels for the two arcs: length in clock hours and in ghadi
      const lab=(d0,d1,cls,id,txt)=>`<path id="${id}" d="${textArc(d0,d1,R_LAB)}" fill="none"/><text class="alab ${cls}"><textPath href="#${id}" startOffset="50%">${txt}</textPath></text>`;
      q(V,"#vc-lab").innerHTML=lab(12,dayDeg-12,"d","vc-ld",`દિવસ · day ${hm(dayS)} = ${gp(dayS)}`)+lab(dayDeg+12,endDeg-12,"n","vc-ln",`રાત્રિ · night ${hm(nightS)} = ${gp(nightS)}`);
      // the 16 choghadiya
      const wd=(H.day||H.rise).getDay();segs=[];let ch="";
      for(let i=0;i<16;i++){const night=i>=8,k=i%8,c=CH[night?(CH_NIGHT[wd]+k*5)%7:(CH_DAY[wd]+k)%7];
        const t0=night?+H.set+k*nightS*125:+H.rise+k*dayS*125,t1=night?+H.set+(k+1)*nightS*125:+H.rise+(k+1)*dayS*125;
        const d0=night?dayDeg+(endDeg-dayDeg)*k/8:dayDeg*k/8,d1=night?dayDeg+(endDeg-dayDeg)*(k+1)/8:dayDeg*(k+1)/8;
        segs.push({t0,t1,c,night,k});
        ch+=`<g class="cg ${c[2]}" data-i="${i}"><title>${c[0]} ${c[1]} · ${night?"night":"day"} ${k+1} of 8 · ${clockStr(partsIn(new Date(t0),tz))}–${clockStr(partsIn(new Date(t1),tz))}</title><path class="s" d="${band(d0+.15,d1-.15,R_CI,R_CO)}"/><path id="vc-c${i}" d="${textArc(d0,d1,R_CT)}" fill="none"/><text><textPath href="#vc-c${i}" startOffset="50%">${c[0]}</textPath></text></g>`}
      q(V,"#vc-ch").innerHTML=ch;cur=-1;
      q(el,"[data-ex]").innerHTML=`<b>How to read it.</b> Ghadi ૦ is sunrise, <b>${clockStr(r)}</b> today. Sunset at <b>${clockStr(st)}</b> comes ${hm(dayS)} later; 1 ghadi = 24 minutes, so that is ${gp(dayS)} round the dial, which is where the અસ્ત dot sits. The night then runs to the next sunrise at ${clockStr(nr)} (${gp(nightS)}). The outer ring is the 8 day and 8 night choghadiya; each is ⅛ of the daylight (${hm(dayS/8)}) or of the night (${hm(nightS/8)}).<br><span data-now></span>`;
      let a0=toD(r),a1=toD(st);if(a1<a0)a1+=360;q(S,"#sc-day").setAttribute("d",arc(a0,a1,92));}
    // brighten the current choghadiya and its neighbours
    let ci=segs.findIndex(x=>now>=x.t0&&now<x.t1);
    if(ci!==cur){cur=ci;q(V,"#vc-ch").querySelectorAll(".cg").forEach((g,i)=>{g.classList.toggle("now",i===ci);g.classList.toggle("near",ci>=0&&Math.abs(i-ci)===1)});
      const nw=q(el,"[data-now]");if(nw&&ci>=0){const x=segs[ci],nx=segs[ci+1];
        nw.innerHTML=`Now: <span class="chog ${x.c[2]}">${x.c[0]} ${x.c[1]}</span> until ${clockStr(partsIn(new Date(x.t1),tz))}`+(nx?` · next <span class="chog ${nx.c[2]}">${nx.c[0]} ${nx.c[1]}</span>`:"")}}
    const g=el_s/1440,p=(el_s%1440)/24,v=(el_s%24)/.4;
    rot(q(V,".h.g"),g*6);rot(q(V,".h.p"),p*6);rot(q(V,".h.v"),v*6);
    q(el,"[data-v]").textContent=`${gu(pad(Math.floor(g)))} : ${gu(pad(Math.floor(p)))} : ${gu(pad(Math.floor(v)))}`;
    const t=partsIn(now,tz),ms=now.getMilliseconds()/1000,sec=t.s+ms;
    rot(q(S,".h.hh"),(t.h%12)*30+t.m*.5+sec/120);rot(q(S,".h.mm"),t.m*6+sec*.1);rot(q(S,".h.s"),sec*6);
    q(el,"[data-s]").textContent=`${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`;q(S,"#sc-ap").textContent=t.h<12?"AM · સવાર":"PM · બપોર/સાંજ";
    q(el,"[data-z]").textContent=tz==="Asia/Kolkata"?"Indian Standard Time · saffron arc = daylight":"Your local time · saffron arc = daylight";
    requestAnimationFrame(frame)}
  requestAnimationFrame(frame)}
return {mount};})();
