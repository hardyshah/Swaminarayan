/* Privacy-friendly visit counts (off until a GoatCounter code is set below).
   GoatCounter (https://www.goatcounter.com/) counts page views without cookies or personal data.
   To switch on: create a free GoatCounter site, then put its code here, e.g. "swaminarayan"
   for https://swaminarayan.goatcounter.com.
   Besides page views it counts two events that answer "do people come back?":
     return-next-day     a visitor who was last here yesterday
     return-within-7d    a visitor who was last here 2 to 7 days ago
   The last-visit date stays in this browser (localStorage "sp-last-visit") and is never sent. */
(function(){
"use strict";
const GOATCOUNTER="";
if(window.SPStats)return;window.SPStats=true;
const d=new Date(),day=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
/* the last-visit date is kept even while counting is off, so return visits count from the first day it is switched on */
let ev=null;try{const last=localStorage.getItem("sp-last-visit");
  if(last&&last!==day){const gap=Math.round((Date.parse(day)-Date.parse(last))/864e5);if(gap===1)ev="return-next-day";else if(gap>1&&gap<=7)ev="return-within-7d"}
  localStorage.setItem("sp-last-visit",day)}catch(e){}
if(!GOATCOUNTER||location.hostname==="localhost"||location.protocol==="file:")return;
const s=document.createElement("script");s.async=true;s.src="https://gc.zgo.at/count.js";
s.dataset.goatcounter=`https://${GOATCOUNTER}.goatcounter.com/count`;
s.onload=()=>{if(ev)try{window.goatcounter.count({path:ev,title:ev,event:true})}catch(e){}};
document.head.appendChild(s);
})();
