const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("popup can initialize with shared core in same classic-script scope",async()=>{
 const nodes=new Map();
 const element=id=>{if(!nodes.has(id))nodes.set(id,{value:"",textContent:"",querySelectorAll:()=>[],replaceChildren(){},add(){}});return nodes.get(id);};
 const w={};w.self=w.top=w;
 const context=vm.createContext({window:w,document:{getElementById:element},Option:function(){},chrome:{runtime:{sendMessage:async()=>({ok:true,status:{armed:false,selectorFound:false}})},storage:{local:{get:async()=>({})},onChanged:{addListener(){}}}}});
 vm.runInContext(read("core.js"),context);
 vm.runInContext(read("popup.js"),context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(element("status").textContent,"Recording off · no answer detected");
 assert.equal(element("toggle").disabled,false);
 assert.equal(element("count").textContent,"0 of 0 saved replies");
});
test("worker imports core without colliding with global declarations",()=>{
 let listener;
 const context=vm.createContext({chrome:{runtime:{onMessage:{addListener(fn){listener=fn;}}},storage:{local:{setAccessLevel:async()=>{}}}}});
 context.importScripts=p=>vm.runInContext(read(p),context);
 vm.runInContext(read("background.js"),context);
 assert.equal(typeof listener,"function");
});
test("content and core compile in one classic-script scope",()=>{
 assert.doesNotThrow(()=>new vm.Script(read("core.js")+"\n"+read("content.js")));
});
