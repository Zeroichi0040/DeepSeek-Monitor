"use strict";
importScripts("core.js");
const {normalizeSettings,retentionKeys}=DSMCore;
const PREFIX="capture:";
let queue=Promise.resolve();
chrome.storage.local.setAccessLevel({accessLevel:"TRUSTED_CONTEXTS"}).catch(()=>{});
function isChat(sender){try{return sender.frameId===0&&new URL(sender.url).origin==="https://chat.deepseek.com";}catch{return false;}}
function isUI(sender){return sender.url===chrome.runtime.getURL("popup.html");}
async function config(){const local=(await chrome.storage.local.get("settings")).settings||{},session=(await chrome.storage.session.get("auto")).auto;return normalizeSettings({...local,auto:local.remember?local.auto:session===true});}
function valid(r){return r&&typeof r.id==="string"&&/^[a-f0-9-]{36}$/i.test(r.id)&&["latest","longest","beforeRewrite"].every(k=>typeof r[k]==="string"&&r[k].length<=20000)&&["latestMarkdown","longestMarkdown","beforeRewriteMarkdown"].every(k=>r[k]===undefined||(typeof r[k]==="string"&&r[k].length<=20000))&&["latestLength","longestLength","beforeRewriteLength","rewrites","createdAt","updatedAt"].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&typeof r.path==="string"&&r.path.length<=512;}
async function trim(incoming){const all=await chrome.storage.local.get(null),s=await config(),remove=retentionKeys(all,incoming,s.max);if(remove.length)await chrome.storage.local.remove(remove);return !incoming||!remove.includes(PREFIX+incoming.id);}
async function save(r){
 const key=PREFIX+r.id,old=(await chrome.storage.local.get(key))[key];if(old&&old.updatedAt>r.updatedAt)return;
 const clean={};for(const k of ["id","path","createdAt","updatedAt","rewrites","latest","latestLength","longest","longestLength","beforeRewrite","beforeRewriteLength","latestMarkdown","longestMarkdown","beforeRewriteMarkdown"])if(r[k]!==undefined)clean[k]=r[k];
 if(await trim(clean))await chrome.storage.local.set({[key]:clean});
}
async function changeConfig(patch){
 if(!patch||typeof patch!=="object")throw Error("Invalid settings");
 const settings=normalizeSettings({...await config(),...patch});
 await chrome.storage.session.set({auto:settings.auto});
 await chrome.storage.local.set({settings:{...settings,auto:settings.remember&&settings.auto}});
 await trim();
 const tabs=await chrome.tabs.query({});
 await Promise.allSettled(tabs.filter(t=>t.id!=null).map(t=>chrome.tabs.sendMessage(t.id,{type:"configChanged",settings},{frameId:0})));
 return {settings};
}
async function relay(sender,type){const tab=sender.tab?.id!=null?sender.tab:(await chrome.tabs.query({active:true,currentWindow:true}))[0];if(tab?.id==null)throw Error("No active tab");return {status:await chrome.tabs.sendMessage(tab.id,{type},{frameId:0})};}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(sender.id!==chrome.runtime.id||!message||typeof message!=="object")return;
 const ui=isUI(sender),chat=isChat(sender);let job;
 if(message.type==="save"&&chat&&valid(message.record))job=()=>save(message.record);
 else if(message.type==="getConfig"&&(ui||chat))job=async()=>({settings:await config()});
 else if(message.type==="setConfig"&&ui)job=()=>changeConfig(message.patch);
 else if(["status","start","stop","closePanel"].includes(message.type)&&ui)job=()=>relay(sender,message.type);
 else if(message.type==="clear"&&ui)job=async()=>{const all=await chrome.storage.local.get(null);await chrome.storage.local.remove(Object.keys(all).filter(k=>k.startsWith(PREFIX)));};
 else return;
 queue=queue.catch(()=>{}).then(job);queue.then(result=>reply({ok:true,...result}),e=>reply({ok:false,error:String(e.message||e)}));return true;
});