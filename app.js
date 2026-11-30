const $ = s => document.querySelector(s);
let currentUser = null, projects = [], authMode = "login";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sizeText = n => n < 1024*1024 ? `${(n/1024).toFixed(0)} KB` : `${(n/1024/1024).toFixed(1)} MB`;
const ext = name => (name.split(".").pop() || "FILE").toUpperCase().slice(0,8);
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
async function api(url, options={}) {
  const res=await fetch(url,{...options,headers:{...(options.body instanceof FormData?{}:{"Content-Type":"application/json"}),...(options.headers||{})}});
  const data= res.headers.get("content-type")?.includes("application/json") ? await res.json() : null;
  if(!res.ok) throw new Error(data?.error || "Request failed.");
  return data;
}
function updateAuth(){
  $("#authActions").classList.toggle("hidden",!!currentUser);
  $("#userActions").classList.toggle("hidden",!currentUser);
  if(currentUser) $("#userLabel").textContent=currentUser.email+(currentUser.role==="admin"?" · ADMIN":"");
  renderProjects();
}
function openAuth(mode){authMode=mode;$("#authModal").classList.remove("hidden");$("#authMessage").textContent="";$("#authForm").reset();syncAuthModal()}
function syncAuthModal(){
  const reg=authMode==="register";
  $("#modalEyebrow").textContent=reg?"JOIN THE COMMUNITY":"WELCOME BACK";
  $("#modalTitle").textContent=reg?"Create account":"Log in";
  $("#modalText").textContent=reg?"Create an account to access project downloads.":"Sign in to download projects from ZyvenStudio.";
  $("#authSubmit").textContent=reg?"Create account":"Log in";
  $("#password").autocomplete=reg?"new-password":"current-password";
  $("#modalSwitch").innerHTML=reg?'Already a member? <button type="button" data-switch="login">Log in</button>':'New here? <button type="button" data-switch="register">Create an account</button>';
}
document.addEventListener("click",e=>{
  const open=e.target.closest("[data-open]");if(open)openAuth(open.dataset.open);
  const sw=e.target.closest("[data-switch]");if(sw){authMode=sw.dataset.switch;$("#authMessage").textContent="";syncAuthModal()}
});
$("#closeModal").onclick=()=>$("#authModal").classList.add("hidden");
$("#closeUpload").onclick=()=>$("#uploadModal").classList.add("hidden");
$("#authModal").addEventListener("click",e=>{if(e.target.id==="authModal")$("#authModal").classList.add("hidden")});
$("#authForm").addEventListener("submit",async e=>{
  e.preventDefault();const btn=$("#authSubmit");btn.disabled=true;$("#authMessage").textContent="";
  try{const data=await api(`/api/auth/${authMode}`,{method:"POST",body:JSON.stringify({email:$("#email").value,password:$("#password").value})});currentUser=data.user;$("#authModal").classList.add("hidden");updateAuth();toast(authMode==="register"?"Account created!":"Welcome back!")}
  catch(err){$("#authMessage").textContent=err.message}finally{btn.disabled=false}
});
$("#logoutBtn").onclick=async()=>{await api("/api/auth/logout",{method:"POST"});currentUser=null;updateAuth();toast("Logged out.")};
function renderProjects(){
  const q=$("#searchInput").value.trim().toLowerCase();
  const filtered=projects.filter(p=>(p.title+" "+p.description+" "+p.filename).toLowerCase().includes(q));
  $("#projectCount").textContent=projects.length;
  const adminBar=currentUser?.role==="admin"?`<div class="admin-bar"><span>✦ Admin mode — manage your published projects</span><button class="btn btn-primary" id="addProject">＋ Upload project</button></div>`:"";
  $("#projectGrid").querySelectorAll(".admin-bar").forEach(x=>x.remove());
  if(adminBar) $("#projectGrid").insertAdjacentHTML("afterbegin",adminBar);
  const add=$("#addProject");if(add)add.onclick=()=>{$("#uploadModal").classList.remove("hidden");$("#uploadMessage").textContent=""};
  const groups={free:$("#freeGrid"),premium:$("#premiumGrid"),schematic:$("#schematicGrid")};
  const counts={free:0,premium:0,schematic:0};
  Object.values(groups).forEach(g=>g.innerHTML="");
  filtered.forEach(p=>{
    const cat=["free","premium","schematic"].includes(p.category)?p.category:"free";
    counts[cat]++;
    const purchased=Number(p.purchased)===1;
    let action="";
    if(cat==="premium" && !purchased && currentUser?.role!=="admin"){
      action=`<button class="download-btn buy-btn" data-buy="${p.id}">Buy · ₱${Number(p.price).toLocaleString("en-PH",{maximumFractionDigits:2})}</button>`;
    } else {
      action=`<button class="download-btn" data-download="${p.id}">↓ Download</button>`;
    }
    const card=document.createElement("article");
    card.className="project-card";
    card.innerHTML=`<div class="project-top"><div class="file-icon">${cat==="schematic"?"▦":"⌘"}</div><span class="file-type">${esc(ext(p.filename))}</span></div><h3>${esc(p.title)}</h3><p>${esc(p.description||"No description provided.")}</p><div class="card-bottom"><span class="file-size">${esc(p.filename)} · ${sizeText(p.size)}</span><span>${action}${currentUser?.role==="admin"?`<button class="delete-btn" data-delete="${p.id}">Delete</button>`:""}</span></div>`;
    groups[cat].appendChild(card);
  });
  for(const cat of Object.keys(groups)){
    $(`#${cat}Count`).textContent=`${counts[cat]} ITEM${counts[cat]===1?"":"S"}`;
    if(!counts[cat]) groups[cat].innerHTML=`<div class="empty-state">${q?"No matching projects in this section.":`No ${cat==="schematic"?"schematics":cat+" projects"} yet.`}</div>`;
  }
  document.querySelectorAll("[data-download]").forEach(b=>b.onclick=async()=>{
    if(!currentUser){openAuth("login");$("#authMessage").textContent="Log in or register to download this file.";return}
    try{const res=await fetch(`/api/projects/${b.dataset.download}/download`);if(!res.ok){const d=await res.json();throw new Error(d.error||"Download failed.")}const blob=await res.blob();const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=projects.find(p=>p.id==b.dataset.download)?.filename||"download";a.click();URL.revokeObjectURL(a.href)}
    catch(err){toast(err.message)}
  });
  document.querySelectorAll("[data-buy]").forEach(b=>b.onclick=()=>{
    if(!currentUser){openAuth("login");$("#authMessage").textContent="Create an account or log in before purchasing.";return}
    toast("Checkout needs a payment provider to be connected.");
  });
  document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this project and its file permanently?"))return;try{await api(`/api/projects/${b.dataset.delete}`,{method:"DELETE"});await loadProjects();toast("Project deleted.")}catch(e){toast(e.message)}});
}
async function loadProjects(){try{const d=await api("/api/projects");projects=d.projects;renderProjects()}catch(e){$("#projectGrid").innerHTML=`<div class="empty-state">${esc(e.message)}</div>`}}
$("#searchInput").addEventListener("input",renderProjects);
$("#fileInput").addEventListener("change",()=>{$("#fileName").textContent=$("#fileInput").files[0]?.name||"Choose a file or drop it here"});
$("#uploadCategory").addEventListener("change",()=>{
  const premium=$("#uploadCategory").value==="premium";
  $("#priceField").classList.toggle("hidden",!premium);
  $("#priceField input").required=premium;
});
$("#uploadForm").addEventListener("submit",async e=>{
  e.preventDefault();const msg=$("#uploadMessage"),btn=e.submitter;btn.disabled=true;msg.textContent="Uploading...";
  try{const fd=new FormData(e.target);await api("/api/projects",{method:"POST",body:fd});e.target.reset();$("#fileName").textContent="Choose a file or drop it here";$("#uploadModal").classList.add("hidden");await loadProjects();toast("Project published!")}
  catch(err){msg.textContent=err.message}finally{btn.disabled=false}
});
async function init(){try{const d=await api("/api/me");currentUser=d.user}catch{}updateAuth();await loadProjects();$("#year").textContent=new Date().getFullYear()}
init();
