/* Pure snapshot reducer. No browser APIs. */
function evolve(previous, raw, now) {
  const limit = 20000;
  const text = raw.slice(0, limit);
  const length = raw.length;
  if (!raw.trim() || (previous && previous.latest === text && previous.latestLength === length)) return previous;
  const old = previous || {latest:"",latestLength:0,longest:"",longestLength:0,beforeRewrite:"",beforeRewriteLength:0,rewrites:0};
  const rewrite = !!old.latest && (!text.startsWith(old.latest) || length < old.latestLength);
  const preserve = rewrite && old.latestLength >= old.beforeRewriteLength;
  const peak = length >= old.longestLength;
  return {...old,latest:text,latestLength:length,longest:peak?text:old.longest,longestLength:peak?length:old.longestLength,
    beforeRewrite:preserve?old.latest:old.beforeRewrite,beforeRewriteLength:preserve?old.latestLength:old.beforeRewriteLength,
    rewrites:old.rewrites+Number(rewrite),updatedAt:now};
}
if (typeof module !== "undefined" && module.exports) module.exports = {evolve};
else globalThis.DSMCore = {evolve};
