/* Admin dashboard (admin.html#dash): to-dos, quick actions, setup checklist, testers board,
   trend charts, site health. Called by admin.html as SPCDash(ctx) with the page's data and helpers. */
(function(){
"use strict";
const DAY=864e5;
const CSS=`
.ad-hero{display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:18px 20px;background:linear-gradient(120deg,color-mix(in srgb,var(--saffron) 16%,var(--surface)),var(--surface) 70%)}
.ad-hero h2{font-family:var(--f-read);font-size:26px;margin:0;font-weight:600;letter-spacing:0;text-transform:none;color:var(--ink)}
.ad-hero p{margin:2px 0 0;color:var(--ink-2);font-size:14.5px}
.ad-hero .grow{flex:1;min-width:220px}
.ad-live{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;padding:3px 10px;border-radius:999px;background:var(--sunk);color:var(--ink-2)}
.ad-live i{width:8px;height:8px;border-radius:50%;background:var(--good);box-shadow:0 0 0 3px color-mix(in srgb,var(--good) 25%,transparent)}
.ad-live.demo i{background:var(--saffron)}
.ad-todo{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:10px}
.ad-todo button{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;align-items:center;text-align:left;font:inherit;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}
.ad-todo button:hover{border-color:var(--saffron)}
.ad-todo .ic{grid-row:span 2;font-size:22px;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:var(--sunk)}
.ad-todo b{font-size:20px;font-family:var(--f-read);line-height:1}.ad-todo small{color:var(--ink-2);font-size:13px}
.ad-todo .hot{border-color:color-mix(in srgb,var(--bad) 55%,var(--line));background:color-mix(in srgb,var(--bad) 6%,var(--surface))}
.ad-todo .calm{opacity:.75}
.ad-qa{display:flex;flex-wrap:wrap;gap:8px}
.ad-qa button{font:inherit;font-size:14px;display:inline-flex;gap:8px;align-items:center;padding:9px 14px;border-radius:12px;border:1px solid var(--line);background:var(--sunk);color:var(--ink);cursor:pointer}
.ad-qa button:hover{background:var(--surface);border-color:var(--ink-3)}
.ad-qa button[aria-pressed=true]{background:color-mix(in srgb,var(--bad) 14%,var(--surface));border-color:var(--bad)}
.ad-setup{display:grid;gap:8px}.ad-setup #ring{display:flex;align-items:center;gap:14px}.ad-setup #ring p{margin:0;font-size:14px;color:var(--ink-2)}
.ad-ring{width:92px;height:92px}.ad-ring text{font-family:var(--f-read);font-size:22px;fill:var(--ink);font-weight:600}
.ad-steps{display:grid;gap:2px;margin:0;padding:0;list-style:none}
.ad-steps>div{display:grid;grid-template-columns:24px 1fr auto;gap:10px;align-items:center;padding:7px 4px;border-bottom:1px solid var(--line);font-size:14px}
.ad-steps>div:last-child{border-bottom:0}
.ad-steps .ok{color:var(--good);font-weight:700}.ad-steps .no{color:var(--ink-3)}
.ad-steps small{display:block;color:var(--ink-3);font-size:12.5px}
.ad-steps .done span:first-child+div>span{color:var(--ink-2)}.ad-steps .done small{display:none}
.ad-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}
.ad-kpi{padding:14px 16px;cursor:pointer;border:1px solid transparent}.ad-kpi:hover{border-color:var(--line)}
.ad-kpi .v{font-family:var(--f-read);font-size:30px;font-weight:600;line-height:1.05;font-variant-numeric:tabular-nums}
.ad-kpi .l{font-size:13px;color:var(--ink-2);margin-top:2px}.ad-kpi svg{display:block;width:100%;height:30px;margin-top:8px}
.ad-kpi .d{font-size:12px;color:var(--ink-3)}
.ad-t{width:100%;border-collapse:collapse;font-size:13.5px}
.ad-t th{font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);text-align:left;font-weight:600;padding:6px 8px;border-bottom:1px solid var(--line)}
.ad-t td{padding:8px;border-bottom:1px solid var(--line);vertical-align:middle}.ad-t tr:last-child td{border-bottom:0}
.ad-t .y{color:var(--good);font-weight:600}.ad-t .n{color:var(--ink-3)}
.ad-chart svg{width:100%;height:auto;display:block}.ad-chart .ax{font-size:11px;fill:var(--ink-3)}.ad-chart .gl{stroke:var(--line)}
.ad-hbar{display:grid;gap:7px}.ad-hbar .r{display:grid;grid-template-columns:minmax(0,150px) minmax(0,1fr) 44px;gap:10px;align-items:center;font-size:13.5px}
.ad-hbar .r>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ad-hbar .b{height:10px;border-radius:5px;background:var(--saffron)}.ad-hbar .r>span:last-child{text-align:right;font-variant-numeric:tabular-nums;color:var(--ink-2)}
.ad-feed{display:grid;gap:0}.ad-feed>div{display:grid;grid-template-columns:30px 1fr auto;gap:10px;align-items:start;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}
.ad-feed>div:last-child{border-bottom:0}.ad-feed .e{font-size:16px;text-align:center}.ad-feed .w{color:var(--ink-3);font-size:12px;white-space:nowrap}
.ad-health{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}
.ad-health>div{padding:10px 12px;border-radius:12px;background:var(--sunk);font-size:13px;color:var(--ink-2)}.ad-health b{display:block;font-size:15px;color:var(--ink)}
.ad-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.ad-empty{color:var(--ink-3);font-size:14px;padding:10px 0}
.ad-share{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
@media (max-width:1100px){.ad-three{grid-template-columns:1fr 1fr}}
@media (max-width:700px){.ad-three{grid-template-columns:1fr}.ad-setup{grid-template-columns:1fr}.ad-hide-s{display:none}}
`;
function css(){if(document.getElementById("ad-css"))return;const s=document.createElement("style");s.id="ad-css";s.textContent=CSS;document.head.appendChild(s)}

const ACTION={ "approve-member":["✅","approved"],"reject-member":["🚫","turned down"],"user":["👤","changed member"],"settings":["⚙️","changed setting"],
  "pass-sign-in":["🎟️","came in with a demo pass"],"revoke-pass":["⛔","switched off a pass"],"create-pass":["🎟️","made a demo pass"],"invite":["✉️","made an invite"],
  "phone-verified":["📱","confirmed mobile"],"email-verified":["📧","confirmed email"],"review":["🔎","reviewed an item"],"resolve-comment":["💬","resolved a comment"],"ack-comment":["👀","acknowledged a comment"],"signup":["🌱","joined"],"sign-in":["🔑","signed in"]};

window.SPCDash=function(X){
  css();
  const {P,D,S,SES,ADMIN,go,esc,when,addDays,toast,dlg,qrow,wireRows,nav,pageUrl}=X;
  const t=SPC.today(),now=Date.now(),me=SES.profile;
  const dayOf=x=>String(x||"").slice(0,10);
  const isTester=u=>(u.pass_code||"")==="PASS-TESTERS"||/@member\.local$/i.test(u.email||"");
  const isGuest=u=>!!u.pass_code&&!isTester(u);
  const people=D.u.filter(u=>!isGuest(u)),guests=D.u.filter(isGuest),testers=D.u.filter(isTester).sort((a,b)=>(a.email||"")<(b.email||"")?-1:1);
  const active=D.u.filter(u=>u.status==="active");
  const seenIn=(u,days)=>u.last_seen&&now-Date.parse(u.last_seen)<days*DAY;
  const pend=D.c.filter(x=>x.status==="pending"),od=D.cm.filter(SPC.isOverdue);
  const phOn=SPC.phoneRequired?SPC.phoneRequired():true,okV=u=>u.email_verified&&(u.phone_verified||!phOn);
  const ready=D.u.filter(u=>u.status==="pending"&&okV(u)),half=D.u.filter(u=>u.status==="pending"&&!okV(u));
  const set=D.set||{},setup=set.setup||{};
  const days=n=>{const a=[];for(let i=n-1;i>=0;i--)a.push(addDays(t,-i));return a};
  const d30=days(30),d14=days(14);

  /* per-day series */
  const actUsersByDay={};D.a.forEach(a=>{(actUsersByDay[a.day]=actUsersByDay[a.day]||new Set()).add(a.user_id)});
  const seriesActive=d=>d.map(x=>(actUsersByDay[x]||new Set()).size);
  const seriesCount=(rows,key,d)=>d.map(x=>rows.filter(r=>dayOf(r[key])===x).length);
  const joinCum=d=>d.map(x=>D.u.filter(u=>dayOf(u.created_at)<=x&&!isGuest(u)).length);
  const sum=a=>a.reduce((s,v)=>s+v,0);

  /* ---------- hero ---------- */
  const hr=new Date().getHours(),greet=hr<12?"Good morning":hr<17?"Good afternoon":"Good evening";
  const todoN=ready.length+od.length+D.cm.length+pend.length;
  const live=S.mode==="live";
  const dateEn=new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  let dateGu="";try{dateGu=new Date().toLocaleDateString("gu-IN",{weekday:"long",day:"numeric",month:"long"})}catch(e){}

  /* ---------- to-dos ---------- */
  const todo=[
    ["joins","📝",ready.length,"join requests to approve",ready.length],
    ["comments","⏰",od.length,"comments overdue (24 h)",od.length?2:0],
    ["comments","💬",D.cm.length,"open comments",D.cm.length],
    ["queue","📥",pend.length,"edits and uploads to review",pend.length],
    ["users","⏳",half.length,phOn?"people still confirming email or mobile":"people still confirming their email",0]
  ];

  /* ---------- setup checklist ---------- */
  const testerPass=(D.ps||[]).find(p=>p.code==="PASS-TESTERS");
  const otherPass=(D.ps||[]).some(p=>p.code!=="PASS-TESTERS");
  const steps=[
    {k:"live",t:"Site connected to the live database",d:"Everything is saved in Supabase and shared by all members.",ok:live,auto:1},
    {k:"admin",t:"You are an admin",d:"You can approve members, change settings and read every comment.",ok:me.role==="admin",auto:1},
    {k:"guest",t:"Guest sign-ins turned on",d:"Needed for demo pass links (Supabase → Authentication → Sign In / Providers).",ok:null,auto:1,check:"anon"},
    {k:"testers",t:"10 tester logins ready",d:"admin001 to admin010, pass PASS-TESTERS"+(testerPass&&testerPass.revoked?" (switched off)":""),ok:testers.length>=10&&!!testerPass&&!testerPass.revoked,auto:1,go:"users"},
    {k:"tester1",t:"First tester has signed in",d:"Send the logins to your testers.",ok:testers.some(u=>u.last_seen),auto:1},
    {k:"smtp",t:"Email sender connected",d:"Gmail app password in Supabase → Authentication → Emails → SMTP Settings. Needed for email codes and Ask to join.",ok:!!setup.smtp},
    {k:"tpl",t:"Email code added to the email templates",d:"Add {{ .Token }} to Confirm sign up and Magic link (after the email sender).",ok:!!setup.tpl},
    {k:"sms",t:"SMS sender for mobile codes",d:phOn?"Members must confirm their mobile, so this is needed (Twilio or MSG91, India DLT). Or turn mobile confirmation off in Site controls.":"Optional: mobile confirmation is off in Site controls, so email is enough for now.",ok:!!setup.sms||!phOn,go:"site"},
    {k:"announce",t:"Write a welcome announcement",d:"A banner at the top of every page.",ok:!!(set.announcement&&set.announcement.on&&set.announcement.text),auto:1,go:"site"},
    {k:"pass",t:"Make a demo pass link to share",d:"Lets people look around without an account.",ok:otherPass,auto:1,go:"passes"},
    {k:"rules",t:"Check the satsang score rules",d:"Points for puja, mala, Vachanamrut and so on.",ok:!!setup.rules,go:"points"}
  ];

  /* ---------- KPIs ---------- */
  const actW=new Set(D.a.filter(a=>a.day>addDays(t,-7)).map(a=>a.user_id));D.u.forEach(u=>{if(seenIn(u,7))actW.add(u.id)});
  const seen1=D.u.filter(u=>seenIn(u,1)).length;
  const kpis=[
    ["users","Members",people.filter(u=>u.status==="active").length,joinCum(d14),`${people.length} accounts in all`],
    ["users","Active this week",actW.size,seriesActive(d14),`${seen1} seen today`],
    ["users","Tracker entries, 7 days",D.a.filter(a=>a.day>addDays(t,-7)).length,seriesCount(D.a,"day",d14),`${D.a.length} in the last year`],
    ["all","Comments and items, 30 days",D.c.filter(x=>dayOf(x.created_at)>addDays(t,-30)).length,seriesCount(D.c,"created_at",d14),`${D.c.length} in all`],
    ["passes","Guests from demo passes",guests.length,seriesCount(guests,"created_at",d14),`${(D.ps||[]).filter(p=>!p.revoked).length} pass links on`],
    ["invites","Open invites",ADMIN?D.inv.filter(i=>!i.used_by&&!i.revoked&&!(i.expires_at&&Date.parse(i.expires_at)<now)).length:"—",null,`${D.inv.filter(i=>i.used_by).length} used`]
  ];
  const spark=a=>{if(!a)return"";const W=160,H=30,mx=Math.max(1,...a);const pts=a.map((v,i)=>`${(i/(a.length-1)*W).toFixed(1)},${(H-2-v/mx*(H-6)).toFixed(1)}`).join(" ");
    return`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="0,${H} ${pts} ${W},${H}" fill="color-mix(in srgb,var(--saffron) 18%,transparent)" stroke="none"/><polyline points="${pts}" fill="none" stroke="var(--saffron)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`};

  /* ---------- testers ---------- */
  const tRow=u=>{const acts=D.a.filter(a=>a.user_id===u.id),items=D.c.filter(c=>c.user_id===u.id),open=D.cm.filter(c=>c.user_id===u.id).length;
    const custom=u.layout&&typeof u.layout==="object"&&Object.keys(u.layout).length;const last=[u.last_seen,...acts.map(a=>a.created_at||a.day),...items.map(c=>c.created_at)].filter(Boolean).sort().pop();
    const login=(u.email||"").replace(/@member\.local$/i,"");
    return`<tr data-u="${u.id}"><td><b>${esc(login)}</b><div class="small muted">${esc(u.name||"")}</div></td><td>${u.last_seen?`<span class="y">✓</span> <span class="small muted">${when(u.last_seen)}</span>`:'<span class="n">not yet</span>'}</td>
      <td class="ad-hide-s">${custom?'<span class="y">✓ customised</span>':'<span class="n">—</span>'}</td><td>${acts.length||'<span class="n">0</span>'}</td><td>${items.length?`${items.length}${open?` <span class="chip pending">${open} open</span>`:""}`:'<span class="n">0</span>'}</td><td class="small muted ad-hide-s">${last?when(last):"—"}</td>
      <td>${items.length?`<button class="btn ghost sm" data-tc="${u.id}">Read</button>`:""}</td></tr>`};

  /* ---------- feed ---------- */
  const feed=D.aud.slice(0,12).map(a=>{const [ic,verb]=ACTION[a.action]||["•",a.action];const who=(D.users[a.actor]||{}).name||(a.action==="pass-sign-in"?a.detail||"Guest":"System");
    return`<div><span class="e" aria-hidden="true">${ic}</span><div><b>${esc(who)}</b> ${esc(verb)} <span class="muted">${esc(a.target||"")}</span>${a.detail&&a.action!=="pass-sign-in"?`<div class="small muted">${esc(String(a.detail).slice(0,90))}</div>`:""}</div><span class="w">${when(a.at)}</span></div>`}).join("");

  /* ---------- breakdowns ---------- */
  const byKind={};D.a.filter(a=>a.day>addDays(t,-30)).forEach(a=>{byKind[a.kind]=(byKind[a.kind]||0)+1});
  const kindRows=Object.entries(byKind).sort((a,b)=>b[1]-a[1]).slice(0,8);const kMax=Math.max(1,...kindRows.map(r=>r[1]));
  const kindHtml=kindRows.map(([k,n])=>{const m=(SPC.KINDS||[]).find(x=>x.k===k)||{icon:"•",en:k};return`<div class="r"><span>${m.icon} ${esc(m.en)}</span><div class="b" style="width:${n/kMax*100}%"></div><span>${n}</span></div>`}).join("");
  const byPage={};D.c.forEach(c=>{byPage[c.page]=(byPage[c.page]||0)+1});
  const pageRows=Object.entries(byPage).sort((a,b)=>b[1]-a[1]).slice(0,8);const pMax=Math.max(1,...pageRows.map(r=>r[1]));
  const pageHtml=pageRows.map(([p,n])=>`<div class="r"><span><a href="${esc(pageUrl(p))}" target="_blank" rel="noopener">${esc(p==="/"?"Home":p.replace(/^\//,"").replace(/\.html$/,""))}</a></span><div class="b" style="width:${n/pMax*100}%;background:var(--peacock)"></div><span>${n}</span></div>`).join("");
  const top=active.filter(u=>!isGuest(u)).map(u=>[u,u.score?u.score.total:0]).sort((a,b)=>b[1]-a[1]).slice(0,6);const sMax=Math.max(1,...top.map(r=>r[1]));
  const topHtml=top.filter(r=>r[1]>0).map(([u,s],i)=>`<div class="r"><span>${i+1}. ${esc(u.name||u.email)}</span><div class="b" style="width:${s/sMax*100}%;background:var(--good)"></div><span>${Math.round(s)}</span></div>`).join("");

  /* ---------- render ---------- */
  const maint=!!(set.features&&set.features.maintenance),joinOpen=!(set.join&&set.join.requests===false);
  P.innerHTML=`
  <section class="card ad-hero"><div class="grow"><h2>${greet}, ${esc((me.name||"").split(" ")[0]||"admin")} 🙏</h2><p>${esc(dateEn)}${dateGu?` · ${esc(dateGu)}`:""}</p>
    <p>${todoN?`<b>${todoN} thing${todoN>1?"s":""}</b> waiting for you below.`:"Nothing is waiting for you. All caught up."}</p></div>
    <span class="ad-live ${live?"":"demo"}"><i></i>${live?"Live database":"Demo data"} · refreshed ${new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</span></section>
  ${od.length?`<div class="card box spc-od" style="cursor:pointer" data-go="comments"><b>⚠ ${od.length} comment${od.length>1?"s are":" is"} older than 24 hours.</b> Resolve ${od.length>1?"these":"it"} before newer comments →</div>`:""}
  <section class="card box"><h2>To do · બાકી કામ</h2><div class="ad-todo">${todo.map(([k,ic,n,l,hot])=>`<button data-go="${k}" class="${hot>1?"hot":n?"":"calm"}"><span class="ic" aria-hidden="true">${ic}</span><b>${n}</b><small>${l}</small></button>`).join("")}</div></section>
  <section class="card box"><h2>Quick actions</h2><div class="ad-qa">
    ${ADMIN?`<button data-qa="invite">✉️ New invite</button><button data-qa="pass">🎟️ New demo pass link</button><button data-qa="ann">📣 Announcement</button>
    <button data-qa="join" aria-pressed="${!joinOpen}">${joinOpen?"🚪 Ask to join: open":"🔒 Ask to join: closed"}</button><button data-qa="maint" aria-pressed="${maint}">${maint?"🔧 Maintenance: ON":"🔧 Maintenance: off"}</button>`:""}
    <button data-qa="csv">⬇ Members list (CSV)</button><button data-qa="site">🌐 Open the site</button><button data-qa="me">🙏 My Satsang</button><button data-qa="refresh">↻ Refresh</button></div></section>
  <div class="ad-kpis">${kpis.map(([g,l,v,s,d])=>`<div class="card ad-kpi" data-go="${g}" role="button" tabindex="0"><div class="v">${v}</div><div class="l">${l}</div>${spark(s)}<div class="d">${d}</div></div>`).join("")}</div>
  <div class="two">
    <section class="card box"><h2><span class="grow">Testers · ચકાસણી</span>${ADMIN&&testerPass?`<button class="btn ghost sm" id="tsw">${testerPass.revoked?"Switch testers on":"Switch testers off"}</button>`:""}</h2>
      ${testers.length?`<div class="tw"><table class="ad-t"><thead><tr><th>Login</th><th>Signed in</th><th class="ad-hide-s">Own page</th><th>Tracker</th><th>Comments</th><th class="ad-hide-s">Last seen</th><th></th></tr></thead><tbody>${testers.map(tRow).join("")}</tbody></table></div>
      <p class="small muted" style="margin:10px 0 0">${testers.filter(u=>u.last_seen).length} of ${testers.length} have signed in. Logins admin001 to admin010, passwords pass001 to pass010, at <a href="login.html" target="_blank">the sign-in page</a> → Password.</p>`:'<div class="ad-empty">No tester logins yet. Run supabase/testers.sql to add admin001 to admin010.</div>'}</section>
    <section class="card box"><h2>Getting set up</h2><div class="ad-setup"><div id="ring"></div><div class="ad-steps" id="steps"></div></div></section>
  </div>
  <section class="card box"><h2><span class="grow">Last 30 days</span><span class="small muted" style="text-transform:none;letter-spacing:0;font-weight:400">members active each day, and comments sent</span></h2><div class="ad-chart" id="ach"></div></section>
  <div class="ad-three">
    <section class="card box"><h2>Tracker · 30 days</h2><div class="ad-hbar">${kindHtml||'<div class="ad-empty">No tracker entries yet. They appear when members log puja, mala, Vachanamrut and so on in My Satsang.</div>'}</div></section>
    <section class="card box"><h2>Most feedback</h2><div class="ad-hbar">${pageHtml||'<div class="ad-empty">No comments yet. Members leave them with the Contribute button on any page.</div>'}</div></section>
    <section class="card box"><h2>Score leaders</h2><div class="ad-hbar">${topHtml||'<div class="ad-empty">Scores grow as members use the tracker.</div>'}</div></section>
  </div>
  <div class="two">
    <section class="card box"><h2><span class="grow">Needs your review</span><button class="btn ghost sm" data-go="queue">Open queue</button></h2><div id="att">${pend.length?pend.slice(0,5).map(x=>qrow(x)).join(""):'<div class="ad-empty">No edits or uploads waiting. 🙏</div>'}</div>
      ${ready.length?`<h2 style="margin-top:16px"><span class="grow">Waiting to join</span><button class="btn ghost sm" data-go="joins">Open</button></h2>${ready.slice(0,5).map(u=>`<div class="small" style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${esc(u.name||u.email)}</b> <span class="muted">${esc(u.email||"")} · asked ${when(u.created_at)}</span></div>`).join("")}`:""}</section>
    <section class="card box"><h2>Latest activity</h2><div class="ad-feed">${feed||'<div class="ad-empty">Nothing logged yet.</div>'}</div><button class="btn ghost sm" data-go="audit" style="margin-top:8px">Full activity log</button></section>
  </div>
  <section class="card box"><h2>Site health</h2><div class="ad-health">
    <div><b>${live?"🟢 Live":"🟡 Demo"}</b>${live?"Supabase, Mumbai":"Data stays in this browser"}</div>
    <div><b id="ping">…</b>Database response</div>
    <div><b id="anon">…</b>Guest sign-ins</div>
    <div><b>${D.u.length}</b>Accounts (${people.length} members, ${guests.length} guests)</div>
    <div><b>${D.a.length}</b>Tracker entries (1 year)</div>
    <div><b>${D.aud.length}</b>Log entries kept</div>
    <div><b>${maint?"🔧 On":"Off"}</b>Maintenance mode</div>
    <div><b>${set.features&&set.features.gate?"Members only":"Open to all"}</b>Who can view the site</div></div></section>`;

  /* wire */
  P.querySelectorAll("[data-go]").forEach(b=>{const f=()=>go(b.dataset.go);b.addEventListener("click",f);b.addEventListener("keydown",e=>{if(e.key==="Enter")f()})});
  wireRows(P.querySelector("#att"),()=>{nav();window.SPCDash(X)});
  P.querySelectorAll("[data-tc]").forEach(b=>b.onclick=()=>{const u=D.users[b.dataset.tc]||{};const items=D.c.filter(c=>c.user_id===b.dataset.tc).sort((a,b)=>a.created_at<b.created_at?1:-1);
    dlg("From "+(u.name||u.email),items.map(c=>`<div style="border-bottom:1px solid var(--line);padding:8px 0"><div class="small muted">${esc(c.kind)} on <a href="${esc(pageUrl(c.page))}" target="_blank" rel="noopener">${esc(c.page)}</a> · ${when(c.created_at)} · ${esc(c.status)}</div><div style="white-space:pre-wrap">${esc(c.body||c.title||"")}</div></div>`).join(""),[["Open comment queue","btn",async()=>{go("comments");return true}]])});
  const tsw=P.querySelector("#tsw");if(tsw)tsw.onclick=async()=>{
    if(!testerPass.revoked){if(!confirm("Switch off all 10 tester logins? They are signed out and can't sign in until you switch them on again."))return;await S.revokePass("PASS-TESTERS");testerPass.revoked=true;toast("Testers switched off")}
    else{if(!S.unrevokePass){toast("Switch them on in Demo pass links");return go("passes")}await S.unrevokePass("PASS-TESTERS");testerPass.revoked=false;toast("Testers switched on")}
    window.SPCDash(X)};

  /* setup ring + steps */
  const drawSetup=()=>{const n=steps.filter(s=>s.ok).length,pct=n/steps.length,R=38,C=2*Math.PI*R;
    P.querySelector("#ring").innerHTML=`<svg class="ad-ring" viewBox="0 0 92 92" role="img" aria-label="${n} of ${steps.length} done"><circle cx="46" cy="46" r="${R}" fill="none" stroke="var(--line)" stroke-width="9"/><circle cx="46" cy="46" r="${R}" fill="none" stroke="var(--good)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C*pct} ${C}" transform="rotate(-90 46 46)"/><text x="46" y="53" text-anchor="middle">${n}/${steps.length}</text></svg><p>${n===steps.length?"All set up. 🙏":`<b>${steps.length-n} step${steps.length-n>1?"s":""} left.</b> Done steps fold away; the ones with a button you tick yourself.`}</p>`;
    P.querySelector("#steps").innerHTML=steps.map(s=>`<div class="${s.ok?"done":""}"><span class="${s.ok?"ok":"no"}">${s.ok?"✓":s.ok===null?"…":"○"}</span><div><span>${esc(s.t)}</span><small>${esc(s.d)}</small></div>
      ${!s.auto&&ADMIN?`<button class="btn ghost sm" data-tick="${s.k}">${s.ok?"Undo":"Mark done"}</button>`:s.go&&!s.ok?`<button class="btn ghost sm" data-go2="${s.go}">Open</button>`:"<span></span>"}</div>`).join("");
    P.querySelectorAll("[data-go2]").forEach(b=>b.onclick=()=>go(b.dataset.go2));
    P.querySelectorAll("[data-tick]").forEach(b=>b.onclick=async()=>{const k=b.dataset.tick,v=Object.assign({},setup);v[k]=!v[k];try{await S.setSetting("setup",v);setup[k]=v[k];set.setup=v;steps.find(s=>s.k===k).ok=!!v[k];drawSetup()}catch(e){toast(e.message)}})};
  drawSetup();

  /* chart: active members per day + new comments */
  (()=>{const A=seriesActive(d30),Cm=seriesCount(D.c,"created_at",d30),mx=Math.max(3,...A,...Cm),W=720,H=190,pl=28,ih=H-36,bw=(W-pl-6)/30;
    const y=v=>8+ih-v/mx*ih;let bars="",line="";
    A.forEach((v,i)=>{if(v)bars+=`<rect x="${pl+i*bw+bw*.18}" y="${y(v)}" width="${bw*.64}" height="${ih+8-y(v)}" rx="3" fill="var(--saffron)"><title>${d30[i]}: ${v} member${v>1?"s":""} active</title></rect>`});
    line=Cm.map((v,i)=>`${(pl+i*bw+bw/2).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    P.querySelector("#ach").innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Members active per day"><line class="gl" x1="${pl}" x2="${W}" y1="${8+ih}" y2="${8+ih}"/><line class="gl" x1="${pl}" x2="${W}" y1="${8+ih/2}" y2="${8+ih/2}" stroke-dasharray="3 4"/><line class="gl" x1="${pl}" x2="${W}" y1="8" y2="8"/>
      <text class="ax" x="${pl-5}" y="12" text-anchor="end">${mx}</text><text class="ax" x="${pl-5}" y="${12+ih}" text-anchor="end">0</text>${bars}
      <polyline points="${line}" fill="none" stroke="var(--peacock)" stroke-width="2"/>${Cm.map((v,i)=>v?`<circle cx="${pl+i*bw+bw/2}" cy="${y(v)}" r="3" fill="var(--peacock)"><title>${d30[i]}: ${v} comment${v>1?"s":""} or items</title></circle>`:"").join("")}
      ${d30.map((d,i)=>i%6===0||i===29?`<text class="ax" x="${pl+i*bw+bw/2}" y="${H-8}" text-anchor="middle">${i===29?"Today":new Date(d+"T12:00").toLocaleDateString(undefined,{day:"numeric",month:"short"})}</text>`:"").join("")}</svg>
      <div class="legend"><span><i style="background:var(--saffron)"></i>Members active</span><span><i style="background:var(--peacock)"></i>Comments and items sent</span>${sum(A)+sum(Cm)?"":`<span class="muted">No activity in the last 30 days yet.</span>`}</div>`})();

  /* live checks: database ping and guest sign-ins */
  (async()=>{const t0=performance.now();try{await (S.ping?S.ping():S.getSettings());const ms=Math.round(performance.now()-t0);P.querySelector("#ping").textContent=live?ms+" ms":"—"}catch(e){P.querySelector("#ping").textContent="⚠ error"}
    const st=steps.find(s=>s.k==="guest"),cfg=window.SPC_CONFIG||{};
    if(!live){st.ok=true;st.d="Demo mode: always on.";P.querySelector("#anon").textContent="Demo";drawSetup();return}
    try{const r=await fetch(cfg.supabaseUrl.replace(/\/$/,"")+"/auth/v1/settings",{headers:{apikey:cfg.supabaseAnonKey}});const j=await r.json();st.ok=!!(j.external&&j.external.anonymous_users);
      P.querySelector("#anon").textContent=st.ok?"✓ On":"Off";const sm=steps.find(s=>s.k==="sms");if(j.external&&j.external.phone&&!sm.ok){sm.ok=true;sm.d="Phone sign-in is on in Supabase."}}
    catch(e){st.ok=false;P.querySelector("#anon").textContent="?"}
    drawSetup()})();

  /* quick actions */
  const q=k=>P.querySelector(`[data-qa="${k}"]`);
  const shareBox=(label,text)=>`<div class="ad-share"><span class="code">${esc(label)}</span><button class="btn sm" type="button" data-copy>Copy</button><a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">WhatsApp</a></div><textarea class="in" rows="3" readonly>${esc(text)}</textarea>`;
  const wireCopy=()=>{const b=document.querySelector("#dlg [data-copy]");if(b)b.onclick=()=>{navigator.clipboard.writeText(document.querySelector("#dlg textarea[readonly]").value).then(()=>toast("Copied"))}};
  if(q("invite"))q("invite").onclick=()=>dlg("New invite",`<label class="field">Email (optional)<input name="email" type="email" placeholder="name@example.com"></label>
      <label class="field">Role<select name="role"><option value="member">Member</option><option value="moderator">Moderator</option><option value="resolver">Comment resolver</option><option value="admin">Admin</option></select></label>
      <label class="field">Valid for (days)<input name="days" type="number" min="1" max="365" value="14"></label><div id="ires"></div>`,
    [["Make invite","btn",async f=>{const inv=await S.createInvite({email:f.email.value,role:f.role.value,days:+f.days.value||null,note:""});D.inv.unshift(inv);
      const link=new URL("login.html?invite="+encodeURIComponent(inv.code),SPC.BASE||location.href).href;
      document.getElementById("ires").innerHTML=shareBox(inv.code,`Jay Swaminarayan! You're invited to the Shri Swaminarayan satsang site. Join here: ${link} (invite code ${inv.code})`);wireCopy();toast("Invite made");return false}]]);
  if(q("pass"))q("pass").onclick=()=>dlg("New demo pass link",`<label class="field">Who is it for (label)<input name="label" maxlength="120" placeholder="e.g. Sabha friends, December"></label>
      <div class="row"><label class="field">Valid for (days)<input name="days" type="number" min="1" max="365" value="7"></label><label class="field">Most people<input name="max" type="number" min="1" max="1000" placeholder="no limit"></label></div><div id="pres"></div>`,
    [["Make link","btn",async f=>{const p=await S.createPass({label:f.label.value,days:+f.days.value||null,max:+f.max.value||null});(D.ps=D.ps||[]).unshift(p);
      const link=new URL("login.html?pass="+encodeURIComponent(p.code),SPC.BASE||location.href).href;
      document.getElementById("pres").innerHTML=shareBox(p.code,`Jay Swaminarayan! Have a look at the Shri Swaminarayan satsang site, no sign-up needed: ${link}`);wireCopy();toast("Link made");return false}]]);
  if(q("ann"))q("ann").onclick=()=>{const a=Object.assign({text:"",tone:"info",on:false},set.announcement);dlg("Announcement banner",`<label class="field">Message at the top of every page<input name="text" maxlength="240" value="${esc(a.text)}" placeholder="e.g. Jay Swaminarayan! Ekadashi on Friday."></label>
      <label class="field">Colour<select name="tone">${[["info","Peacock"],["warn","Saffron"],["good","Green"]].map(([v,l])=>`<option value="${v}" ${a.tone===v?"selected":""}>${l}</option>`).join("")}</select></label><label class="row small"><input type="checkbox" class="sw" name="on" ${a.on?"checked":""}> Show it</label>`,
    [["Save","btn",async f=>{const v={text:f.text.value.trim(),tone:f.tone.value,on:f.on.checked};await S.setSetting("announcement",v);set.announcement=v;toast("Banner saved");window.SPCDash(X);return true}]])};
  if(q("join"))q("join").onclick=async()=>{const v=Object.assign({},set.join,{requests:!joinOpen});await S.setSetting("join",v);set.join=v;toast(v.requests?"Anyone can ask to join":"Joining needs an invite now");window.SPCDash(X)};
  if(q("maint"))q("maint").onclick=async()=>{if(!maint&&!confirm("Turn on maintenance mode? Everyone except admins will see a 'back soon' screen."))return;const v=Object.assign({},set.features,{maintenance:!maint});await S.setSetting("features",v);set.features=v;toast(v.maintenance?"Maintenance mode on":"Site open again");window.SPCDash(X)};
  q("csv").onclick=()=>{const cols=["name","email","role","status","email_verified","phone_verified","created_at","last_seen","pass_code"];const qv=v=>{v=v==null?"":String(v);return/[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
    const txt=[cols.join(","),...D.u.map(u=>cols.map(c=>qv(u[c])).join(","))].join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/csv"}));a.download="members-"+t+".csv";a.click()};
  q("site").onclick=()=>window.open("./","_blank");q("me").onclick=()=>location.href="me.html";q("refresh").onclick=()=>document.getElementById("reload").click();
};
})();
