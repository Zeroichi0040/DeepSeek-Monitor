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
    return {key:messageKey(message),raw};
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
      else {stop(); return;}
    }
    const answer = current();
    if (!answer || !answer.raw) return;
    if (baseline && answer.key === baseline.key && answer.raw === baseline.raw && !records.has(answer.key)) return;
    let previous = records.get(answer.key);
    if (!previous && baseline && answer.key === baseline.key) {
      // The first change after arming establishes the new snapshot; do not save old history.
      baseline = null;
    }
    const next = evolve(previous, answer.raw, Date.now());
    if (!next || next === previous) return;
    const record = {...next,id:previous?.id || crypto.randomUUID(),createdAt:previous?.createdAt || Date.now(),path};
    records.set(answer.key,record);
    pending.set(record.id,record);
    // Capture every observed change in memory, but coalesce disk writes.
    if (!timer) timer = setTimeout(flush,250);
  }
  function start() {
    if (armed) return;
    path = location.pathname;
    baseline = current();
    records.clear(); error = ""; lastSaved = 0;
    armed = true;
    observer = new MutationObserver(scan);
    observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true});
    routeTimer = setInterval(() => {
      if (location.pathname !== path) scan();
    },500);
  }
  function stop() {
    armed = false;
    observer?.disconnect();
    clearInterval(routeTimer);
    flush();
    records.clear();
  }
  function status() {
    return {armed,path:location.pathname,observed:records.size,lastSaved,error,selectorFound:!!current()};
  }
  chrome.runtime.onMessage.addListener((message,sender,reply) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message.type === "start") start();
    else if (message.type === "stop") stop();
    else if (message.type !== "status") return;
    reply(status());
  });
  addEventListener("pagehide",stop);
})();
