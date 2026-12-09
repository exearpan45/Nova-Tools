"use strict";
const $ = selector => document.querySelector(selector);
const htmlPolicy = window.trustedTypes ? window.trustedTypes.createPolicy("nova", { createHTML: value => value }) : null;
function setHTML(element, markup) {
  if (!element) throw new Error("A required dashboard container is missing.");
  element.innerHTML = htmlPolicy ? htmlPolicy.createHTML(markup) : markup;
}
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const state = {
  page:"overview", query:"", filter:"all", tools:[], catalogLoaded:false,
  catalogLoading:false, catalogError:"", catalogFetchedAt:"",
  ratingSlug:"", ratingStats:{}, ratingLoading:false, ratingError:"", toolSaving:false
};
const navNames = {
  overview:"Overview", tools:"Tool Management", analytics:"Analytics",
  ratings:"Ratings Center", inbox:"Feedback & Inbox", cms:"Content Management",
  seo:"SEO Center", health:"System Health", settings:"Website Settings",
  security:"Security & Audit"
};
function toast(message, type) {
  const region=$("#toasts"); if(!region) return;
  const item=document.createElement("div");
  item.className="toast"+(type==="error"?" toast-error":"");
  item.setAttribute("role","status"); item.textContent=message; region.append(item);
  window.setTimeout(()=>item.remove(),3600);
}
function button(label, action, primary) {
  return '<button type="button" class="btn'+(primary?' primary':'')+'" data-action="'+escapeHTML(action)+'">'+escapeHTML(label)+'</button>';
}
function pageHead(title, description, actions) {
  return '<div class="page-head"><div><div class="eyebrow">NOVA / CONTROL CENTER</div><h1>'+escapeHTML(title)+'</h1><p>'+escapeHTML(description)+'</p></div><div class="actions">'+(actions||"")+'</div></div>';
}
function stat(label, value, note, icon) {
  return '<article class="card stat-card"><div class="stat-top"><span>'+escapeHTML(label)+'</span><span class="stat-icon">'+escapeHTML(icon)+'</span></div><div class="stat-value">'+escapeHTML(value)+'</div><div class="stat-foot">'+escapeHTML(note)+'</div></article>';
}
function statusRow(label, value, tone) {
  return '<div class="health-row"><span>'+escapeHTML(label)+'</span><span class="status '+(tone||'')+'">'+escapeHTML(value)+'</span></div>';
}
function infoCard(title, eyebrow, body) {
  return '<article class="card"><div class="card-head"><div><h3>'+escapeHTML(title)+'</h3><p>'+escapeHTML(eyebrow)+'</p></div></div>'+body+'</article>';
}
function overview() {
  const count=state.catalogLoaded?String(state.tools.length):"—";
  const source=state.catalogLoaded?"Live GitHub inventory":"Waiting for catalog";
  return pageHead("Your workspace","A clear view of the NOVA Control Center. Only verified live data is shown.",button(state.catalogLoading?"Refreshing…":"Refresh catalog","refresh-catalog",true))+
    '<div class="grid stats">'+
      stat("Live tools",count,state.catalogLoaded?"Read-only production inventory":"Catalog has not loaded","▦")+
      stat("Catalog connection",state.catalogLoaded?"Connected":state.catalogError?"Unavailable":"Checking",source,"↗")+
      stat("Analytics","Not connected","No visitor metrics are being reported","◉")+
      stat("Inbox & content","Not connected","No sample messages or drafts shown","✉")+
    '</div><div class="grid split">'+
      infoCard("Production connection","READ ONLY",statusRow("NOVA Tools catalog",state.catalogLoaded?"Connected":state.catalogError?"Unavailable":"Checking",state.catalogLoaded?"":"warn")+statusRow("Production website","nova-tools-dun.vercel.app","")+statusRow("Ratings API","Available on demand","")+statusRow("Analytics / inbox / CMS","Not integrated","warn"))+
      infoCard("Workspace boundaries","PREVIEW ENVIRONMENT",'<p class="body-copy">This dashboard runs as a Vercel Preview. The live tool inventory can be viewed, and public rating aggregates can be looked up. Publishing, visitor analytics, private messages, global settings and production writes are intentionally unavailable.</p><div class="mini-list"><div class="mini-item"><span>Production site</span><span class="tag green">Protected</span></div><div class="mini-item"><span>Admin workspace</span><span class="tag">Preview</span></div><div class="mini-item"><span>Unconnected modules</span><span class="tag amber">Clearly marked</span></div></div>')+
    '</div>';
}
function toolsPage() {
  const query=state.query.trim().toLowerCase();
  const rows=state.tools.filter(tool=>{
    const haystack=[tool.name,tool.slug,tool.category,tool.status,tool.suite,tool.implementationFile,tool.adminStatus].join(" ").toLowerCase();
    const matches=haystack.includes(query);
    const status=String(tool.status||"").toLowerCase();
    const filtered=state.filter==="all" ||
      (state.filter==="verified"&&status.includes("verified")) ||
      (state.filter==="audit"&&/audit|review|pending/.test(status)) ||
      (state.filter==="bug"&&/bug|block|fail|error/.test(status));
    return matches&&filtered;
  });
  const body=state.catalogLoading?'<div class="empty"><b>Loading live catalog…</b><span>Fetching production inventory and saved admin settings.</span></div>':
    state.catalogError?'<div class="empty error-state"><b>Catalog unavailable</b><span>'+escapeHTML(state.catalogError)+'</span><button class="btn" data-action="refresh-catalog">Try again</button></div>':
    !rows.length?'<div class="empty"><b>No matching tools</b><span>Try another search or status filter.</span></div>':
    '<div class="table-wrap"><table><thead><tr><th>Tool</th><th>Category</th><th>Suite</th><th>Audit status</th><th>Admin status</th><th>Visibility</th><th>Featured</th><th>Actions</th></tr></thead><tbody>'+
    rows.map(tool=>'<tr><td><div class="tool-name"><span class="tool-icon">✧</span><div><b>'+escapeHTML(tool.name)+'</b><small>/tools/'+escapeHTML(tool.slug)+'</small></div></div></td><td>'+escapeHTML(tool.category)+'</td><td>'+escapeHTML(tool.suite)+'</td><td><span class="tag '+(/verified/i.test(tool.status)?"green":/bug|block|fail|error/i.test(tool.status)?"red":"amber")+'">'+escapeHTML(tool.status)+'</span></td><td><span class="tag '+(tool.adminStatus==="active"?"green":tool.adminStatus==="disabled"?"amber":"red")+'">'+escapeHTML(tool.adminStatus||"active")+'</span></td><td>'+((tool.adminVisible??true)?"Visible":"Hidden")+'</td><td>'+(tool.featured?"Yes":"No")+'</td><td><button class="btn" type="button" data-action="edit-tool" data-slug="'+escapeHTML(tool.slug)+'">Manage</button></td></tr>').join("")+
    '</tbody></table></div>';
  return pageHead("Tool management","Manage NOVA tool availability, visibility and featured placement. Changes are saved to the admin database; source code and public publishing remain separate.",button(state.catalogLoading?"Refreshing…":"Refresh catalog","refresh-catalog",true))+
    '<div class="toolbar"><input class="search" id="toolSearch" type="search" aria-label="Search tools" placeholder="Search by name, category or status…" value="'+escapeHTML(state.query)+'"><select class="select" id="toolFilter" aria-label="Filter tool audit status"><option value="all" '+(state.filter==="all"?"selected":"")+'>All audit statuses</option><option value="verified" '+(state.filter==="verified"?"selected":"")+'>Verified</option><option value="audit" '+(state.filter==="audit"?"selected":"")+'>Needs review</option><option value="bug" '+(state.filter==="bug"?"selected":"")+'>Bug / blocked</option></select><span class="tag">'+(state.catalogLoaded?rows.length+" of "+state.tools.length+" tools":"Live data pending")+'</span></div>'+
    '<section class="card table-card">'+body+'<div class="table-meta">Sources: GitHub main inventory + Supabase admin overrides'+(state.catalogFetchedAt?" · Updated "+escapeHTML(new Date(state.catalogFetchedAt).toLocaleString()):"")+'</div></section>';
}
function ratingsPage() {
  const selected=state.tools.find(tool=>tool.slug===state.ratingSlug)||state.tools[0];
  const stats=selected?state.ratingStats[selected.slug]:null;
  const selector=state.tools.map(tool=>'<option value="'+escapeHTML(tool.slug)+'" '+(selected&&tool.slug===selected.slug?"selected":"")+'>'+escapeHTML(tool.name)+'</option>').join("");
  let result="";
  if(state.ratingLoading) result='<div class="empty"><b>Loading rating summary…</b><span>Fetching the selected tool’s public aggregate.</span></div>';
  else if(state.ratingError) result='<div class="empty error-state"><b>Ratings temporarily unavailable</b><span>'+escapeHTML(state.ratingError)+'</span><button class="btn" data-action="refresh-rating">Retry</button></div>';
  else if(stats) result='<div class="grid stats rating-stats">'+stat("Average rating",Number(stats.average||0).toFixed(2)+" / 5","Public aggregate","☆")+stat("Total votes",String(stats.count||0),"Public aggregate count","▣")+stat("Selected tool",selected.name,"Current lookup","◉")+'</div>';
  else result='<div class="empty"><b>No rating lookup yet</b><span>Select a tool and refresh to retrieve its public aggregate.</span></div>';
  return pageHead("Ratings center","Look up public rating totals one tool at a time. No votes or individual voter details are exposed.",button(state.ratingLoading?"Loading…":"Refresh selected","refresh-rating",true))+
    '<section class="card"><div class="field"><label for="ratingTool">Choose a NOVA tool</label><select class="select" id="ratingTool" '+(!state.tools.length?"disabled":"")+'>'+selector+'</select></div>'+(!state.tools.length?'<div class="empty"><b>Catalog required</b><span>Load the live tool catalog first.</span></div>':result)+'<p class="stat-foot">Each lookup is a read-only request to the existing public ratings endpoint. Data is not cached as a private voter record.</p></section>';
}
function unavailablePage(key) {
  const config={
    analytics:["Analytics","Connect a privacy-respecting analytics provider before displaying visitor counts, traffic charts or engagement metrics.","Visitor analytics"],
    inbox:["Feedback & Inbox","The private contact-message service is not connected to this workspace. No fake tickets or visitor messages are displayed.","Private messages"],
    cms:["Content management","Content storage, draft versioning, preview and publishing APIs are not connected. Publishing controls remain disabled.","Content publishing"],
    seo:["SEO center","Search Console and live crawler integrations are not connected to this dashboard. No invented audit scores or crawl results are shown.","Search performance"],
    health:["System health","Only the admin app and catalog requests can be observed here. Provider-level monitoring is not connected.","Service monitoring"],
    settings:["Website settings","Global production settings are intentionally not editable from this Preview dashboard.","Production configuration"],
    security:["Security & audit","The current owner session is authenticated. A durable append-only audit event service is not connected, so no fabricated audit history is shown.","Owner access"]
  }[key];
  const action=key==="health"?button("Retry catalog check","refresh-catalog",true):"";
  return pageHead(config[0],config[1],action)+
    '<section class="card unavailable-card"><div class="unavailable-icon">◇</div><span class="tag amber">INTEGRATION NOT CONNECTED</span><h2>'+escapeHTML(config[2])+'</h2><p class="body-copy">This section is visible for navigation, but it will stay read-only until its real data source and server-side permissions are implemented and tested.</p><div class="health-row"><span>Data integrity</span><span class="status">No placeholder data</span></div><div class="health-row"><span>Production writes</span><span class="status warn">Disabled</span></div></section>';
}
const renderers={
  overview,tools:toolsPage,ratings:ratingsPage,
  analytics:()=>unavailablePage("analytics"),inbox:()=>unavailablePage("inbox"),
  cms:()=>unavailablePage("cms"),seo:()=>unavailablePage("seo"),
  health:()=>unavailablePage("health"),settings:()=>unavailablePage("settings"),
  security:()=>unavailablePage("security")
};
function render() {
  const content=$("#content");
  if(!content) return;
  const page=renderers[state.page]?state.page:"overview";
  state.page=page;
  $("#crumbCurrent").textContent=navNames[page];
  try {
    setHTML(content,renderers[page]());
  } catch(error) {
    console.error("[NOVA Control Center] Render error",error);
    setHTML(content,'<section class="card error-state"><h2>This section could not be displayed</h2><p class="body-copy">A display error occurred. Other dashboard sections remain available.</p><button class="btn" data-action="retry-render">Retry section</button></section>');
    toast("A dashboard section failed to render. Please retry.", "error");
  }
  document.querySelectorAll(".nav-item[data-page]").forEach(item=>item.classList.toggle("active",item.dataset.page===page));
  $("#sidebar").classList.remove("open");
}
function go(page) {
  if(!renderers[page]) return;
  state.page=page;
  if(page!=="tools"&&page!=="inbox"){state.query="";state.filter="all";}
  render();
  if(page==="tools"&&!state.catalogLoaded&&!state.catalogLoading) loadLiveCatalog();
  if(page==="ratings"&&!state.tools.length&&!state.catalogLoading) loadLiveCatalog();
  else if(page==="ratings"&&state.tools.length){const selected=state.tools.find(tool=>tool.slug===state.ratingSlug)||state.tools[0];if(selected&&!state.ratingStats[selected.slug]&&!state.ratingLoading) loadRating(selected.slug);}
}
async function apiGet(path) {
  const response=await fetch(path,{method:"GET",credentials:"same-origin",headers:{"Accept":"application/json","Cache-Control":"no-store"}});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(payload?.error?.message||"The request could not be completed.");
  return payload.data||{};
}
async function loadLiveCatalog() {
  if(state.catalogLoading) return;
  state.catalogLoading=true; state.catalogError="";
  if(state.page==="tools"||state.page==="overview") render();
  try {
    const data=await apiGet("/api/admin/v1/data/catalog");
    if(!Array.isArray(data.tools)) throw new Error("The live catalog response had an unexpected format.");
    state.tools=data.tools.filter(tool=>tool&&typeof tool==="object"&&typeof tool.slug==="string");
    state.catalogLoaded=true; state.catalogFetchedAt=data.fetchedAt||"";
    if(!state.ratingSlug&&state.tools.length) state.ratingSlug=state.tools[0].slug;
  } catch(error) {
    state.catalogError=error.message||"The live catalog is unavailable.";
    state.catalogLoaded=false;
  } finally {
    state.catalogLoading=false;
    render();
    if(state.catalogError) toast(state.catalogError,"error");
    else if(state.page==="ratings"&&state.ratingSlug&&!state.ratingStats[state.ratingSlug]) loadRating(state.ratingSlug);
  }
}
async function apiSend(path,method,body) {
  const response=await fetch(path,{method,credentials:"same-origin",headers:{"Accept":"application/json","Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify(body)});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(payload?.error?.message||"The request could not be completed.");
  return payload.data||{};
}
function editTool(slug) {
  const tool=state.tools.find(item=>item.slug===slug);
  if(!tool) return;
  const status=tool.adminStatus||"active";
  modal("Manage "+tool.name,
    '<p class="body-copy">These settings are stored in NOVA’s admin database. They do not change tool source code or publish a new production build.</p>'+
    '<div class="field"><label for="toolAdminStatus">Availability</label><select class="select" id="toolAdminStatus"><option value="active" '+(status==="active"?"selected":"")+'>Active</option><option value="disabled" '+(status==="disabled"?"selected":"")+'>Disabled</option><option value="archived" '+(status==="archived"?"selected":"")+'>Archived</option></select></div>'+
    '<label class="check-row"><input id="toolAdminVisible" type="checkbox" '+((tool.adminVisible??true)?"checked":"")+'> Show in public catalog (saved setting)</label>'+
    '<label class="check-row"><input id="toolAdminFeatured" type="checkbox" '+(tool.featured?"checked":"")+'> Mark as featured</label>'+
    '<div class="actions"><button class="btn" type="button" data-action="close-modal">Cancel</button><button class="btn primary" type="button" data-action="save-tool" data-slug="'+escapeHTML(tool.slug)+'">Save settings</button></div>'
  );
}
async function saveToolOverride(slug) {
  const action=document.querySelector('[data-action="save-tool"]');
  if(!action||state.toolSaving) return;
  state.toolSaving=true; action.disabled=true; action.textContent="Saving…";
  try {
    const data=await apiSend("/api/admin/v1/data/tool","PATCH",{
      slug,
      status:$("#toolAdminStatus").value,
      isVisible:$("#toolAdminVisible").checked,
      featured:$("#toolAdminFeatured").checked
    });
    $("#modal").close();
    toast(data.auditLogged===false?"Tool settings saved; audit event could not be recorded.":"Tool settings saved to NOVA admin database.","success");
    await loadLiveCatalog();
  } catch(error) {
    toast(error.message||"Tool settings could not be saved.","error");
    action.disabled=false; action.textContent="Save settings";
  } finally {
    state.toolSaving=false;
  }
}
async function loadRating(slug) {
  if(!slug) return;
  state.ratingSlug=slug; state.ratingLoading=true; state.ratingError="";
  render();
  try {
    const data=await apiGet("/api/admin/v1/data/rating?slug="+encodeURIComponent(slug));
    const average=Number(data.average), count=Number(data.count);
    if(!Number.isFinite(average)||!Number.isFinite(count)) throw new Error("The ratings response was invalid.");
    state.ratingStats[slug]={average,count,fetchedAt:data.fetchedAt||""};
  } catch(error) {
    state.ratingError=error.message||"Rating data is unavailable.";
  } finally {
    state.ratingLoading=false;
    if(state.page==="ratings") render();
    if(state.ratingError) toast(state.ratingError,"error");
  }
}
function modal(title,body) {
  const dialog=$("#modal");
  if(!dialog||typeof dialog.showModal!=="function"){toast("This browser does not support the dialog window.");return;}
  setHTML($("#modalBody"),"<h2>"+escapeHTML(title)+"</h2>"+body);
  dialog.showModal();
}
document.addEventListener("click",event=>{
  const nav=event.target.closest("[data-page]");
  if(nav){go(nav.dataset.page);return;}
  const action=event.target.closest("[data-action]");
  if(!action)return;
  switch(action.dataset.action){
    case "refresh-catalog": loadLiveCatalog(); break;
    case "refresh-rating": if(state.ratingSlug) loadRating(state.ratingSlug); break;
    case "edit-tool": editTool(action.dataset.slug); break;
    case "save-tool": saveToolOverride(action.dataset.slug); break;
    case "close-modal": $("#modal").close(); break;
    case "retry-render": render(); break;
    default: break;
  }
});
document.addEventListener("input",event=>{
  if(event.target.id==="toolSearch"){
    state.query=event.target.value;
    const position=event.target.selectionStart;
    render();
    const input=$("#toolSearch");
    if(input){input.focus();input.setSelectionRange(position,position);}
  }
});
document.addEventListener("change",event=>{
  if(event.target.id==="toolFilter"){state.filter=event.target.value;render();}
  if(event.target.id==="ratingTool") loadRating(event.target.value);
});
$("#menuToggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
$("#bannerClose").addEventListener("click",()=>$("#workspaceBanner")?.remove());
$("#searchOpen").addEventListener("click",()=>{
  modal("Quick navigation",'<div class="field"><label for="quickNav">Choose a section</label><select id="quickNav">'+Object.entries(navNames).map(([key,value])=>'<option value="'+key+'">'+escapeHTML(value)+'</option>').join("")+'</select></div><button class="btn primary" type="button" id="quickNavGo">Open section</button>');
  $("#quickNavGo").addEventListener("click",()=>{const page=$("#quickNav").value;$("#modal").close();go(page);});
});
$("#helpBtn").addEventListener("click",()=>modal("About NOVA Control Center",'<p class="body-copy">This is the isolated owner Preview workspace. Live catalog and public rating lookups are read-only. Other modules are clearly marked until their real integrations are ready.</p>'));
const authGate=$("#authGate"), adminApp=$("#adminApp");
function authMessage(message,type) {
  const element=$("#authStatus");
  element.textContent=message||"";
  element.className="auth-status"+(type?" "+type:"");
}
function authHeading(title,description) {
  $("#authTitle").textContent=title; $("#authDescription").textContent=description;
}
function authForm(markup) {
  setHTML($("#authFormArea"),markup);
}
async function authRequest(path,body) {
  const response=await fetch("/api/admin/v1/auth/"+path,{
    method:body?"POST":"GET",credentials:"same-origin",
    headers:body?{"Content-Type":"application/json"}:undefined,
    body:body?JSON.stringify(body):undefined
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){
    const error=new Error(payload?.error?.message||"Authentication request failed.");
    error.status=response.status; error.code=payload?.error?.code||"AUTH_ERROR";
    throw error;
  }
  return payload.data||{};
}
function showLogin() {
  authHeading("Owner sign in","Use the approved owner email and password to access the workspace.");
  authForm('<form class="auth-form" id="ownerLoginForm"><div class="field"><label for="ownerLoginEmail">Owner email</label><input id="ownerLoginEmail" name="email" type="email" autocomplete="username" maxlength="254" required></div><div class="field"><label for="ownerLoginPassword">Password</label><input id="ownerLoginPassword" name="password" type="password" autocomplete="current-password" maxlength="1024" required></div><button class="btn primary" type="submit">Sign in to Control Center</button></form>');
  $("#ownerLoginForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const form=event.currentTarget, submit=form.querySelector("button[type=submit]");
    submit.disabled=true; authMessage("Verifying owner credentials…");
    try {
      const result=await authRequest("sign-in",{email:$("#ownerLoginEmail").value,password:$("#ownerLoginPassword").value});
      $("#ownerLoginPassword").value="";
      if(!result.authenticated) throw new Error("Owner sign-in did not complete.");
      await openOwnerWorkspace(result.user);
    } catch(error) {
      authMessage(error.message,"error"); submit.disabled=false;
    }
  });
}
async function openOwnerWorkspace(user) {
  authGate.hidden=true;
  adminApp.hidden=false;
  const owner=$("#ownerEmail");
  if(owner) owner.textContent=user?.email||"Authenticated owner";
  render();
  // Paint the shell immediately; fetch live catalog after the first frame.
  window.requestAnimationFrame(()=>loadLiveCatalog());
}
async function bootOwnerAuth() {
  authHeading("Checking secure session…","Verifying your owner session with the server.");
  authMessage("");
  try {
    const session=await authRequest("session");
    if(session.authenticated){await openOwnerWorkspace(session.user);return;}
    showLogin();
  } catch(error) {
    if(error.status===401){showLogin();return;}
    authHeading("Owner authentication unavailable","The secure sign-in service is temporarily unavailable.");
    authForm("");
    authMessage(error.message+" The workspace remains locked.","error");
  }
}
$("#signOutBtn").addEventListener("click",async()=>{
  const button=$("#signOutBtn"); button.disabled=true;
  try { await authRequest("sign-out",{}); }
  catch(error) { toast("Sign-out request could not be confirmed. Please reload and check the session.","error"); button.disabled=false; return; }
  adminApp.hidden=true; authGate.hidden=false; button.disabled=false;
  showLogin(); authMessage("You have been signed out.","success");
});
window.addEventListener("error",event=>{
  console.error("[NOVA Control Center] Unhandled error",event.error||event.message);
  toast("A dashboard error occurred. Try reloading this section.","error");
});
window.addEventListener("unhandledrejection",event=>{
  console.error("[NOVA Control Center] Unhandled request error",event.reason);
  toast("A request failed. Check the connection and retry.","error");
});
bootOwnerAuth();
