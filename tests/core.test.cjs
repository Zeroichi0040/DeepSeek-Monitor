const {test}=require("node:test");
const assert=require("node:assert/strict");
const {evolve}=require("../core.js");
test("append updates latest without rewrite",()=>{
 const r=evolve(evolve(null,"hello",1),"hello world",2);
 assert.equal(r.latest,"hello world");assert.equal(r.rewrites,0);
});
test("a longer replacement still preserves the old snapshot",()=>{
 const r=evolve(evolve(null,"original",1),"Replacement is much longer",2);
 assert.equal(r.beforeRewrite,"original");assert.equal(r.rewrites,1);
});
test("shorter replacement preserves longest",()=>{
 const r=evolve(evolve(null,"original response",1),"short",2);
 assert.equal(r.longest,"original response");assert.equal(r.beforeRewrite,"original response");
});
test("empty and duplicate updates leave previous state untouched",()=>{
 const r=evolve(null,"hello",1);
 assert.equal(evolve(r,"",2),r);assert.equal(evolve(r,"hello",3),r);
});
test("capture is bounded and records original length",()=>{
 const r=evolve(null,"a".repeat(20001),1);
 assert.equal(r.latest.length,20000);assert.equal(r.latestLength,20001);
});

const {normalizeSettings,retentionKeys,snapshotVersion,matchesSearch}=require("../core.js");
test("Markdown snapshots follow plain text",()=>{const r=evolve(evolve(null,"hello",1,"**hello**"),"bye",2,"*bye*");assert.equal(r.beforeRewriteMarkdown,"**hello**");assert.equal(r.latestMarkdown,"*bye*");assert.equal(r.longestMarkdown,"**hello**");});
test("settings default to manual and clamp retention",()=>{assert.equal(normalizeSettings().auto,false);assert.equal(normalizeSettings({max:999}).max,250);assert.equal(normalizeSettings({position:"bad"}).position,"right");});
test("retention evicts oldest and respects byte budget",()=>{const all={"capture:a":{id:"a",updatedAt:1,latest:"a"},"capture:b":{id:"b",updatedAt:2,latest:"b"}};assert.deepEqual(retentionKeys(all,{id:"c",updatedAt:3,latest:"c"},2),["capture:a"]);assert.equal(retentionKeys(all,null,25,1).length,2);});
test("viewer selects saved rewrite and searches all snapshots",()=>{assert.equal(snapshotVersion({beforeRewrite:"original"}),"beforeRewrite");assert.equal(snapshotVersion({longest:"hello"}),"longest");assert.equal(matchesSearch({beforeRewrite:"Hello World"},"WORLD"),true);});
