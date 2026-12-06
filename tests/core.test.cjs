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
