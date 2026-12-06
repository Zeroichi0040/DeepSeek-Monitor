(() => {
  "use strict";
  if (globalThis.__dsmLoaded) return;
  globalThis.__dsmLoaded = true;
  const {evolve} = globalThis.DSMCore;
  const excluded = '.ds-think-content, .ds-message--user, .ds-user-message, .fbb737a4, [data-message-author-role="user"], [data-message-role="user"], [data-role="user"], #dck-drawer, .dck-vis, .dck-mdprev';
  const skip = 'button, [role="button"], svg, [aria-hidden="true"], .dck-vis, .dck-mdprev, [data-dck-act]';
  const block = /^(P|DIV|LI|PRE|BLOCKQUOTE|H[1-6]|TR|SECTION|UL|OL)$/;
  const nodes = new WeakMap();
  const records = new Map();
  const pending = new Map();
  let armed = false, path = "", observer, timer, routeTimer, baseline, error = "", lastSaved = 0;
  let config=DSMCore.normalizeSettings(),automatic=false,suppressed=false,restartTimer,host,fab,panel,frame,disposed=false;
  function answerText(root) {
    const parts = [];
    const visit = n => {
      if (n.nodeType === Node.TEXT_NODE) { parts.push(n.nodeValue); return; }
      if (n.nodeType !== Node.ELEMENT_NODE || n.matches(skip) || n.hidden) return;
      if (n.tagName === "BR") {parts.push("\n"); return;}
      const separate = block.test(n.tagName);
      if (separate) parts.push("\n");
      for (const child of n.childNodes) visit(child);
      if (separate) parts.push("\n");
    };
    visit(root);
    return parts.join("").replace(/\n{3,}/g,"\n\n").trim();
  }
  function answerMarkdown(root) {
    function visit(n) {
      if(n.nodeType===Node.TEXT_NODE)return n.nodeValue.replace(/[\\*_[\]~]/g,"\\  function messageKey(el) {");
      if(n.nodeType!==Node.ELEMENT_NODE||n.matches(skip)||n.hidden)return "";
      const tag=n.tagName;
      if(tag==="BR")return "\n";
      if(tag==="PRE"){const code=n.querySelector("code")||n,v=code.textContent,lang=(String(code.className).match(/language-([\w+-]+)/)||[])[1]||"",f="\x60".repeat(Math.max(3,...(v.match(/\x60+/g)||[]).map(s=>s.length+1)));return "\n\n"+f+lang+"\n"+v+"\n"+f+"\n\n";}
      if(tag==="CODE"){const v=n.textContent,f="\x60".repeat(Math.max(1,...(v.match(/\x60+/g)||[]).map(s=>s.length+1)));return f+" "+v+" "+f;}
      const inner=[...n.childNodes].map(visit).join("");
      if(!inner.trim())return inner;
      if(tag==="STRONG"||tag==="B")return "**"+inner+"**";
      if(tag==="EM"||tag==="I")return "*"+inner+"*";
      if(tag==="DEL"||tag==="S")return "~~"+inner+"~~";
      if(/^H[1-6]$/.test(tag))return "\n\n"+"#".repeat(Number(tag[1]))+" "+inner.trim()+"\n\n";
      if(tag==="A"){const href=n.getAttribute("href")||"";return /^https?:\/\//i.test(href)?"["+inner+"]("+href.replace(/[()\s]/g,c=>encodeURIComponent(c))+")":inner;}
      if(tag==="LI"){const ol=n.parentElement?.tagName==="OL";const i=ol?[...n.parentElement.children].filter(x=>x.tagName==="LI").indexOf(n)+(Number(n.parentElement.getAttribute("start"))||1):0;return "\n"+(ol?i+". ":"- ")+inner.trim().replace(/\n/g,"\n  ")+"\n";}
      if(tag==="BLOCKQUOTE")return "\n\n"+inner.trim().split("\n").map(l=>"> "+l).join("\n")+"\n\n";
      if(tag==="HR")return "\n\n---\n\n";
      if(tag==="TD"||tag==="TH")return inner.trim()+" | ";
      return block.test(tag)?"\n"+inner+"\n":inner;
    }
    return visit(root).trim();
  }
  function messageKey(el) {
    const id = el.getAttribute("data-message-id");
    if (id) return "id:" + id;
    const item = el.closest("[data-virtual-list-item-key]");
    if (item) return "item:" + item.getAttribute("data-virtual-list-item-key") + ":" + [...item.querySelectorAll(".ds-message")].indexOf(el);
    if (!nodes.has(el)) nodes.set(el, crypto.randomUUID());
    return "node:" + nodes.get(el);
  }
  function current() {
    const roots = [...document.querySelectorAll(".ds-message .ds-markdown")].filter(el =>
      !el.closest(excluded) && !el.parentElement?.closest(".ds-markdown"));
    const last = roots.at(-1);
    const message = last?.closest(".ds-message");
    if (!message) return null;
    const raw = roots.filter(el => el.closest(".ds-message") === message).map(answerText).join("\n\n").trim();
    return {key:messageKey(message),raw,markdown:roots.filter(el=>el.closest(".ds-message")===message).map(answerMarkdown).join("\n\n").trim()};
  }
  function flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    for (const [id, record] of pending) {
      pending.delete(id);
      chrome.runtime.sendMessage({type:"save",record}).then(result => {
        if (!result?.ok) throw Error(result?.error || "Save failed");
        lastSaved = Date.now(); error = "";
      }).catch(e => {error = String(e.message || e);});
    }
  }
  function scan() {
    if (!armed) return;
    if (location.pathname !== path) {
      // DeepSeek assigns an ID to a brand-new conversation on the first send.
      if (path === "/" && /^\/a\/chat\/s\//.test(location.pathname)) path = location.pathname;
      else {const again=automatic&&!suppressed&&config.auto;stop();if(again){clearTimeout(restartTimer);restartTimer=setTimeout(()=>{if(config.auto&&!suppressed&&!disposed)start(true);},650);}return;}
    }
    const answer = current();
    if (!answer || !answer.raw) return;
    if (baseline && answer.key === baseline.key && answer.raw === baseline.raw && !records.has(answer.key)) return;
    let previous = records.get(answer.key);
    if (!previous && baseline && answer.key === baseline.key) {
      // The first change after arming establishes the new snapshot; do not save old history.
      baseline = null;
    }
    const next = evolve(previous, answer.raw, Date.now(), answer.markdown);
    if (!next || next === previous) return;
    const record = {...next,id:previous?.id || crypto.randomUUID(),createdAt:previous?.createdAt || Date.now(),path};
    records.set(answer.key,record);
    pending.set(record.id,record);
    // Capture every observed change in memory, but coalesce disk writes.
    if (!timer) timer = setTimeout(flush,250);
  }
  function start(auto=false) {
    clearTimeout(restartTimer);if(armed||disposed)return;automatic=auto;
    path = location.pathname;
    baseline = current();
    records.clear(); error = ""; lastSaved = 0;
    armed = true;
    observer = new MutationObserver(scan);
    observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true});
    renderButton();
    routeTimer = setInterval(() => {
      if (location.pathname !== path) scan();
    },500);
  }
  function stop() {
    armed = false;
    observer?.disconnect();
    clearInterval(routeTimer);
    flush();
    records.clear();automatic=false;renderButton();
  }
  function status() {
    return {armed,path:location.pathname,observed:records.size,lastSaved,error,selectorFound:!!current()};
  }
  function closePanel(){if(!panel)return;panel.hidden=true;fab.setAttribute("aria-expanded","false");frame.removeAttribute("src");}
  function mount(){
    if(host?.isConnected)return;
    host=document.createElement("div");host.id="dsm-floating-host";host.style.cssText="all:initial;position:fixed;z-index:2147483646;pointer-events:none";
    const shadow=host.attachShadow({mode:"closed"}),style=document.createElement("style");
    style.textContent="button{all:unset;box-sizing:border-box;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#293449;color:#e9efff;border:1px solid #64748b;box-shadow:0 4px 16px #0005;cursor:pointer;pointer-events:auto;font:700 20px system-ui}button:focus-visible{outline:2px solid #8bb8ff;outline-offset:3px}button[data-active=true]{border-color:#52c99b}button:hover{background:#354765}section{position:absolute;width:min(410px,calc(100vw - 24px));height:min(720px,calc(100vh - 150px));pointer-events:auto;background:#17191d;border:1px solid #444c5b;border-radius:14px;box-shadow:0 12px 40px #0007;overflow:hidden}section[hidden]{display:none}iframe{width:100%;height:100%;border:0;display:block}";
    fab=document.createElement("button");fab.type="button";fab.textContent="◷";fab.setAttribute("aria-label","Open DeepSeek Monitor");fab.setAttribute("aria-expanded","false");
    panel=document.createElement("section");panel.hidden=true;frame=document.createElement("iframe");frame.title="DeepSeek Monitor";frame.allow="clipboard-write";
    fab.onclick=()=>{if(!panel.hidden)closePanel();else{panel.hidden=false;fab.setAttribute("aria-expanded","true");frame.src=chrome.runtime.getURL("popup.html");}};
    panel.append(frame);shadow.append(style,panel,fab);document.documentElement.append(host);
  }
  function renderButton(){
    if(disposed)return;
    if(!config.floating){closePanel();host?.remove();return;}
    mount();const left=config.position.includes("left"),top=config.position.includes("top");
    Object.assign(host.style,{left:left?"16px":"auto",right:left?"auto":"16px",top:top?"80px":"auto",bottom:top?"auto":"92px"});
    Object.assign(panel.style,{left:left?"0":"auto",right:left?"auto":"0",top:top?"54px":"auto",bottom:top?"auto":"54px"});
    fab.dataset.active=String(armed);fab.title="DeepSeek Monitor — "+(armed?"recording":"off");
  }
  function applyConfig(next){
    if(disposed)return;
    const was=config.auto;config=DSMCore.normalizeSettings(next);
    if(was!==config.auto)suppressed=false;
    if(!config.auto){clearTimeout(restartTimer);if(automatic)stop();}
    else if(!suppressed&&!armed)start(true);
    renderButton();
  }
  let gotConfig=false;
  chrome.runtime.onMessage.addListener((message,sender,reply) => {
    if (sender.id !== chrome.runtime.id) return;
    if(message.type==="start"){suppressed=false;start(config.auto);}
    else if(message.type==="stop"){suppressed=true;clearTimeout(restartTimer);stop();}
    else if(message.type==="configChanged"){gotConfig=true;applyConfig(message.settings);}
    else if(message.type==="closePanel")closePanel();
    else if(message.type!=="status")return;
    reply(status());
  });
  chrome.runtime.sendMessage({type:"getConfig"}).then(r=>{if(!gotConfig){if(r?.ok)applyConfig(r.settings);else renderButton();}}).catch(()=>renderButton());
  addEventListener("pagehide",()=>{disposed=true;clearTimeout(restartTimer);stop();closePanel();});
  addEventListener("pageshow",e=>{if(e.persisted){disposed=false;chrome.runtime.sendMessage({type:"getConfig"}).then(r=>{if(r?.ok)applyConfig(r.settings);}).catch(()=>{});}});
})();
