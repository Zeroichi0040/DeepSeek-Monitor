"use strict";
const PREFIX = "capture:";
const MAX = 25;
let queue = Promise.resolve();
chrome.storage.local.setAccessLevel({accessLevel:"TRUSTED_CONTEXTS"}).catch(()=>{});
function isChat(sender) {
  try {return sender.frameId === 0 && new URL(sender.url).origin === "https://chat.deepseek.com";}
  catch {return false;}
}
function valid(r) {
  return r && typeof r.id === "string" && /^[a-f0-9-]{36}$/i.test(r.id) &&
    ["latest","longest","beforeRewrite"].every(k=>typeof r[k]==="string" && r[k].length<=20000) &&
    ["latestLength","longestLength","beforeRewriteLength","rewrites","createdAt","updatedAt"].every(k=>Number.isSafeInteger(r[k]) && r[k]>=0) &&
    typeof r.path==="string" && r.path.length<=512;
}
async function save(r) {
  const key=PREFIX+r.id;
  const old=(await chrome.storage.local.get(key))[key];
  if (old && old.updatedAt>r.updatedAt) return;
  if (!old) {
    const all=await chrome.storage.local.get(null);
    const keys=Object.keys(all).filter(k=>k.startsWith(PREFIX)).sort((a,b)=>all[b].updatedAt-all[a].updatedAt);
    if (keys.length>=MAX) await chrome.storage.local.remove(keys.slice(MAX-1));
  }
  const clean={id:r.id,path:r.path,createdAt:r.createdAt,updatedAt:r.updatedAt,rewrites:r.rewrites,
    latest:r.latest,latestLength:r.latestLength,longest:r.longest,longestLength:r.longestLength,
    beforeRewrite:r.beforeRewrite,beforeRewriteLength:r.beforeRewriteLength};
  await chrome.storage.local.set({[key]:clean});
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (sender.id!==chrome.runtime.id) return;
  let job;
  if (message.type==="save" && isChat(sender) && valid(message.record)) job=()=>save(message.record);
  else if (message.type==="clear" && sender.url===chrome.runtime.getURL("popup.html")) job=async()=>{
    const all=await chrome.storage.local.get(null);
    await chrome.storage.local.remove(Object.keys(all).filter(k=>k.startsWith(PREFIX)));
  };
  else return;
  queue=queue.catch(()=>{}).then(job);
  queue.then(()=>reply({ok:true}),e=>reply({ok:false,error:String(e.message||e)}));
  return true;
});
