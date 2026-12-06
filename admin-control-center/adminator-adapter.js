(() => {
"use strict";
const frame=document.getElementById("adminatorFrame");
const gate=document.getElementById("gate");
const message=document.getElementById("gateMessage");
const api=async(path,options={})=>{
 const response=await fetch(path,{credentials:"same-origin",cache:"no-store",...options,headers:{Accept:"application/json",...(options.headers||{})}});
 const payload=await response.json().catch(()=>({}));
 if(!response.ok) throw new Error(payload?.error?.message||"Request failed ("+response.status+").");
 return payload.data||{};
};
const say=text=>{if(message)message.textContent=text;};
const showError=text=>{say(text);gate.hidden=false;};
const session=async()=>{
 try{
  const data=await api("/api/admin/v1/auth/session");
  if(!data.authenticated){window.location.replace("/control-center/");return false;}
  return data.user||{};
 }catch(error){
  if(/401|unauthenticated|session/i.test(error.message)){window.location.replace("/control-center/");return false;}
  showError(error.message+" The workspace remains locked.");return false;
 }
};
const node=(doc,tag,cls,text)=>{
 const el=doc.createElement(tag);
 if(cls)el.className=cls;
 if(text!==undefined)el.textContent=String(text);
 return el;
};
const append=(parent,child)=>{parent.appendChild(child);return child;};
const makeCard=(doc,label,value,note,accent)=>{
 const card=node(doc,"article","kpi-card c-"+accent);
 const top=node(doc,"div","kpi-top");
 const identity=node(doc,"div","kpi-identity");
 append(identity,node(doc,"div","kpi-icon "+accent,"✦"));
 append(identity,node(doc,"div","kpi-label",label));
 append(top,identity); append(card,top);
 append(card,node(doc,"div","kpi-value",value));
 append(card,node(doc,"div","kpi-compare",note));
 return card;
};
const safe=(value,fallback="—")=>value===null||value===undefined||value===""?fallback:String(value);
const OWNER_NAME="Arpan Goswami";
function customizeShell(doc){
 doc.title="NOVA Control Center";
 doc.body.dataset.active="dashboard";
 doc.body.dataset.crumbs="NOVA | Overview";
 const brand=doc.querySelector(".brand-name");if(brand)brand.textContent="NOVA";
 const brandTag=doc.querySelector(".brand-tag");if(brandTag)brandTag.textContent="CONTROL CENTER";
 const navSections=[...doc.querySelectorAll(".d-sidebar .nav-section")];
 // Keep the complete upstream Adminator navigation; only rename the first dashboard entry.
 if(navSections.length){
  const first=navSections[0];
  first.querySelectorAll(".nav-label").forEach(label=>label.textContent="NOVA");
  const overview=first.querySelector(".nav-link");
  if(overview){
   const label=overview.querySelector("span");if(label)label.textContent="Overview";
  }
 }
 const workspaceName=doc.querySelector(".workspace-name");if(workspaceName)workspaceName.textContent=OWNER_NAME;
 const workspaceRole=doc.querySelector(".workspace-role");if(workspaceRole)workspaceRole.textContent="Owner";
 const workspaceAvatar=doc.querySelector(".workspace-avatar");if(workspaceAvatar)workspaceAvatar.textContent="AG";
 const profile=doc.querySelector(".dd-profile");
 if(profile){
  const name=profile.querySelector(".dd-profile-name");if(name)name.textContent=OWNER_NAME;
  const email=profile.querySelector(".dd-profile-email");if(email)email.textContent="NOVA Owner";
  profile.querySelectorAll(".dd-menu-item:not(.danger),.dd-divider").forEach(item=>item.remove());
 }
 const avatar=doc.querySelector(".avatar");if(avatar)avatar.textContent="AG";
 const actions=doc.querySelector(".topbar-actions");
 if(actions){
  const command=actions.querySelector(".cmd");if(command)command.hidden=true;
  actions.querySelectorAll(":scope > .dd-wrap").forEach((item,index)=>{if(index<2)item.hidden=true;});
 }
 const crumbs=doc.querySelector(".crumbs");
 if(crumbs){
  const spans=crumbs.querySelectorAll("span");
  if(spans.length){spans[0].textContent="NOVA";if(spans.length>1)spans[spans.length-1].textContent="Overview";}
 }
}
let cachedTools=[];
let currentUser=null;
const render=(doc,tools,rating=null)=>{
 const content=doc.querySelector("main.content");
 if(!content)return false;
 content.replaceChildren();
 const hero=node(doc,"section","hero");
 const heroText=node(doc,"div","hero-text");
 append(heroText,node(doc,"span","eyebrow","NOVA · OWNER WORKSPACE"));
 append(heroText,node(doc,"h1","hero-title","NOVA Control Center"));
 append(heroText,node(doc,"p","hero-sub","Live repository inventory and public rating aggregates. Unavailable integrations are not filled with sample data."));
 const actions=node(doc,"div","hero-actions");
 const refresh=node(doc,"button","btn btn--primary","Refresh data");
 refresh.type="button";refresh.dataset.novaAction="refresh";refresh.addEventListener("click",()=>loadData(doc));
 append(actions,refresh);append(hero,heroText);append(hero,actions);append(content,hero);
 const verified=tools.filter(t=>/verified|live|published|active/i.test(String(t.status||""))).length;
 const categories=new Set(tools.map(t=>String(t.category||"Uncategorized"))).size;
 const kpis=node(doc,"section","kpi-grid");
 append(kpis,makeCard(doc,"Catalog tools",tools.length,"Current repository inventory","success"));
 append(kpis,makeCard(doc,"Categories",categories,"Distinct catalog categories","purple"));
 append(kpis,makeCard(doc,"Verified / live",verified,"Based on catalog status labels","info"));
 append(kpis,makeCard(doc,"Public rating",rating?Number(rating.average).toFixed(2)+" / 5":"Not loaded",rating?String(rating.count)+" public votes":"Select a tool to load its aggregate","primary"));
 append(content,kpis);
 const grid=node(doc,"div","grid");
 const inventory=node(doc,"section","col-12 card");
 const head=node(doc,"div","card-head");
 const titleWrap=node(doc,"div","card-title-wrap");
 append(titleWrap,node(doc,"span","eyebrow","LIVE GITHUB CATALOG"));
 append(titleWrap,node(doc,"h2","card-title","Tool inventory"));
 append(head,titleWrap);
 const search=node(doc,"input","btn");
 search.type="search";search.placeholder="Search tools…";search.setAttribute("aria-label","Search tools");search.style.maxWidth="220px";search.style.padding="9px 12px";
 append(head,search);append(inventory,head);
 const list=node(doc,"div","nova-tool-list");
 const drawRows=(query="")=>{
  list.replaceChildren();
  const rows=tools.filter(t=>[t.name,t.slug,t.category,t.suite,t.status].join(" ").toLowerCase().includes(query.toLowerCase()));
  if(!rows.length){append(list,node(doc,"p","hero-sub","No tools match this search."));return;}
  rows.forEach(tool=>{
   const row=node(doc,"div","sv-region");
   const top=node(doc,"div","sv-region-head");
   append(top,node(doc,"span","marker"));
   append(top,node(doc,"strong","",safe(tool.name||tool.slug)));
   const state=node(doc,"span","kpi-pill "+(/verified|live|published|active/i.test(String(tool.status||""))?"up":"flat"),safe(tool.status,"Unspecified"));
   append(top,state);append(row,top);
   append(row,node(doc,"div","sv-region-value",safe(tool.category,"Uncategorized")+" · "+safe(tool.suite,"General")));
   append(row,node(doc,"div","sv-region-head", "/tools/"+safe(tool.slug)));
   append(list,row);
  });
 };
 drawRows();search.addEventListener("input",()=>drawRows(search.value));
 append(inventory,list);
 const ratingSection=node(doc,"section","col-12 card");
 const ratingHead=node(doc,"div","card-head");
 const ratingTitle=node(doc,"div","card-title-wrap");
 append(ratingTitle,node(doc,"span","eyebrow","PUBLIC AGGREGATES"));
 append(ratingTitle,node(doc,"h2","card-title","Tool ratings"));
 append(ratingHead,ratingTitle);append(ratingSection,ratingHead);
 const controls=node(doc,"div","sv-regions");
 const select=node(doc,"select","nova-rating-select");
 select.setAttribute("aria-label","Choose a tool for rating lookup");
 tools.forEach(tool=>{const option=node(doc,"option","",safe(tool.name||tool.slug));option.value=tool.slug;select.append(option);});
 const ratingValue=node(doc,"div","sv-region-value",rating?"Average "+Number(rating.average).toFixed(2)+" / 5 · "+safe(rating.count,0)+" votes":"Choose a tool to load its public rating summary.");
 const ratingButton=node(doc,"button","btn btn--ghost","Load rating");
 ratingButton.type="button";
 append(controls,select);append(controls,ratingButton);append(controls,ratingValue);append(ratingSection,controls);
 ratingButton.addEventListener("click",async()=>{
  ratingButton.disabled=true;ratingButton.textContent="Loading…";
  try{const r=await api("/api/admin/v1/data/rating?slug="+encodeURIComponent(select.value));ratingValue.textContent="Average "+Number(r.average).toFixed(2)+" / 5 · "+safe(r.count,0)+" public votes"; }
  catch(e){ratingValue.textContent="Rating unavailable: "+e.message;}
  finally{ratingButton.disabled=false;ratingButton.textContent="Load rating";}
 });
 append(grid,inventory);append(grid,ratingSection);append(content,grid);
 const footer=node(doc,"p","hero-sub","Data source: NOVA owner API · Read-only Preview · "+new Date().toLocaleString());
 footer.style.marginTop="18px";append(content,footer);
 customizeShell(doc);
 const profile=doc.querySelector(".dd-profile");
 if(profile){
  const logout=profile.querySelector("a.danger");
  if(logout){logout.href="#nova-signout";logout.addEventListener("click",async e=>{e.preventDefault();await signOut();});}
 }
 const topbar=doc.querySelector(".topbar-actions");
 if(topbar&&!doc.getElementById("nova-signout")){
  const button=node(doc,"button","btn btn--primary","Sign out");button.id="nova-signout";button.type="button";button.addEventListener("click",signOut);append(topbar,button);
 }
 return true;
};
async function signOut(){
 try{await api("/api/admin/v1/auth/sign-out",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});}
 catch(e){showError("Sign-out could not be confirmed: "+e.message);return;}
 window.location.replace("/control-center/");
}
async function loadData(doc){
 const content=doc.querySelector("main.content");
 if(!content)return;
 content.replaceChildren(node(doc,"p","hero-sub","Loading NOVA live catalog…"));
 try{
  const data=await api("/api/admin/v1/data/catalog");
  if(!Array.isArray(data.tools))throw new Error("The catalog response format was unexpected.");
  cachedTools=data.tools.filter(t=>t&&typeof t==="object"&&typeof t.slug==="string");
  // Paint the dashboard as soon as the catalog arrives; rating is non-critical and loads after first render.
  render(doc,cachedTools,null);
  frame.hidden=false;
  gate.hidden=true;
  if(cachedTools.length){
   api("/api/admin/v1/data/rating?slug="+encodeURIComponent(cachedTools[0].slug)).then(rating=>{
    const cards=doc.querySelectorAll(".kpi-card");
    const ratingCard=cards[3];
    if(!ratingCard)return;
    const value=ratingCard.querySelector(".kpi-value");
    const note=ratingCard.querySelector(".kpi-compare");
    if(value)value.textContent=Number(rating.average).toFixed(2)+" / 5";
    if(note)note.textContent=String(rating.count)+" public votes";
   }).catch(()=>{});
  }
 }catch(error){
  content.replaceChildren(node(doc,"section","card"));
  append(content.firstChild,node(doc,"h2","card-title","Live catalog unavailable"));
  append(content.firstChild,node(doc,"p","hero-sub",error.message));
  const retry=node(doc,"button","btn btn--primary","Retry");retry.addEventListener("click",()=>loadData(doc));append(content.firstChild,retry);
  showError(error.message+" The dashboard stays hidden until live data is available.");
 }
}
async function start(){
 frame.hidden=true;
 // Start downloading Adminator while the existing owner session is being checked.
 let resolveFrame,rejectFrame;
 const frameReady=new Promise((resolve,reject)=>{resolveFrame=resolve;rejectFrame=reject;});
 frame.addEventListener("load",()=>{
  try{
   const doc=frame.contentDocument;
   if(!doc)throw new Error("The dashboard document is unavailable.");
   const content=doc.querySelector("main.content")||doc.querySelector("main");
   if(!content){
    const title=doc.title||"Untitled document";
    const preview=(doc.body?.innerText||"").trim().slice(0,180);
    throw new Error("Expected Adminator main content was not found (loaded: "+title+"). "+preview);
   }
   if(!content.classList.contains("content"))content.classList.add("content");
   resolveFrame(doc);
  }catch(error){rejectFrame(error);}
 },{once:true});
 frame.addEventListener("error",()=>rejectFrame(new Error("The Adminator dashboard could not be downloaded.")),{once:true});
 // Use a uniquely named entry file. Vercel cleanUrls can otherwise resolve a nested index path to the owner shell.
 frame.src="/control-center/adminator/dashboard.html";
 try{
  const [user,doc]=await Promise.all([session(),frameReady]);
  currentUser=user;if(!currentUser)return;
  loadData(doc);
 }catch(error){showError("Adminator could not be initialized: "+error.message);}
}
start();
})();