/* Copyright notice at the foot of every page. Loaded by site/sp.js.
   Full notice: COPYRIGHT.md at the root of the GitHub project.
   Opt out on a page with window.SP_NO_COPYRIGHT=true. */
(function(){
"use strict";
if(window.SPCopyright||window.SP_NO_COPYRIGHT)return;
window.SPCopyright=true;
const YEAR=2026, now=new Date().getFullYear();
const years=now>YEAR?YEAR+"–"+now:String(YEAR);
const NOTICE="https://github.com/hardyshah/Swaminarayan/blob/main/COPYRIGHT.md";
const css=`
.sp-copy{max-width:1100px;margin:28px auto 96px;padding:14px 18px 0;border-top:1px solid var(--line,rgba(0,0,0,.12));text-align:center;font:400 13px/1.55 var(--f-ui,system-ui,sans-serif);color:var(--ink-2,var(--sp-ink,#555));opacity:.92}
.sp-copy b{font-weight:600;color:var(--ink,var(--sp-ink,#222))}
.sp-copy p{margin:2px 0}
.sp-copy a{color:inherit;text-decoration:underline;text-underline-offset:2px}
@media print{.sp-copy{opacity:1;color:#000}}`;
function add(){
 if(document.querySelector(".sp-copy"))return;
 const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
 const f=document.createElement("footer");
 f.className="sp-copy";f.setAttribute("role","contentinfo");f.lang="en";
 f.innerHTML=`<p>© ${years} <b>Hardik Shah</b> · <b>Nathji Shukla Mandal</b> (Umreth / Vadtal). All rights reserved. <span lang="gu">સર્વ હક્ક સ્વાધીન.</span></p>`+
  `<p>The design, code, drawings, data and writing of this site may not be copied, republished or sold without written permission. `+
  `Scripture texts, book pages, photos and recordings remain the copyright of their publishers, who are credited on each page. `+
  `<a href="${NOTICE}" target="_blank" rel="noopener">Full copyright notice</a></p>`;
 document.body.appendChild(f);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",add);else add();
})();
