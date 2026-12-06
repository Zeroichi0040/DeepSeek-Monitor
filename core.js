(() => {
"use strict";
/* Pure snapshot reducer. No browser APIs. */
function evolve(previous, raw, now, markdown) {
  const limit = 20000;
  const text = raw.slice(0, limit);
  const length = raw.length;
  const md = typeof markdown === 'string' ? markdown.slice(0,limit) : undefined;
  if (!raw.trim() || (previous && previous.latest === text && previous.latestLength === length && (md === undefined || previous.latestMarkdown === md))) return previous;
  const old = previous || {latest:"",latestLength:0,longest:"",longestLength:0,beforeRewrite:"",beforeRewriteLength:0,rewrites:0};
  const rewrite = !!old.latest && (!text.startsWith(old.latest) || length < old.latestLength);
  const preserve = rewrite && old.latestLength >= old.beforeRewriteLength;
  const peak = length >= old.longestLength;
  return {...old,latest:text,latestLength:length,longest:peak?text:old.longest,longestLength:peak?length:old.longestLength,
    beforeRewrite:preserve?old.latest:old.beforeRewrite,beforeRewriteLength:preserve?old.latestLength:old.beforeRewriteLength,
    latestMarkdown:md,longestMarkdown:peak?md:old.longestMarkdown,beforeRewriteMarkdown:preserve?old.latestMarkdown:old.beforeRewriteMarkdown,
    rewrites:old.rewrites+Number(rewrite),updatedAt:now};
}
function normalizeSettings(raw={}){return {floating:raw.floating!==false,auto:raw.auto===true,remember:raw.remember===true,position:["right","left","top-right","top-left"].includes(raw.position)?raw.position:"right",max:Number.isInteger(raw.max)?Math.min(250,Math.max(1,raw.max)):25};}
function retentionKeys(all,incoming,max,budget=8*1024*1024){const merged={...all};if(incoming)merged["capture:"+incoming.id]=incoming;let used=0,count=0;return Object.keys(merged).filter(k=>k.startsWith("capture:")).sort((a,b)=>merged[b].updatedAt-merged[a].updatedAt).filter(k=>{const size=3*(k.length+JSON.stringify(merged[k]).length);if(count>=max||used+size>budget)return true;used+=size;count++;return false;});}
function snapshotVersion(r){return r?.beforeRewrite?"beforeRewrite":r?.longest?"longest":"latest";}
function matchesSearch(r,q){const n=q.trim().toLowerCase();return !n||[r.latest,r.longest,r.beforeRewrite,r.path].some(x=>typeof x==="string"&&x.toLowerCase().includes(n));}
const api={evolve,normalizeSettings,retentionKeys,snapshotVersion,matchesSearch};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else globalThis.DSMCore=api;

})();
