/* Pictures from "Shikshapatri (Pictorial)", Shree Swaminarayan Temple, Bhuj-Kutch, 2011,
   shown beside the life events they fit (Kaal Patrak day pages, the Shri Swaminarayanam life book).
   window.SPP.html(iso)  -> figure strip for that date, or '' when no picture fits.
   window.SPP.events     -> [[iso, en, gu, [pdf pages]]] for lists (the library card).
   Pages are the PDF page numbers of vachanamrut-concordance/books/shikshapatri-pictorial.pdf.
   Picture files: img/shikshapatri-pictorial/pNNN.webp (1200 px) and pNNN-s.webp (thumbnail). */
(function(){
"use strict";
var here=document.currentScript&&document.currentScript.src;
var ROOT=here?new URL("../",here).href:"/Swaminarayan/";
var PDF=ROOT+"vachanamrut-concordance/books/shikshapatri-pictorial.pdf";
var LIB=ROOT+"vachanamrut-concordance/library.html#b-shikshapatri-pictorial";
// page: [shloka label, English caption, Gujarati caption]
var P={
 1:["Cover","Shri Hari writes the Shikshapatri","શ્રીહરિ શિક્ષાપત્રી લખે છે"],
 5:["Opening darshan","Shri Harikrishna Maharaj and Shri NarNarayan Dev, Bhuj","શ્રી હરિકૃષ્ણ મહારાજ, શ્રી નરનારાયણદેવ · ભુજ"],
 6:["Opening darshan","Shri Ghanshyam Maharaj and Shri RadhaKrishna Dev, Bhuj","શ્રી ઘનશ્યામ મહારાજ, શ્રી રાધાકૃષ્ણદેવ · ભુજ"],
 8:["Mangalacharan","Before writing, Shri Sahajanand Swami meditates on Shri Krishna, his disciples around him","શિક્ષાપત્રી લખતા પહેલાં ઇષ્ટદેવનું ધ્યાન"],
 10:["Shlok 2","\u201cI, Sahajanand Swami, write this Shikshapatri from Vadtal\u201d","વૃત્તાલય ગામમાં રહીને શિક્ષાપત્રી લખીએ છીએ"],
 11:["Shloks 3\u20136","Ayodhyaprasad and Raghuvir, adopted as sons and made Acharyas","અયોધ્યાપ્રસાદ અને રઘુવીરને દત્તપુત્ર કરી આચાર્યપદે સ્થાપ્યા"],
 84:["Shlok 79","Fasts and festivals: Ekadashi, Janmashtami and the birthdays of the avatars","એકાદશી, જન્માષ્ટમી આદિ વ્રત અને ઉત્સવ"],
 107:["Shlok 109","With Radha he is RadhaKrishna; with Lakshmi he is LakshmiNarayan","રાધાકૃષ્ણ અને લક્ષ્મીનારાયણ સ્વરૂપ"],
 108:["Shlok 110","With Arjun, Shri Krishna is known as NarNarayan","નરનારાયણ સ્વરૂપ"],
 122:["Shlok 123","The two Acharyas, Ayodhyaprasad and Raghuvir, and their dharma","બંને આચાર્યનો વિશેષ ધર્મ"],
 127:["Shlok 128","\u201cI have enthroned Ayodhyaprasadji and Raghuvirji as gurus of all my disciples\u201d","અયોધ્યાપ્રસાદ અને રઘુવીરને ગુરુપદે સ્થાપ્યા"],
 129:["Shlok 130","Serve LakshmiNarayan and the other murtis installed by Shri Hari in the great mandirs","મોટાં મંદિરમાં સ્થાપેલ સ્વરૂપોની સેવા"],
 201:["Shlok 203","Learn the dharma in full from the granths of the sampraday","સંપ્રદાયના ગ્રંથોથી ધર્મનો વિસ્તાર જાણવો"],
 202:["Shlok 204","\u201cThis Shikshapatri is the essence of all the shastras\u201d","સર્વ સચ્છાસ્ત્રનો સાર"],
 209:["Shlok 211","Written on Maha sud 5, V.S. 1882","સંવત ૧૮૮૨ મહા સુદ ૫ના દિવસે લખી"]
};
// date: [English event, Gujarati event, pages]. Dates are the site's dates (Shri Swaminarayanam book wins 1781–1830).
var E={
 "1804-04-18":["First Hari Jayanti at Bhuj","પહેલી હરિજયંતી · ભુજ",[84]],
 "1804-08-28":["Janmashtami at Sardhar","જન્માષ્ટમી · સરધાર",[84]],
 "1822-02-24":["NarNarayan Dev installed, Ahmedabad","નરનારાયણદેવ પ્રતિષ્ઠા · અમદાવાદ",[108,129]],
 "1823-05-15":["NarNarayan Dev installed, Bhuj","નરનારાયણદેવ પ્રતિષ્ઠા · ભુજ",[5,6,108]],
 "1824-11-03":["LakshmiNarayan Dev installed, Vadtal","લક્ષ્મીનારાયણદેવ પ્રતિષ્ઠા · વડતાલ",[129,107,10]],
 "1825-11-20":["Two Acharyas appointed","બે આચાર્યની સ્થાપના",[11,127,122]],
 "1826-02-12":["The Shikshapatri is written, Vadtal","શિક્ષાપત્રી લખી · વડતાલ",[1,8,10,209]],
 "1826-05-20":["Murti pratishtha at Dholera","ધોલેરા પ્રતિષ્ઠા",[107,129]],
 "1828-05-01":["Murti pratishtha at Junagadh","જૂનાગઢ પ્રતિષ્ઠા",[107,129]],
 "1828-10-20":["Gopinathji installed, Gadhada","ગોપીનાથજી પ્રતિષ્ઠા · ગઢડા",[107,129]],
 "1828-12-12":["Shatanand Muni finishes his Shikshapatri commentary","શતાનંદ મુનિની અર્થદીપિકા ટીકા",[202,201]],
 "1830-02-26":["The Shikshapatri given to Sir John Malcolm","સર જોન માલ્કમને શિક્ષાપત્રી",[202,1]]
};
var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var pad=function(n){return("00"+n).slice(-3)};
var img=function(p,s){return ROOT+"img/shikshapatri-pictorial/p"+pad(p)+(s?"-s":"")+".webp"};
function css(){if(document.getElementById("spp-css"))return;var st=document.createElement("style");st.id="spp-css";st.textContent=
 ".spp{margin:14px 0;padding:12px;border:1px solid var(--line,#d8cbb0);border-radius:12px;background:var(--sheet,var(--surface,#fffaf0));color:inherit}"+
 ".spp h4{margin:0 0 2px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;opacity:.75}"+
 ".spp .spp-t{margin:0 0 10px;font-size:14px;opacity:.85}"+
 ".spp-row{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}"+
 ".spp-row button{all:unset;cursor:pointer;display:block;border-radius:8px;overflow:hidden;border:1px solid var(--line,#d8cbb0);background:#fff}"+
 ".spp-row button:focus-visible{outline:2px solid #b9560c;outline-offset:2px}"+
 ".spp-row img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;object-position:top}"+
 ".spp-row span{display:block;padding:6px 8px;font-size:12.5px;line-height:1.3;color:#3a2a18}"+
 ".spp-row b{display:block;font-size:11px;color:#9a4507;letter-spacing:.04em}"+
 ".spp .spp-src{margin:8px 0 0;font-size:12.5px;opacity:.8}.spp a{color:inherit;text-decoration:underline}"+
 "#spp-dlg{max-width:min(96vw,1240px);width:auto;padding:0;border:0;border-radius:12px;background:#1d1712;color:#f6ead8}"+
 "#spp-dlg::backdrop{background:rgba(0,0,0,.72)}#spp-dlg img{display:block;max-width:100%;max-height:78vh;margin:0 auto}"+
 "#spp-dlg .cap{padding:10px 14px;font-size:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}#spp-dlg .cap a{color:#ffc98a}"+
 "#spp-dlg .cap button{margin-left:auto;font:inherit;background:#f6ead8;color:#1d1712;border:0;border-radius:999px;padding:6px 14px;cursor:pointer}";
 document.head.appendChild(st)}
function open(p){css();var d=document.getElementById("spp-dlg");
 if(!d){d=document.createElement("dialog");d.id="spp-dlg";d.setAttribute("aria-label","Shikshapatri picture");document.body.appendChild(d);
  d.addEventListener("click",function(e){if(e.target===d||e.target.closest("[data-x]"))d.close()})}
 var x=P[p];d.innerHTML='<img src="'+img(p)+'" alt="'+esc(x[1])+'"><div class="cap"><span><b>'+esc(x[0])+'</b> · '+esc(x[1])+'</span><a href="'+PDF+'#page='+p+'" target="_blank" rel="noopener">Book, PDF page '+p+'</a><button type="button" data-x>Close</button></div>';
 if(d.showModal){if(!d.open)d.showModal()}else window.open(img(p),"_blank")}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-spp]");if(b){e.preventDefault();e.stopPropagation();open(+b.getAttribute("data-spp"))}},true);
function html(iso){var e=E[iso];if(!e)return "";css();
 return '<section class="spp" aria-label="Pictures from the Shikshapatri (Pictorial)"><h4>શિક્ષાપત્રી ચિત્રો · From the Shikshapatri (Pictorial)</h4>'+
  '<p class="spp-t">Pictures from the illustrated Shikshapatri that fit this day. Tap one to see the whole page.</p><div class="spp-row">'+
  e[2].map(function(p){var x=P[p];return '<button type="button" data-spp="'+p+'" aria-label="'+esc(x[0]+": "+x[1])+'"><img src="'+img(p,1)+'" alt="" loading="lazy" decoding="async"><span><b>'+esc(x[0])+'</b>'+esc(x[1])+'</span></button>'}).join("")+
  '</div><p class="spp-src">Source: <a href="'+LIB+'"><i>Shikshapatri (Pictorial)</i></a>, Shree Swaminarayan Temple, Bhuj-Kutch, 15 Nov 2011 (Kartik vad 5, V.S. 2068) · <a href="'+PDF+'#page='+e[2][0]+'" target="_blank" rel="noopener">open the book</a>. The pictures illustrate the Shikshapatri\u2019s verses; they are placed here because the verse speaks of this event.</p></section>'}
window.SPP={html:html,open:open,pages:P,pdf:PDF,img:img,
 events:Object.keys(E).sort().map(function(k){return[k,E[k][0],E[k][1],E[k][2]]}),
 has:function(iso){return !!E[iso]}};
})();
