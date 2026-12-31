(function(){
"use strict";
const KEY="momcatalog-pocket-v1";
const $=s=>document.querySelector(s);
const app=$("#app"), dialog=$("#dialog");
const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const STATUSES=[["idea","Idea"],["bought","Bought"],["wrapped","Wrapped"],["given","Given"]];
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const SITTER=[
 ["kids","Kids and ages","text"],
 ["allergies","Allergies","textarea"],
 ["contacts","Parent and emergency contacts","textarea"],
 ["address","Home address","text"],
 ["bedtime","Bedtime and bedtime routine","textarea"],
 ["meals","Meals and snacks","textarea"],
 ["house","House notes","textarea"],
 ["pickup","Who can pick up the kids","textarea"]
];
const EMERGENCY=[
 ["name","Name or nickname","text"],
 ["allergies","Allergies","textarea"],
 ["medications","Medications (names only)","textarea"],
 ["conditions","Medical conditions","textarea"],
 ["blood","Blood type","blood"],
 ["doctor","Doctor contact","textarea"],
 ["pharmacy","Pharmacy contact","textarea"],
 ["insurance","Insurance company","text"],
 ["member","Insurance member ID","text"],
 ["contacts","Emergency contacts","textarea"]
];
function empty(){
 return {version:1,people:[],kids:[],sitter:{fields:{},selected:["kids","allergies","contacts","bedtime","house"]},emergency:null,movies:null};
}
let db=empty(), loadError="", emergency=null, lockTimer=null, cryptoEpoch=0, installEvent=null, toastTimer=null;
function str(v,max,required){
 if(v==null)v="";
 if(typeof v!=="string"&&typeof v!=="number")throw new Error("This backup contains an unexpected value.");
 v=String(v);
 if(v.length>max)throw new Error("One of the entries is too long.");
 if(required&&!v.trim())throw new Error("A required entry is missing.");
 return v;
}
function validDate(s){
 if(!s)return true;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const [y,m,d]=s.split("-").map(Number),dt=new Date(Date.UTC(y,m-1,d));
 return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d;
}
function validURL(s){
 if(!s)return "";
 let u;try{u=new URL(s);}catch(e){throw new Error("Enter a full gift link starting with https:// or http://.");}
 if(u.protocol!=="https:"&&u.protocol!=="http:")throw new Error("Gift links must start with https:// or http://.");
 return u.href;
}
function amount(v){
 if(v==null||v==="")return "";
 const n=Number(v);
 if(!Number.isFinite(n)||n<0||n>10000000)throw new Error("Enter a price or budget of $0 or more.");
 return String(Math.round(n*100)/100);
}
function photoOK(p){
 if(!p)return "";
 if(typeof p!=="string"||p.length>500000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p))throw new Error("A saved photo couldn't be read.");
 return p;
}
function idOf(v){
 const id=str(v,100,true);
 if(!/^[a-zA-Z0-9_-]+$/.test(id))throw new Error("This backup has an invalid entry.");
 return id;
}
function list(a,max){if(!Array.isArray(a)||a.length>max)throw new Error("This isn't a Pocket Mom backup.");return a;}
function unique(a){const s=new Set();for(const x of a){if(s.has(x.id))throw new Error("This backup contains duplicate entries.");s.add(x.id);}return a;}
function validateEmergency(e){
 if(e==null)return null;
 if(typeof e!=="object"||e.kdf!=="PBKDF2-SHA256"||e.cipher!=="AES-GCM"||e.iterations!==600000)throw new Error("The emergency card in this backup isn't readable.");
 const b64=(v,min,max)=>{if(typeof v!=="string"||v.length<min||v.length>max||!/^[A-Za-z0-9+/=]+$/.test(v))throw new Error("The emergency card in this backup isn't readable.");return v;};
 return {kdf:e.kdf,cipher:e.cipher,iterations:e.iterations,salt:b64(e.salt,20,40),iv:b64(e.iv,16,24),data:b64(e.data,20,300000)};
}
function validate(d){
 if(!d||typeof d!=="object"||d.version!==1)throw new Error("This isn't a Pocket Mom backup.");
 const out=empty();
 out.people=unique(list(d.people,500).map(p=>{
  const month=p.month?Number(p.month):0,day=p.day?Number(p.day):0;
  if(month||day){
   if(!Number.isInteger(month)||!Number.isInteger(day)||month<1||month>12||day<1||day>new Date(2024,month,0).getDate())throw new Error("Enter a valid birthday.");
  }
  return {id:idOf(p.id),name:str(p.name,80,true),month,day,budget:amount(p.budget),
   gifts:unique(list(p.gifts||[],1000).map(g=>{
    const status=str(g.status||"idea",20);
    if(!STATUSES.some(s=>s[0]===status))throw new Error("Unknown gift status.");
    return {id:idOf(g.id),idea:str(g.idea,200,true),link:validURL(str(g.link,2000)),price:amount(g.price),note:str(g.note,1000),photo:photoOK(g.photo),status};
   }))};
 }));
 out.kids=unique(list(d.kids,100).map(k=>{
  const updated=str(k.updated,10);
  if(!validDate(updated))throw new Error("Enter a valid last-updated date.");
  return {id:idOf(k.id),name:str(k.name,80,true),clothing:str(k.clothing,80),shoes:str(k.shoes,80),pants:str(k.pants,80),brands:str(k.brands,500),favorites:str(k.favorites,1000),allergies:str(k.allergies,1000),updated};
 }));
 const s=d.sitter||{fields:{},selected:[]};
 if(!s.fields||typeof s.fields!=="object")throw new Error("This backup isn't readable.");
 for(const [k] of SITTER)out.sitter.fields[k]=str(s.fields[k],2000);
 out.sitter.selected=Array.from(new Set(list(s.selected||[],20).filter(k=>SITTER.some(f=>f[0]===k))));
 out.emergency=validateEmergency(d.emergency);
 if(d.movies){
  const m=d.movies;
  out.movies={night:m.night==="date"?"date":"family",ages:str(m.ages,60),mood:["any","funny","calm","adventure","uplifting","romantic","mystery"].includes(m.mood)?m.mood:"any",time:[15,30,60,90,120,180].includes(Number(m.time))?Number(m.time):120,type:["any","movie","show"].includes(m.type)?m.type:"any",services:list(m.services||[],20).filter(x=>MCMovies.services.includes(x))};
 }
 return out;
}
function load(){
 try{const raw=localStorage.getItem(KEY);db=raw?validate(JSON.parse(raw)):empty();loadError="";}
 catch(e){db=empty();loadError="Pocket Mom couldn't read the saved information in this browser. Restore a backup or delete everything in Settings to start over.";}
}
function commit(change,allowReset){
 if(loadError&&!allowReset)throw new Error(loadError);
 // Read the latest copy so another open tab's changes aren't overwritten.
 let base=db;
 if(!loadError){
  try{const raw=localStorage.getItem(KEY);base=raw?validate(JSON.parse(raw)):empty();}
  catch(e){throw new Error("Pocket Mom couldn't read your saved information. Open Settings to restore a backup.");}
 }
 const next=structuredClone(base);
 change(next);
 const clean=validate(next);
 try{localStorage.setItem(KEY,JSON.stringify(clean));}
 catch(e){throw new Error("Your phone couldn't save this. Browser storage may be full or turned off. Download a backup if you can, then remove some photos and try again.");}
 db=clean;loadError="";
}
function fresh(){
 if(loadError)return;
 try{const raw=localStorage.getItem(KEY);db=raw?validate(JSON.parse(raw)):empty();}catch(e){load();}
}
function toast(msg,bad){
 const t=$("#toast");t.textContent=msg;t.classList.toggle("bad",!!bad);t.hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},bad?6000:2800);
}
function attempt(fn){
 try{return fn();}catch(e){showError(e);return undefined;}
}
function showError(e){
 const msg=e&&e.message?e.message:"Something went wrong. Please try again.";
 const target=dialog.open?dialog.querySelector("[data-dialog-error]"):$("#app-error");
 if(target){target.textContent=msg;target.hidden=false;}else toast(msg,true);
}
function go(route){
 if(location.hash==="#"+route)render();else location.hash=route;
}
const money=n=>Number(n||0).toLocaleString("en-US",{style:"currency",currency:"USD"});
function formatDate(s){
 if(!s)return "";
 const [y,m,d]=s.split("-").map(Number);
 return new Date(y,m-1,d).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
}
function birthdayOn(p,y){
 if(!p.month)return null;
 const day=p.month===2&&p.day===29&&!(y%4===0&&(y%100!==0||y%400===0))?28:p.day;
 return new Date(y,p.month-1,day);
}
function nextBirthday(p){
 if(!p.month)return null;
 const n=new Date(),start=new Date(n.getFullYear(),n.getMonth(),n.getDate());
 let d=birthdayOn(p,n.getFullYear());
 if(d<start)d=birthdayOn(p,n.getFullYear()+1);
 return {date:d,days:Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(start.getFullYear(),start.getMonth(),start.getDate()))/86400000)};
}
function countdown(p){
 const b=nextBirthday(p);
 if(!b)return "No birthday added";
 return MONTHS[p.month-1].slice(0,3)+" "+p.day+" · "+(b.days===0?"Today!":b.days===1?"Tomorrow":"In "+b.days+" days");
}
function sortedPeople(){
 return db.people.slice().sort((a,b)=>{
  const x=nextBirthday(a),y=nextBirthday(b);
  return (x?x.days:9999)-(y?y.days:9999)||a.name.localeCompare(b.name);
 });
}
function options(items,value){return items.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(value==null?"":value)?" selected":"")+'>'+esc(l)+'</option>').join("");}
function field(name,label,value,type,extra){
 type=type||"text";extra=extra||{};
 const common=' id="f-'+name+'" name="'+name+'"'+(extra.required?" required":"")+(extra.max?' maxlength="'+extra.max+'"':"");
 let input;
 if(type==="textarea")input='<textarea'+common+' rows="3" placeholder="'+esc(extra.placeholder||"")+'">'+esc(value)+'</textarea>';
 else if(type==="select")input='<select'+common+'>'+options(extra.options,value)+'</select>';
 else input='<input'+common+' type="'+type+'" value="'+esc(value)+'" placeholder="'+esc(extra.placeholder||"")+'" '+(extra.attrs||"")+' autocomplete="off">';
 return '<div class="field"><label for="f-'+name+'">'+esc(label)+'</label>'+input+(extra.help?'<small>'+esc(extra.help)+'</small>':"")+'</div>';
}
function values(f){const o={};new FormData(f).forEach((v,k)=>{if(typeof v==="string")o[k]=v.trim();});return o;}
function openDialog(title,html){
 dialog.innerHTML='<div class="dialog-head"><h2 id="dialog-title">'+esc(title)+'</h2><button type="button" class="icon-btn" data-close aria-label="Close">×</button></div><div class="dialog-body">'+html+'</div>';
 if(!dialog.open)dialog.showModal();
 dialog.querySelector("[data-close]").onclick=closeDialog;
}
function closeDialog(){if(dialog.open)dialog.close();dialog.innerHTML="";}
dialog.addEventListener("close",()=>{if(!dialog.open)dialog.innerHTML="";});
function confirmBox(title,message,label){
 return new Promise(resolve=>{
  openDialog(title,'<p>'+esc(message)+'</p><div class="actions stack"><button type="button" class="primary" id="confirm-yes">'+esc(label)+'</button><button type="button" class="secondary" id="confirm-no">Cancel</button></div>');
  let done=false;
  const finish=v=>{if(done)return;done=true;closeDialog();resolve(v);};
  $("#confirm-yes").onclick=()=>finish(true);
  $("#confirm-no").onclick=()=>finish(false);
  dialog.querySelector("[data-close]").onclick=()=>finish(false);
  dialog.addEventListener("cancel",()=>finish(false),{once:true});
 });
}
function download(name,content,type){
 const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function copyText(text){
 try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);toast("Copied.");return;}}catch(e){}
 const fallback=document.createElement("textarea");fallback.value=text;fallback.setAttribute("readonly","");fallback.className="copy-fallback";
 document.body.appendChild(fallback);fallback.select();
 let ok=false;try{ok=document.execCommand("copy");}catch(e){}
 fallback.remove();
 if(ok)toast("Copied.");
 else openDialog("Copy this text",'<textarea id="copy-manual" rows="10" readonly aria-label="Text to copy">'+esc(text)+'</textarea>');
}
function printHTML(title,html){
 $("#print-area").innerHTML='<h1>'+esc(title)+'</h1>'+html;
 window.print();
}
window.addEventListener("afterprint",()=>{$("#print-area").innerHTML="";});

const icons={
 gifts:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10h18v11H3zM2 6h20v4H2zM12 6v15M12 6C8 6 6 2 9 2c2 0 3 4 3 4zm0 0c4 0 6-4 3-4-2 0-3 4-3 4z"/></svg>',
 sizes:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3 2 7l3 5 3-2v11h8V10l3 2 3-5-6-4c0 3-8 3-8 0z"/></svg>',
 sitter:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H5v17h14V4h-3M9 2h6v4H9zM8 11h8M8 16h8"/></svg>',
 movies:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h18v12H3zM3 9 2 4l19-2 1 6M7 3l3 5M14 2l3 6"/></svg>',
 emergency:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/></svg>',
 settings:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>'
};
function installHTML(){
 return '<div id="install" class="panel"><h2>Put Pocket Mom on your home screen</h2><p>It opens like an app and works without internet after its first visit.</p>'
 +(installEvent?'<button type="button" class="primary full" data-action="install">Install Pocket Mom</button>':'')
 +'<div class="install-grid"><div><h3>iPhone or iPad</h3><ol><li>Open this page in Safari.</li><li>Tap <b>Share</b>.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol></div>'
 +'<div><h3>Android</h3><ol><li>Open this page in Chrome.</li><li>Tap the <b>three-dot menu</b>.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li></ol></div></div>'
 +'<p class="small">On iPhone, use Pocket Mom from the same place each time. Safari and a home screen app may keep separate information. Download a backup in one and restore it in the other if you need to move your lists.</p></div>';
}
function home(){
 const upcoming=sortedPeople().filter(p=>p.month).slice(0,3);
 return '<section class="welcome"><div><p class="eyebrow">Pocket Mom by The Mom Catalog</p><h1>What do you need<br>right now?</h1></div><img src="/pocket/ranger.webp" alt="Ranger, the Mom Catalog robot" width="82" height="120"></section>'
 +'<button type="button" class="primary quick" data-action="quick"><span aria-hidden="true">+</span> Save a gift idea</button>'
 +'<nav class="tiles" aria-label="Pocket Mom sections">'
 +tile("gifts","Gifts & birthdays",db.people.length?db.people.length+(db.people.length===1?" person":" people"):"Birthdays and gift ideas")
 +tile("sizes","Kids' sizes",db.kids.length?db.kids.length+(db.kids.length===1?" kid":" kids")+" saved":"Clothes, pants and shoes")
 +tile("sitter","Sitter sheet","Only what the sitter needs")
 +tile("movies","Movies & shows","End the scrolling")
 +'</nav>'
 +'<a class="wide-link" href="#emergency"><span class="tile-icon">'+icons.emergency+'</span><span><b>Emergency card</b><small>'+(db.emergency?"Locked with your PIN":"Optional, locked with a PIN")+'</small></span><span aria-hidden="true">›</span></a>'
 +(upcoming.length?'<section class="panel"><div class="section-head"><h2>Coming up</h2><a href="#gifts">See all</a></div><ul class="plain">'+upcoming.map(p=>'<li class="upcoming"><b>'+esc(p.name)+'</b><span>'+esc(countdown(p))+'</span></li>').join("")+'</ul></section>':'')
 +'<section class="panel"><h2>Food decisions, handled</h2><div class="link-list"><a href="/fridge-to-dinner/">Fridge-to-Dinner <span aria-hidden="true">›</span></a><a href="/tools/ai-grocery-list-generator/">Grocery list maker <span aria-hidden="true">›</span></a><a href="/tools/weekly-meal-planner/">Weekly meal planner <span aria-hidden="true">›</span></a></div><p class="small">These are on the Mom Catalog website and need an internet connection.</p></section>'
 +'<details class="fold"><summary>Add Pocket Mom to your home screen</summary>'+installHTML()+'</details>'
 +'<section class="more-tools"><h2>More free tools</h2><div class="link-list"><a href="/tools/outing-packing-checklist/">Outing packing checklist <span aria-hidden="true">›</span></a><a href="/tools/waiting-room-games/">Waiting-room games <span aria-hidden="true">›</span></a><a href="/tools/fix-this-room/">Fix this room <span aria-hidden="true">›</span></a></div></section>';
}
function tile(id,title,sub){return '<a class="tile" href="#'+id+'"><span class="tile-icon">'+icons[id]+'</span><b>'+title+'</b><small>'+esc(sub)+'</small></a>';}
function heading(title,sub){return '<div class="page-head"><a class="back" href="#home">‹ Pocket Mom home</a><h1>'+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>';}

function giftSum(p){return p.gifts.reduce((s,g)=>s+Math.round(Number(g.price||0)*100),0)/100;}
function budgetText(p){
 const total=giftSum(p);
 if(p.budget==="")return p.gifts.length?"Gift ideas total: "+money(total):"No budget set";
 const left=Number(p.budget)-total;
 return money(total)+" of "+money(p.budget)+" budget · "+(left<0?money(-left)+" over budget":money(left)+" left");
}
function giftsView(personId){
 const people=personId?db.people.filter(p=>p.id===personId):sortedPeople();
 let h=heading("Gifts & birthdays","Saw it. Saved it. Didn't forget it by December.")
 +'<div class="actions"><button type="button" class="primary" data-action="quick"'+(personId?' data-person="'+esc(personId)+'"':'')+'>+ Save a gift idea</button><button type="button" class="secondary" data-action="add-person">Add a person</button></div>';
 if(personId)h+='<p><a href="#gifts">Show everyone</a></p>';
 if(!db.people.length)h+='<div class="panel empty"><h2>Who are you shopping for?</h2><p>Add a person, or save a gift idea and add someone at the same time.</p></div>';
 for(const p of people){
  h+='<section class="panel person" data-person-card="'+esc(p.id)+'"><div class="section-head"><div><h2>'+esc(p.name)+'</h2><p class="countdown">'+esc(countdown(p))+'</p></div><button type="button" class="small-btn" data-action="edit-person" data-id="'+esc(p.id)+'">Edit</button></div>'
  +'<p class="budget'+(p.budget!==""&&giftSum(p)>Number(p.budget)?" over":"")+'">'+esc(budgetText(p))+'</p>';
  if(p.gifts.length)h+='<ul class="plain gifts">'+p.gifts.map(g=>'<li class="gift">'+(g.photo?'<img class="gift-photo" src="'+esc(g.photo)+'" alt="">':'')+'<div class="gift-main"><div class="gift-title"><b>'+esc(g.idea)+'</b>'+(g.price!==""?'<span>'+money(g.price)+'</span>':'')+'</div>'
   +(g.note?'<p class="pre">'+esc(g.note)+'</p>':'')
   +(g.link?'<p><a href="'+esc(g.link)+'" target="_blank" rel="noopener noreferrer">View gift link</a></p>':'')
   +'<div class="gift-controls"><label class="sr" for="status-'+esc(g.id)+'">Status for '+esc(g.idea)+'</label><select id="status-'+esc(g.id)+'" data-status="'+esc(g.id)+'" data-person="'+esc(p.id)+'">'+options(STATUSES,g.status)+'</select><button type="button" class="small-btn" data-action="edit-gift" data-person="'+esc(p.id)+'" data-id="'+esc(g.id)+'">Edit gift</button></div></div></li>').join("")+'</ul>';
  else h+='<p class="muted">No gift ideas yet.</p>';
  h+='<div class="actions"><button type="button" class="secondary" data-action="quick" data-person="'+esc(p.id)+'">Add gift for '+esc(p.name)+'</button>'
   +(p.month?'<button type="button" class="secondary" data-action="calendar" data-id="'+esc(p.id)+'">Add birthday to my calendar</button>':'')+'</div></section>';
 }
 if(db.people.length)h+='<div class="actions"><button type="button" class="secondary" data-action="print-gifts">Print gift list</button></div><p class="small">Budget totals include every saved gift with a price.</p>';
 return h;
}
function personDialog(id,after){
 const p=id?db.people.find(x=>x.id===id):{name:"",month:0,day:0,budget:""};
 if(!p)return;
 openDialog(id?"Edit person":"Add a person",'<form id="person-form">'+field("name","Name or nickname",p.name,"text",{required:true,max:80})
 +'<fieldset><legend>Birthday (optional)</legend><div class="two">'+field("month","Month",p.month||"","select",{options:[["","Month"],...MONTHS.map((m,i)=>[String(i+1),m])]})
 +field("day","Day",p.day||"","select",{options:[["","Day"],...Array.from({length:31},(_,i)=>[String(i+1),String(i+1)])]})+'</div></fieldset>'
 +field("budget","Gift budget in $ (optional)",p.budget,"number",{attrs:'min="0" max="10000000" step="0.01" inputmode="decimal"'})
 +'<p class="error" data-dialog-error role="alert"></p><div class="actions stack"><button class="primary" type="submit">Save person</button>'
 +(id?'<button type="button" class="danger" id="delete-person">Delete person and their gifts</button>':'')+'</div></form>');
 $("#person-form").addEventListener("submit",e=>{
  e.preventDefault();attempt(()=>{
   const v=values(e.target);
   if(!v.name)throw new Error("Add a name or nickname.");
   if(Boolean(v.month)!==Boolean(v.day))throw new Error("Choose both a birthday month and day, or leave both empty.");
   const person={id:id||uid(),name:v.name,month:Number(v.month||0),day:Number(v.day||0),budget:amount(v.budget),gifts:[]};
   commit(d=>{if(id){const i=d.people.findIndex(x=>x.id===id);if(i<0)throw new Error("This person was deleted.");person.gifts=d.people[i].gifts;d.people[i]=person;}else d.people.push(person);});
   closeDialog();render();toast("Person saved.");if(after)after(person.id);
  });
 });
 if(id)$("#delete-person").onclick=async()=>{
  if(await confirmBox("Delete "+p.name+"?","This deletes this person and all of their gift ideas from Pocket Mom.","Delete person")){
   attempt(()=>{commit(d=>{d.people=d.people.filter(x=>x.id!==id);});go("gifts");toast("Deleted.");});
  }else{render();}
 };
 $("#f-name").focus();
}
async function resizePhoto(file){
 if(!file)return "";
 if(!file.type.startsWith("image/"))throw new Error("Choose a photo file.");
 if(file.size>25*1024*1024)throw new Error("Choose a photo smaller than 25 MB.");
 const url=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=url;
  try{await im.decode();}catch(e){throw new Error("This browser couldn't open that photo. Try a JPEG or PNG.");}
  const scale=Math.min(1,360/Math.max(im.naturalWidth,im.naturalHeight));
  const c=document.createElement("canvas");c.width=Math.max(1,Math.round(im.naturalWidth*scale));c.height=Math.max(1,Math.round(im.naturalHeight*scale));
  const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);
  return c.toDataURL("image/jpeg",.7);
 }finally{URL.revokeObjectURL(url);}
}
function giftDialog(personId,giftId){
 fresh();
 const existing=giftId?db.people.find(p=>p.id===personId):null;
 const g=existing?existing.gifts.find(x=>x.id===giftId):null;
 if(giftId&&!g)return;
 const editing=!!g, v=g||{idea:"",link:"",price:"",note:"",photo:"",status:"idea"};
 let photo=v.photo,photoBusy=false;
 openDialog(editing?"Edit gift":"Save a gift idea",'<form id="gift-form">'
 +field("idea","Gift idea",v.idea,"text",{required:true,max:200,placeholder:"The blue sweater she kept pointing at"})
 +'<fieldset><legend>'+(editing?"Who is it for?":"Who is it for? Tap a name to save.")+'</legend><div class="name-grid">'
 +(editing?'':db.people.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>'<button type="button" class="name-btn" data-save-person="'+esc(p.id)+'">'+esc(p.name)+'</button>').join(""))
 +'</div></fieldset>'
 +'<div id="new-person-fields"'+(db.people.length?" hidden":"")+'>'+field("newPerson","New person's name", "","text",{max:80,placeholder:"First name or nickname"})+'</div>'
 +(!editing&&db.people.length?'<button type="button" class="text-btn" id="show-new-person">+ Someone new</button>':'')
 +(editing?field("person","Person",personId,"select",{options:db.people.map(p=>[p.id,p.name])}):'')
 +'<details class="fold details"'+(editing?" open":"")+'><summary>Add link, price, note or photo</summary>'
 +field("link","Link (optional)",v.link,"url",{max:2000,placeholder:"https://"})
 +field("price","Price in $ (optional)",v.price,"number",{attrs:'min="0" max="10000000" step="0.01" inputmode="decimal"'})
 +field("note","Note (optional)",v.note,"textarea",{max:1000})
 +field("status","Status",v.status,"select",{options:STATUSES})
 +'<div class="field"><label for="gift-photo">Photo (optional)</label><input type="file" id="gift-photo" accept="image/*"><small>Pocket Mom makes the photo smaller and keeps it on this device.</small></div>'
 +'<div id="photo-preview"></div></details>'
 +'<p class="error" data-dialog-error role="alert"></p><div class="actions stack">'
 +(editing?'<button type="submit" class="primary">Save changes</button><button type="button" class="danger" id="delete-gift">Delete gift</button>':
 personId&&db.people.some(p=>p.id===personId)?'<button type="submit" class="primary">Save for '+esc(db.people.find(p=>p.id===personId).name)+'</button>':'')
 +'<button type="button" class="primary" id="save-new-person"'+(db.people.length?" hidden":"")+'>Save gift for new person</button>'
 +'</div></form>');
 const f=$("#gift-form");
 function preview(){
  $("#photo-preview").innerHTML=photo?'<img class="gift-photo preview" src="'+esc(photo)+'" alt="Gift photo preview"><button type="button" class="text-btn" id="remove-photo">Remove photo</button>':"";
  if(photo)$("#remove-photo").onclick=()=>{photo="";$("#gift-photo").value="";preview();};
 }
 preview();
 $("#gift-photo").addEventListener("change",async e=>{
  const file=e.target.files[0];if(!file)return;
  photoBusy=true;
  try{photo=await resizePhoto(file);if(dialog.open&&$("#photo-preview"))preview();}
  catch(err){showError(err);}finally{photoBusy=false;}
 });
 if($("#show-new-person"))$("#show-new-person").onclick=()=>{
  $("#new-person-fields").hidden=false;$("#save-new-person").hidden=false;$("#show-new-person").hidden=true;$("#f-newPerson").focus();
 };
 function save(pid,newName){
  attempt(()=>{
   if(photoBusy)throw new Error("Wait a moment for the photo to finish.");
   if(!f.reportValidity())return;
   const a=values(f);
   if(!a.idea)throw new Error("Type the gift idea first.");
   const gift={id:giftId||uid(),idea:a.idea,link:validURL(a.link||""),price:amount(a.price),note:a.note||"",photo,status:a.status||"idea"};
   let savedName="";
   commit(d=>{
    let p;
    if(newName!==undefined){
     if(!newName)throw new Error("Add the person's name.");
     p={id:uid(),name:newName,month:0,day:0,budget:"",gifts:[]};d.people.push(p);
    }else p=d.people.find(x=>x.id===pid);
    if(!p)throw new Error("Choose who this gift is for.");
    if(editing){
     const old=d.people.find(x=>x.id===personId);
     if(old)old.gifts=old.gifts.filter(x=>x.id!==giftId);
    }
    p.gifts.push(gift);savedName=p.name;
   });
   closeDialog();
   if(route()==="home")render();else render();
   toast("Gift saved for "+savedName+".");
  });
 }
 f.querySelectorAll("[data-save-person]").forEach(b=>b.addEventListener("click",()=>save(b.dataset.savePerson)));
 if($("#save-new-person"))$("#save-new-person").onclick=()=>save(null,$("#f-newPerson").value.trim());
 f.addEventListener("submit",e=>{
  e.preventDefault();
  if(editing)save($("#f-person").value);
  else if(personId)save(personId);
  else if(db.people.length===0)save(null,$("#f-newPerson").value.trim());
  else showError(new Error("Tap the name of the person this gift is for."));
 });
 if(editing)$("#delete-gift").onclick=async()=>{
  if(await confirmBox("Delete this gift?","This removes the gift idea from Pocket Mom.","Delete gift"))
   attempt(()=>{commit(d=>{const p=d.people.find(x=>x.id===personId);if(p)p.gifts=p.gifts.filter(x=>x.id!==giftId);});render();toast("Gift deleted.");});
 };
 $("#f-idea").focus();
}
function icsEscape(s){return String(s).replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");}
function foldICS(line){
 const enc=new TextEncoder();let out="",chunk="",len=0;
 for(const ch of line){const n=enc.encode(ch).length;if(len+n>75){out+=chunk+"\r\n";chunk=" ";len=1;}chunk+=ch;len+=n;}
 return out+chunk;
}
function calendar(p){
 const b=nextBirthday(p);if(!b)return;
 const fmt=d=>d.getFullYear()+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0");
 const start=b.date,end=new Date(start.getFullYear(),start.getMonth(),start.getDate()+1);
 const stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
 let rule="FREQ=YEARLY";
 if(p.month===2&&p.day===29)rule="FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1";
 const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//The Mom Catalog//Pocket Mom//EN","CALSCALE:GREGORIAN","BEGIN:VEVENT",
 "UID:"+p.id+"@pocket.momcatalog.com","DTSTAMP:"+stamp,"DTSTART;VALUE=DATE:"+fmt(start),"DTEND;VALUE=DATE:"+fmt(end),
 "RRULE:"+rule,"SUMMARY:"+icsEscape(p.name+"'s birthday"),"TRANSP:TRANSPARENT",
 "BEGIN:VALARM","TRIGGER:-P7D","ACTION:DISPLAY","DESCRIPTION:"+icsEscape(p.name+"'s birthday is in a week"),"END:VALARM","END:VEVENT","END:VCALENDAR"];
 download("birthday-"+slug(p.name)+".ics",lines.map(foldICS).join(""),"text/calendar;charset=utf-8");
 toast("Calendar file downloaded. Open it to add the birthday.");
}
function slug(s){return String(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"list";}

function sizesView(){
 let h=heading("Kids' sizes","For when you're in the store and can't remember which size is whose.")
 +'<button type="button" class="primary full" data-action="add-kid">+ Add a kid</button>';
 if(!db.kids.length)h+='<div class="panel empty"><h2>No sizes yet</h2><p>A nickname is enough. Add what fits now and update it when they grow again.</p></div>';
 for(const k of db.kids){
 h+='<section class="panel"><div class="section-head"><h2>'+esc(k.name)+'</h2><button type="button" class="small-btn" data-action="edit-kid" data-id="'+esc(k.id)+'">Edit</button></div>'
 +'<dl class="size-grid"><div><dt>Clothing</dt><dd>'+esc(k.clothing||"—")+'</dd></div><div><dt>Pants</dt><dd>'+esc(k.pants||"—")+'</dd></div><div><dt>Shoes</dt><dd>'+esc(k.shoes||"—")+'</dd></div></dl>'
 +dl([["Brands that fit",k.brands],["Favorites",k.favorites],["Allergies",k.allergies]])
 +'<p class="small">Last updated: '+esc(formatDate(k.updated)||"Not recorded")+'</p></section>';
 }
 if(db.kids.length)h+='<button type="button" class="secondary full" data-action="print-sizes">Print size cards</button>';
 return h;
}
function dl(rows){
 const r=rows.filter(x=>x[1]);
 return r.length?'<dl class="details-list">'+r.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd class="pre">'+esc(v)+'</dd></div>').join("")+'</dl>':"";
}
function kidDialog(id){
 const k=id?db.kids.find(x=>x.id===id):{name:"",clothing:"",shoes:"",pants:"",brands:"",favorites:"",allergies:"",updated:today()};
 if(!k)return;
 openDialog(id?"Edit size card":"Add a kid",'<form id="kid-form">'+field("name","First name or nickname",k.name,"text",{required:true,max:80})
 +field("clothing","Clothing / top size",k.clothing,"text",{max:80})
 +'<div class="two">'+field("pants","Pants size",k.pants,"text",{max:80})+field("shoes","Shoe size",k.shoes,"text",{max:80})+'</div>'
 +field("brands","Brands that fit",k.brands,"text",{max:500})
 +field("favorites","Favorites",k.favorites,"textarea",{max:1000})
 +field("allergies","Allergies",k.allergies,"textarea",{max:1000,help:"This everyday card isn't encrypted. You can put medical details in the locked emergency card instead."})
 +field("updated","Last updated",today(),"date",{required:true})
 +'<p class="error" data-dialog-error role="alert"></p><div class="actions stack"><button class="primary" type="submit">Save size card</button>'
 +(id?'<button type="button" class="danger" id="delete-kid">Delete size card</button>':'')+'</div></form>');
 $("#kid-form").onsubmit=e=>{e.preventDefault();attempt(()=>{
  const v=values(e.target);if(!v.name)throw new Error("Add a first name or nickname.");
  const kid={id:id||uid(),name:v.name,clothing:v.clothing,shoes:v.shoes,pants:v.pants,brands:v.brands,favorites:v.favorites,allergies:v.allergies,updated:v.updated||today()};
  commit(d=>{if(id){const i=d.kids.findIndex(x=>x.id===id);if(i<0)throw new Error("This size card was deleted.");d.kids[i]=kid;}else d.kids.push(kid);});
  closeDialog();render();toast("Size card saved.");
 });};
 if(id)$("#delete-kid").onclick=async()=>{if(await confirmBox("Delete this size card?","This removes "+k.name+"'s size card from Pocket Mom.","Delete size card"))attempt(()=>{commit(d=>{d.kids=d.kids.filter(x=>x.id!==id);});render();toast("Deleted.");});};
 $("#f-name").focus();
}
function sitterView(){
 const fields=db.sitter.fields,sel=db.sitter.selected;
 return heading("Sitter sheet","Check only the details you want to share.")
 +'<form id="sitter-form"><div class="panel">'
 +(db.kids.length?'<button type="button" class="secondary full" data-action="sitter-fill">Fill in kids and allergies from size cards</button>':'')
 +SITTER.map(([k,l,t])=>'<div class="sitter-field"><label class="check"><input type="checkbox" data-sitter-check="'+k+'"'+(sel.includes(k)?" checked":"")+'><span>Include '+esc(l.toLowerCase())+'</span></label>'
 +field("s-"+k,l,fields[k]||"",t,{max:2000})+'</div>').join("")
 +'</div><div class="actions"><button type="submit" class="primary">Save sitter sheet</button><button type="button" class="secondary" data-action="sitter-copy">Copy selected details</button><button type="button" class="secondary" data-action="sitter-print">Print selected details</button></div></form>'
 +'<section class="panel"><h2>What the sitter will see</h2><div id="sitter-preview"></div></section>'
 +'<p class="small">Your locked emergency card is never added to this sheet.</p>';
}
function readSitter(){
 const f=$("#sitter-form"),fields={},selected=[];
 for(const [k] of SITTER){fields[k]=f.elements["s-"+k].value.trim();if(f.querySelector('[data-sitter-check="'+k+'"]').checked)selected.push(k);}
 return {fields,selected};
}
function selectedSitter(s){return SITTER.filter(([k])=>s.selected.includes(k)&&s.fields[k]).map(([k,l])=>[l,s.fields[k]]);}
function saveSitter(){const s=readSitter();commit(d=>{d.sitter=s;});return s;}
function updateSitterPreview(){
 const rows=selectedSitter(readSitter());
 $("#sitter-preview").innerHTML=rows.length?dl(rows):'<p class="muted">Check and fill in the details you want to share.</p>';
}
function b64encode(bytes){let s="";for(const b of new Uint8Array(bytes))s+=String.fromCharCode(b);return btoa(s);}
function b64decode(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function derive(pin,salt){
 if(!window.crypto||!crypto.subtle)throw new Error("Encryption isn't available here. Open Pocket Mom over a secure https connection.");
 const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function encryptCard(cards,pin){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const key=await derive(pin,salt);
 const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(cards)));
 return {vault:{kdf:"PBKDF2-SHA256",cipher:"AES-GCM",iterations:600000,salt:b64encode(salt),iv:b64encode(iv),data:b64encode(data)},key};
}
async function decryptCard(vault,pin){
 const key=await derive(pin,b64decode(vault.salt));
 try{
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64decode(vault.iv)},key,b64decode(vault.data));
  const cards=JSON.parse(new TextDecoder().decode(plain));
  if(!Array.isArray(cards))throw new Error("Invalid card");
  return {cards,key};
 }catch(e){throw new Error("That PIN didn't open the card. Check it and try again.");}
}
function lock(rerender){
 cryptoEpoch++;emergency=null;clearTimeout(lockTimer);lockTimer=null;
 if(route()==="emergency"){
  if(dialog.open)closeDialog();
  if(rerender)render();
 }
}
function touchLock(){
 if(!emergency)return;
 clearTimeout(lockTimer);
 lockTimer=setTimeout(()=>{lock(true);toast("Emergency card locked.");},3*60*1000);
}
const warnings='<div class="warning"><p><b>If you forget your PIN, this card can\'t be opened.</b> There is no reset, and we can\'t recover it for you.</p><p>This card is a personal reference, not medical advice.</p></div>';
function medicalTips(){
 return '<section class="panel"><h2>Set up your phone\'s own emergency info too</h2><p>First responders won\'t know your Pocket Mom PIN. Your phone can show basic medical information on its lock screen.</p>'
 +'<h3>iPhone: Medical ID</h3><ol><li>Open the Health app and tap your profile picture.</li><li>Tap Medical ID, then Edit.</li><li>Add allergies, medications and emergency contacts.</li><li>Turn on Show When Locked and save.</li></ol>'
 +'<h3>Android</h3><ol><li>Open Settings and look for Safety &amp; emergency. The name varies by phone.</li><li>Add your medical information and emergency contacts.</li><li>Check whether this information shows on your lock screen.</li></ol>'
 +'<p>Update both places when something changes. Keep Social Security numbers, insurance card photos and other documents in a password manager, not here.</p></section>';
}
function pinAttrs(){return 'inputmode="numeric" pattern="[0-9]{6,12}" minlength="6" maxlength="12"';}
function emergencyView(){
 let h=heading("Emergency card","Optional. Make one only if it helps you.");
 if(!db.emergency){
  h+='<section class="panel"><h2>Create an encrypted card</h2><p>Your PIN encrypts this card on this device. Use 6 to 12 numbers, and avoid birthdays or easy patterns like 123456. Anyone holding a copied backup could try many PINs, so use a PIN that is hard to guess.</p>'
  +warnings+'<form id="emergency-create">'
  +'<div class="field"><label for="pin-new">Create a PIN</label><input id="pin-new" type="password" autocomplete="new-password" required '+pinAttrs()+'></div>'
  +'<div class="field"><label for="pin-confirm">Enter the same PIN again</label><input id="pin-confirm" type="password" autocomplete="new-password" required '+pinAttrs()+'></div>'
  +'<label class="check"><input type="checkbox" id="pin-understand" required><span>I understand that a forgotten PIN means the card is lost.</span></label>'
  +'<button class="primary full" type="submit">Create emergency card</button></form></section>';
 }else if(!emergency){
  h+='<section class="panel lock-panel"><span class="lock-icon">'+icons.emergency+'</span><h2>Your emergency card is locked</h2><form id="emergency-unlock"><div class="field"><label for="pin-unlock">PIN</label><input id="pin-unlock" type="password" autocomplete="off" required inputmode="numeric" maxlength="12"></div><button class="primary full" type="submit">Unlock emergency card</button></form>'
  +warnings+'<button type="button" class="text-btn" data-action="delete-emergency">Delete emergency card</button></section>';
 }else{
  h+='<div class="actions"><button type="button" class="primary" data-action="lock">Lock now</button><button type="button" class="secondary" data-action="add-emergency">+ Add a person</button><button type="button" class="secondary" data-action="print-emergency">Print emergency card</button></div>'
  +'<p class="small">Locks automatically when you leave this screen, switch away, or after 3 minutes without activity.</p>';
  if(!emergency.cards.length)h+='<div class="panel empty"><h2>Your card is ready</h2><p>Add yourself or a family member. Fill in only what you want.</p></div>';
  emergency.cards.forEach((c,i)=>{
   h+='<section class="panel"><div class="section-head"><h2>'+esc(c.name)+'</h2><button type="button" class="small-btn" data-action="edit-emergency" data-index="'+i+'">Edit</button></div>'
   +dl(EMERGENCY.slice(1).map(([k,l])=>[l,c[k]]))+'</section>';
  });
  h+='<section class="panel">'+warnings+'<button type="button" class="danger full" data-action="delete-emergency">Delete emergency card</button></section>';
 }
 return h+medicalTips();
}
async function saveEmergency(cards){
 if(!emergency)throw new Error("The emergency card locked. Unlock it and try again.");
 const key=emergency.key,iv=crypto.getRandomValues(new Uint8Array(12)),epoch=cryptoEpoch;
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(cards)));
 if(epoch!==cryptoEpoch||!emergency)throw new Error("The emergency card locked before saving. Unlock it and try again.");
 const previous=emergency.cipher;
 commit(d=>{
  if(!d.emergency||d.emergency.data!==previous)throw new Error("The emergency card changed in another window. Lock and unlock it, then try again.");
  d.emergency={...d.emergency,iv:b64encode(iv),data:b64encode(cipher)};
 });
 emergency={cards,key,cipher:db.emergency.data};touchLock();
}
function emergencyDialog(index){
 if(!emergency)return;
 const editing=index!==undefined;
 const c=editing?emergency.cards[index]:{};
 openDialog(editing?"Edit emergency information":"Add to emergency card",'<form id="emergency-form"><p class="small">Don\'t enter Social Security numbers. Pocket Mom doesn\'t store document scans.</p>'
 +EMERGENCY.map(([k,l,t])=>t==="blood"?field(k,l,c[k]||"","select",{options:[["","Unknown or not added"],...["A+","A-","B+","B-","AB+","AB-","O+","O-"].map(x=>[x,x])]}):field(k,l,c[k]||"",t,{required:k==="name",max:1000})).join("")
 +'<p class="error" data-dialog-error role="alert"></p><div class="actions stack"><button class="primary" type="submit">Save encrypted information</button>'
 +(editing?'<button type="button" class="danger" id="delete-emergency-person">Remove this person</button>':'')+'</div></form>');
 $("#emergency-form").onsubmit=async e=>{
  e.preventDefault();const btn=e.submitter;if(btn)btn.disabled=true;
  try{
   if(!emergency)throw new Error("The emergency card is locked.");
   const v=values(e.target),card={};
   for(const [k] of EMERGENCY)card[k]=v[k]||"";
   if(!card.name)throw new Error("Add a name or nickname.");
   const cards=structuredClone(emergency.cards);
   if(editing)cards[index]=card;else cards.push(card);
   await saveEmergency(cards);closeDialog();render();toast("Emergency card saved and encrypted.");
  }catch(err){showError(err);if(btn)btn.disabled=false;}
 };
 if(editing)$("#delete-emergency-person").onclick=async()=>{
  const snapshot=cryptoEpoch;
  if(await confirmBox("Remove this person?","This removes their information from the emergency card.","Remove person")){
   try{if(snapshot!==cryptoEpoch||!emergency)throw new Error("The emergency card is locked.");await saveEmergency(emergency.cards.filter((_,i)=>i!==index));render();}catch(err){showError(err);}
  }
 };
}
function moviesView(){
 return heading("Movies & shows","Three choices. Then the remote can rest.")
 +'<form id="movie-form" class="panel" novalidate></form><div id="movie-results" hidden></div>';
}

function giftsPrint(){
 return db.people.length?sortedPeople().map(p=>'<section class="print-block"><h2>'+esc(p.name)+'</h2><p>'+esc(countdown(p))+'</p><p>'+esc(budgetText(p))+'</p>'+ (p.gifts.length?'<ul>'+p.gifts.map(g=>'<li><b>'+esc(g.idea)+'</b>'+(g.price!==""?" — "+money(g.price):"")+' ('+esc((STATUSES.find(s=>s[0]===g.status)||STATUSES[0])[1])+')'+(g.note?'<br>'+esc(g.note):'')+(g.link?'<br>'+esc(g.link):'')+'</li>').join("")+'</ul>':'<p>No gift ideas.</p>')+'</section>').join(""):"<p>No gifts or birthdays saved.</p>";
}
function sizesPrint(privateAllergies){
 return db.kids.length?db.kids.map(k=>'<section class="print-block"><h2>'+esc(k.name)+'</h2>'+dl([["Clothing",k.clothing],["Pants",k.pants],["Shoes",k.shoes],["Brands that fit",k.brands],["Favorites",k.favorites],["Allergies",privateAllergies===false?"":k.allergies],["Last updated",formatDate(k.updated)]])+'</section>').join(""):"<p>No size cards saved.</p>";
}
function emergencyPrint(){
 return emergency?emergency.cards.map(c=>'<section class="print-block"><h2>'+esc(c.name)+'</h2>'+dl(EMERGENCY.slice(1).map(([k,l])=>[l,c[k]]))+ '</section>').join("")+'<p>Personal reference only. Not medical advice.</p>':"";
}
function settingsView(){
 return heading("Settings")
 +'<section class="panel"><h2>Back up your Pocket Mom</h2><p>If you lose your phone or clear your browser data, this information is gone unless you saved a backup.</p><button type="button" class="primary full" data-action="backup">Download backup</button><p class="small">The emergency card stays encrypted in the backup. The rest of the file is readable, so keep it somewhere private.</p></section>'
 +'<section class="panel"><h2>Restore a backup</h2><p>Restoring replaces everything currently in Pocket Mom on this device.</p><div class="field"><label for="restore-file">Backup file (.json)</label><input type="file" id="restore-file" accept=".json,application/json"></div></section>'
 +'<section class="panel"><h2>Print</h2><p>Print your gifts, kids\' sizes and selected sitter details.</p><form id="print-form">'
 +'<label class="check"><input type="checkbox" name="print" value="gifts" checked><span>Gifts and birthdays</span></label>'
 +'<label class="check"><input type="checkbox" name="print" value="sizes" checked><span>Kids\' size cards</span></label>'
 +'<label class="check"><input type="checkbox" name="print" value="sitter" checked><span>Selected sitter details</span></label>'
 +'</form><button type="button" class="secondary full" data-action="print-all">Print selected lists</button><p class="small">To print your emergency card, unlock it and use Print emergency card there.</p></section>'
 +installHTML()
 +'<section class="panel"><h2>Your privacy</h2><p><b>Everything stays on this phone. We never see it.</b></p><p>No account, no ads and no analytics in Pocket Mom. The emergency card is encrypted. Your other lists are stored without encryption in this browser, so lock your phone.</p><p>Made for adults. Nicknames are enough for kids.</p></section>'
 +'<section class="panel"><h2>Delete everything</h2><p>This removes all Pocket Mom lists and your emergency card from this device.</p><button type="button" class="danger full" data-action="delete-all">Delete everything</button></section>';
}
function route(){return (location.hash||"#home").slice(1).split("/")[0]||"home";}
let previousRoute="home";
function render(){
 const r=route();
 let h;
 if(r==="gifts")h=giftsView((location.hash.split("/")[1])||"");
 else if(r==="sizes")h=sizesView();
 else if(r==="sitter")h=sitterView();
 else if(r==="movies")h=moviesView();
 else if(r==="emergency")h=emergencyView();
 else if(r==="settings")h=settingsView();
 else h=home();
 app.innerHTML='<p id="app-error" class="error" role="alert">'+esc(loadError)+'</p>'+h;
 document.querySelectorAll(".bottom-nav a").forEach(a=>{
  if(a.getAttribute("href")==="#"+r)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
 });
 if(r==="sitter"){
  const f=$("#sitter-form");
  f.addEventListener("submit",e=>{e.preventDefault();attempt(()=>{saveSitter();toast("Sitter sheet saved.");});});
  f.addEventListener("input",()=>attempt(()=>{saveSitter();updateSitterPreview();}));
  f.addEventListener("change",()=>attempt(()=>{saveSitter();updateSitterPreview();}));
  updateSitterPreview();
 }
 if(r==="movies"){
  MCMovies.mount($("#movie-form"),$("#movie-results"),{
   initial:db.movies||{},
   onPick:o=>attempt(()=>commit(d=>{d.movies=o;})),
   onPrint:()=>{
    const clone=$("#movie-results").cloneNode(true);
    clone.querySelectorAll(".mv-actions,.mv-prompt").forEach(x=>x.remove());
    printHTML("Movie night",clone.innerHTML);
   }
  });
 }
 if(r==="emergency")bindEmergency();
 if(r==="settings")$("#restore-file").addEventListener("change",restoreFile);
}
function bindEmergency(){
 const create=$("#emergency-create"),unlock=$("#emergency-unlock");
 if(create)create.onsubmit=async e=>{
  e.preventDefault();const btn=create.querySelector("button");btn.disabled=true;
  const epoch=cryptoEpoch;
  try{
   const pin=$("#pin-new").value;
   if(!/^\d{6,12}$/.test(pin))throw new Error("Use a PIN with 6 to 12 numbers.");
   if(pin!==$("#pin-confirm").value)throw new Error("The two PINs don't match.");
   if(!$("#pin-understand").checked)throw new Error("Confirm that you understand there's no PIN reset.");
   const result=await encryptCard([],pin);
   if(epoch!==cryptoEpoch||route()!=="emergency")throw new Error("Setup was interrupted. Please try again.");
   commit(d=>{if(d.emergency)throw new Error("An emergency card already exists.");d.emergency=result.vault;});
   emergency={cards:[],key:result.key,cipher:result.vault.data};touchLock();render();emergencyDialog();
  }catch(err){showError(err);btn.disabled=false;}
 };
 if(unlock)unlock.onsubmit=async e=>{
  e.preventDefault();const btn=unlock.querySelector("button");btn.disabled=true;
  const epoch=cryptoEpoch;
  try{
   fresh();const vault=db.emergency;if(!vault)throw new Error("There's no emergency card saved.");
   const result=await decryptCard(vault,$("#pin-unlock").value);
   if(epoch!==cryptoEpoch||route()!=="emergency")throw new Error("Unlocking was interrupted. Please try again.");
   emergency={...result,cipher:vault.data};touchLock();render();
  }catch(err){showError(err);btn.disabled=false;if($("#pin-unlock")){$("#pin-unlock").value="";$("#pin-unlock").focus();}}
 };
}
async function restoreFile(e){
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>20*1024*1024)throw new Error("This file is too large to be a Pocket Mom backup.");
  let parsed;
  try{parsed=JSON.parse(await file.text());}catch(err){throw new Error("This file couldn't be read. Choose a backup downloaded from Pocket Mom.");}
  if(!parsed||parsed.app!=="Pocket Mom"&&parsed.app!=="Mom Catalog Pocket")throw new Error("This isn't a Pocket Mom backup.");
  const restored=validate(parsed.data);
  e.target.value="";
  if(await confirmBox("Restore this backup?","Everything currently saved in Pocket Mom on this device will be replaced by this backup. Your emergency card, if included, will still need its original PIN.","Replace with backup")){
   lock(false);
   commit(d=>{Object.keys(d).forEach(k=>delete d[k]);Object.assign(d,restored);},true);
   render();toast("Backup restored.");
  }
 }catch(err){e.target.value="";showError(err);}
}
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-action]");if(!b)return;
 const a=b.dataset.action,id=b.dataset.id;
 try{
  if(a==="quick")giftDialog(b.dataset.person||"");
  else if(a==="add-person")personDialog();
  else if(a==="edit-person")personDialog(id);
  else if(a==="edit-gift")giftDialog(b.dataset.person,id);
  else if(a==="calendar"){const p=db.people.find(x=>x.id===id);if(p)calendar(p);}
  else if(a==="print-gifts")printHTML("Gifts & birthdays",giftsPrint());
  else if(a==="add-kid")kidDialog();
  else if(a==="edit-kid")kidDialog(id);
  else if(a==="print-sizes")printHTML("Kids' size cards",sizesPrint());
  else if(a==="sitter-fill"){
   const f=$("#sitter-form");
   const kids=db.kids.map(k=>k.name).join(", ");
   const allergies=db.kids.filter(k=>k.allergies).map(k=>k.name+": "+k.allergies).join("\n");
   if(f.elements["s-kids"].value.trim()||f.elements["s-allergies"].value.trim()){
    if(!await confirmBox("Replace kids and allergy details?","This replaces the kids and allergies fields on your sitter sheet with information from your size cards.","Replace details"))return;
   }
   commit(d=>{if(!d.sitter)return;d.sitter.fields.kids=kids;d.sitter.fields.allergies=allergies;});
   render();toast("Added from size cards.");
  }
  else if(a==="sitter-copy"||a==="sitter-print"){
   const rows=selectedSitter(saveSitter());
   if(!rows.length)throw new Error("Check and fill in at least one detail to share.");
   if(a==="sitter-copy")await copyText("Sitter sheet\n\n"+rows.map(([k,v])=>k+":\n"+v).join("\n\n"));
   else printHTML("Sitter sheet",dl(rows));
  }
  else if(a==="lock")lock(true);
  else if(a==="add-emergency")emergencyDialog();
  else if(a==="edit-emergency")emergencyDialog(Number(b.dataset.index));
  else if(a==="print-emergency"){if(emergency)printHTML("Emergency card",emergencyPrint());}
  else if(a==="delete-emergency"){
   if(await confirmBox("Delete the emergency card?","This permanently deletes the emergency card from this device. You can then create a new one. Backups you downloaded earlier won't change.","Delete emergency card")){
    lock(false);commit(d=>{d.emergency=null;});render();toast("Emergency card deleted.");
   }
  }
  else if(a==="backup"){
   if(loadError)throw new Error(loadError);
   fresh();
   download("mom-catalog-pocket-"+today()+".json",JSON.stringify({app:"Pocket Mom",exportedAt:new Date().toISOString(),data:db},null,2),"application/json");
   toast("Backup downloaded.");
  }
  else if(a==="print-all"){
   const selected=Array.from(document.querySelectorAll('#print-form input:checked')).map(x=>x.value);
   if(!selected.length)throw new Error("Choose at least one list to print.");
   let h="";
   if(selected.includes("gifts"))h+='<h2 class="print-section">Gifts & birthdays</h2>'+giftsPrint();
   if(selected.includes("sizes"))h+='<h2 class="print-section">Kids\' size cards</h2>'+sizesPrint();
   if(selected.includes("sitter"))h+='<h2 class="print-section">Sitter sheet</h2>'+(selectedSitter(db.sitter).length?dl(selectedSitter(db.sitter)):"<p>No sitter details selected.</p>");
   printHTML("Pocket Mom",h);
  }
  else if(a==="delete-all"){
   if(await confirmBox("Delete everything in Pocket Mom?","All people, gifts, photos, sizes, sitter details and your emergency card will be deleted from this device. This can't be undone.","Delete everything")){
    lock(false);
    try{localStorage.removeItem(KEY);}catch(err){throw new Error("This browser didn't allow Pocket Mom to delete its data.");}
    db=empty();loadError="";$("#print-area").innerHTML="";render();toast("Everything in Pocket Mom was deleted.");
   }
  }
  else if(a==="install"&&installEvent){
   const ev=installEvent;installEvent=null;await ev.prompt();await ev.userChoice;render();
  }
 }catch(err){showError(err);}
});
document.addEventListener("change",e=>{
 const s=e.target.closest("[data-status]");if(!s)return;
 attempt(()=>{commit(d=>{const p=d.people.find(x=>x.id===s.dataset.person),g=p&&p.gifts.find(x=>x.id===s.dataset.status);if(!g)throw new Error("This gift was deleted.");g.status=s.value;});toast("Gift status saved.");});
});
window.addEventListener("hashchange",()=>{
 lock(false);closeDialog();previousRoute=route();render();window.scrollTo(0,0);app.focus({preventScroll:true});
});
window.addEventListener("storage",e=>{
 if(e.key===KEY||e.key===null){
  load();
  // Keep emergency information locked if another tab changes the stored data.
  if(emergency&&(!db.emergency||db.emergency.data!==emergency.cipher))lock(false);
  if(!dialog.open&&route()!=="sitter"&&route()!=="movies")render();
 }
});
document.addEventListener("visibilitychange",()=>{
 if(document.visibilityState==="hidden"){
  if(route()==="emergency")lock(true);
 }else{
  fresh();
 }
});
window.addEventListener("pagehide",()=>lock(false));
["pointerdown","keydown","input"].forEach(ev=>document.addEventListener(ev,touchLock,{passive:true}));
window.addEventListener("beforeinstallprompt",e=>{
 e.preventDefault();installEvent=e;
 if(!dialog.open&&(route()==="settings"||route()==="home")){
  const opened=!!document.querySelector("#app details.fold[open]");
  render();if(opened){const d=document.querySelector("#app details.fold");if(d)d.open=true;}
 }
});
function online(){$("#connection").hidden=navigator.onLine;}
window.addEventListener("online",online);window.addEventListener("offline",online);
load();render();online();
if("serviceWorker" in navigator){
 window.addEventListener("load",()=>navigator.serviceWorker.register("/pocket/sw.js",{scope:"/pocket/"}).catch(()=>{$("#offline-error").hidden=false;}));
}
})();
