"use strict";
const $=id=>document.getElementById(id);
const {snapshotVersion,matchesSearch}=DSMCore;
let armed=false,records=[],selected="",version="latest",chosen=false,seq=0;
if(window.self!==window.top){document.body.classList.add("embedded");$("close").hidden=false;}
async function rpc(type,extra={}){const r=await chrome.runtime.sendMessage({type,...extra});if(!r?.ok)throw Error(r?.error||"Request failed");return r;}
function notice(s){$("notice").textContent=s;}
async function status(command="status"){
 try{const {status:s}=await rpc(command);if(!s)throw Error("No recorder");armed=s.armed;$("toggle").disabled=false;$("toggle").textContent=armed?"Stop recording":"Start recording";$("status").textContent=(armed?"● Recording this tab":"Recording off")+(s.selectorFound?" · answer detected":" · no answer detected")+(s.error?" · "+s.error:"");}
 catch(e){armed=false;$("toggle").disabled=true;$("status").textContent="Cannot connect to recorder. Refresh DeepSeek and try again.";notice(String(e.message||e));}
}
function preview(){
 const r=records.find(x=>x.id===selected);if(!chosen)version=snapshotVersion(r);
 const plain=r?.[version]||"",md=r?.[version+"Markdown"],markdown=$("format").value==="markdown",text=markdown&&typeof md==="string"?md:plain;
 $("preview").value=text;
 for(const b of $("versions").querySelectorAll("button")){const k=b.dataset.version;b.setAttribute("aria-pressed",String(k===version));b.disabled=!r||!r[k];}
 $("detail").textContent=r?new Date(r.updatedAt).toLocaleString()+" · "+r.rewrites+" rewrite(s)"+((r[version+"Length"]||0)>plain.length?" · text truncated":"")+(markdown&&typeof md!=="string"?" · Markdown unavailable for this snapshot":markdown?" · reconstructed Markdown":""):"";
 $("copy").disabled=$("export").disabled=!text;$("export").textContent=markdown&&typeof md==="string"?"Export MD":"Export TXT";
}
function filter(){
 const hits=records.filter(r=>matchesSearch(r,$("search").value)),old=selected;
 $("records").replaceChildren();if(!hits.length)$("records").add(new Option("No matching captures",""));
 for(const r of hits)$("records").add(new Option(new Date(r.updatedAt).toLocaleTimeString()+" · "+(r.longest||r.latest).replace(/\s+/g," ").slice(0,65),r.id));
 selected=hits.some(r=>r.id===old)?old:hits[0]?.id||"";if(old!==selected)chosen=false;$("records").value=selected;$("count").textContent=hits.length+" of "+records.length+" saved replies";preview();
}
async function history(){const id=++seq,all=await chrome.storage.local.get(null);if(id!==seq)return;records=Object.entries(all).filter(([k])=>k.startsWith("capture:")).map(([,v])=>v).sort((a,b)=>b.updatedAt-a.updatedAt);filter();}
async function loadSettings(){const {settings:s}=await rpc("getConfig");for(const k of ["floating","auto","remember"])$(k).checked=s[k];$("position").value=s.position;$("max").value=s.max;}
$("settingsToggle").onclick=async()=>{const open=$("settings").hidden;$("settings").hidden=!open;$("settingsToggle").setAttribute("aria-expanded",String(open));if(open)try{await loadSettings();}catch(e){notice(e.message);}};
$("saveSettings").onclick=async()=>{try{const max=Number($("max").value);if(!Number.isInteger(max)||max<1||max>250){notice("Enter a limit between 1 and 250.");return;}const patch={max,position:$("position").value};for(const k of ["floating","auto","remember"])patch[k]=$(k).checked;await rpc("setConfig",{patch});notice("Settings saved.");await status();await history();}catch(e){notice(e.message);}};
$("close").onclick=()=>rpc("closePanel").catch(e=>notice(e.message));
$("toggle").onclick=async()=>{await status(armed?"stop":"start");await history();};
$("refresh").onclick=async()=>{await status();await history();};
$("search").oninput=filter;$("records").onchange=()=>{selected=$("records").value;chosen=false;preview();};
for(const b of $("versions").querySelectorAll("button"))b.onclick=()=>{version=b.dataset.version;chosen=true;preview();};
$("format").onchange=preview;
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText($("preview").value);notice("Copied.");}catch{$("preview").focus();$("preview").select();try{if(document.execCommand("copy")){notice("Copied.");return;}}catch{}notice("Clipboard unavailable; text selected for manual copying.");}};
$("export").onclick=()=>{const ext=$("export").textContent==="Export MD"?"md":"txt",url=URL.createObjectURL(new Blob([$("preview").value],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="deepseek-monitor-"+Date.now()+"."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$("clear").onclick=async()=>{if(!confirm("Delete all saved replies? Stop recording in other tabs first; active recording can repopulate history."))return;try{if(armed)await status("stop");await rpc("clear");await history();notice("History cleared.");}catch(e){notice(e.message);}};
chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&Object.keys(changes).some(k=>k.startsWith("capture:")))history().catch(e=>notice(e.message));});
status();history().catch(e=>notice(e.message));