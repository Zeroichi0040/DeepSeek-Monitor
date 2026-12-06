"use strict";
const $=id=>document.getElementById(id);
let tabId, armed=false, records=[], lastSelected="";
async function status(command="status") {
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    tabId=tab?.id;
    if (tabId==null) throw Error("No active tab");
    const s=await chrome.tabs.sendMessage(tabId,{type:command});
    if (!s) throw Error("No recorder");
    armed=s.armed;
    $("toggle").disabled=false;
    $("toggle").textContent=armed?"Stop recording":"Start recording";
    $("status").textContent=(armed?"Recording this tab":"Recording off")+
      (s.selectorFound?" · answer detected":" · no answer detected")+
      (s.error?" · "+s.error:"");
  } catch {
    armed=false; $("toggle").disabled=true;
    $("status").textContent="Open or refresh chat.deepseek.com to start recording.";
  }
}
function preview() {
  const r=records.find(x=>x.id===$("records").value);
  const key=$("version").value;
  const text=r?.[key] || "";
  $("preview").value=text;
  $("detail").textContent=r?new Date(r.updatedAt).toLocaleString()+" · "+r.rewrites+" rewrite(s)"+
    ((r[key+"Length"]||0)>text.length?" · truncated to 20,000 characters":""):"";
  $("copy").disabled=$("export").disabled=!text;
}
async function history() {
  const all=await chrome.storage.local.get(null);
  records=Object.entries(all).filter(([key])=>key.startsWith("capture:")).map(([,value])=>value).sort((a,b)=>b.updatedAt-a.updatedAt);
  const selected=$("records").value || lastSelected;
  $("records").replaceChildren();
  if (!records.length) $("records").add(new Option("No captures",""));
  for (const r of records) $("records").add(new Option(new Date(r.updatedAt).toLocaleTimeString()+" · "+(r.longest||r.latest).replace(/\s+/g," ").slice(0,65),r.id));
  if (records.some(r=>r.id===selected)) $("records").value=selected;
  lastSelected=$("records").value;
  preview();
}
$("toggle").onclick=async()=>{await status(armed?"stop":"start");await history();};
$("refresh").onclick=async()=>{await status();await history();};
$("records").onchange=()=>{lastSelected=$("records").value;preview();};
$("version").onchange=preview;
$("copy").onclick=async()=>{
  try {await navigator.clipboard.writeText($("preview").value);$("notice").textContent="Copied.";}
  catch {$("notice").textContent="Clipboard unavailable; select and copy manually.";}
};
$("export").onclick=()=>{
  const url=URL.createObjectURL(new Blob([$("preview").value],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="deepseek-monitor-"+Date.now()+".txt";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$("clear").onclick=async()=>{
  if (!confirm("Delete all saved replies? Stop recording in any active tabs first; ongoing recording can repopulate history.")) return;
  try {const r=await chrome.runtime.sendMessage({type:"clear"});if(!r?.ok)throw Error(r?.error||"Clear failed");await history();$("notice").textContent="History cleared.";}
  catch(e){$("notice").textContent=e.message;}
};
chrome.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&Object.keys(changes).some(k=>k.startsWith("capture:")))history().catch(e=>$("notice").textContent=e.message);});
status();history().catch(e=>$("notice").textContent=e.message);
