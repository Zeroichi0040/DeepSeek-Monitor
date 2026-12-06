# DeepSeek Monitor

A standalone Chromium (Chrome / Brave / Edge) extension for opt-in, local recording of visible DeepSeek replies. Version 0.1.0 is an experimental DOM-observer proof of concept, not a network-stream recorder.

## Install

1. Clone this repository or download its ZIP and extract it.
2. Open `brave://extensions` (or `chrome://extensions` / `edge://extensions`).
3. Enable Developer mode, select **Load unpacked**, and choose the folder containing manifest.json.
4. Refresh chat.deepseek.com. Open the extension popup and select **Start recording** before generating a reply.

The popup shows the latest observed snapshot, longest observed snapshot, and largest snapshot preceding a detected rewrite. Switch between snapshots, copy them, or export plain text. Stop recording before clearing history.

## Design and privacy

- Passive MutationObserver; no fetch or XHR monkey patching, no extra requests, no moderation changes.
- Recording is off by default and scoped to the tab/conversation; stops on full reload or switching to another chat. A new chat receiving its first ID is allowed.
- Existing visible history is not recorded on start unless it subsequently changes. Virtual-list remounts may be mistaken for new replies.
- Only assistant answer markup is observed; reasoning and known Kit widgets are excluded on a best-effort basis.
- Captures remain in browser extension local storage, not synced or uploaded. Stored text is not encrypted. At most 25 entries, three snapshots per entry, each capped at 20,000 UTF-16 code units. Older entries are evicted.
- No account cookies, headers, prompts or network payloads are intentionally collected.

## Limitations

Only text rendered in the page and observed at a DOM mutation callback can be captured. Content never rendered, or added and removed within one synchronous mutation batch, may be missed. If the site changes its selectors the recorder may stop detecting answers. Rewrites are heuristic; ordinary formatting changes can register as rewrites. The popup is not a precise event log, and captures are coalesced for 250 ms before persistence. A crash or abrupt unload can lose the most recent update. Message identity is best effort, particularly with virtualized lists. No guarantee of compatibility with DeepSeek account policies.

## Tests

Run `node --test tests/core.test.cjs` with Node 18+. Live browser validation is required separately.

Manual smoke test: start recording, generate an ordinary answer, verify latest/longest and copy/export, reload the tab, verify history remains and recording is off. Test a second reply, two tabs, and clear history. For safe simulated rewrites, use the browser developer tools to edit a rendered benign answer's text while recording and verify the previous snapshot is retained.

The prototype requires no build step or external dependencies.
