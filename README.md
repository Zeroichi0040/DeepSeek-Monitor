# DeepSeek Monitor

Standalone local-first Chromium extension for opt-in recording of visible DeepSeek replies. No dependencies or build step. Version **0.2.0**.

## Install / update

Clone or download and extract the repository. Open `brave://extensions` or `chrome://extensions`, enable Developer mode, and load the directory containing manifest.json. To update, replace the files in the existing directory and click Reload. Refresh DeepSeek, open the raised floating clock button or toolbar popup, and select Start recording.

## Features

- Floating viewer and toolbar popup share one interface. Show/hide and reposition the floating button via Settings.
- Search saved replies; Latest, Longest, and Before rewrite are snapshot views, not recording modes.
- Plain text and best-effort reconstructed Markdown for new captures. Copy or export TXT/MD. Existing v0.1.0 entries remain readable as plain text.
- Automatic recording is initially OFF. If enabled it starts on new loads and follows chat navigation. Manual Stop pauses a tab until reload or Start. Manual recording with auto off stops when switching chats.
- Automatic recording lasts for the browser session unless Remember automatic recording after browser restart is enabled. Other settings persist.
- Retention 1–250 replies (default 25), additional conservative 8 MiB estimated storage budget, each snapshot capped at 20,000 UTF-16 code units. Lowering the limit deletes older entries. Stop recording in all tabs before clearing history.

## Privacy / limitations

Passive DOM observation only. No network interception, extra requests, credential collection or moderation changes. Only rendered, observed text is recorded. Rapid DOM changes, virtualization, site changes and formatting can cause missed captures or false rewrites. Automatic navigation has a settling delay and may miss early changes. Markdown is reconstructed, not original source; complex tables, math and nesting may differ. Storage is local and unencrypted. Floating viewer uses an extension-origin iframe. No compatibility or account-policy guarantee.

## Tests

Run `node --test tests/core.test.cjs` on Node 18+. Browser smoke tests: open both viewers, toggle recording, generate an ordinary reply, edit a benign rendered answer using developer tools to simulate a rewrite, inspect snapshots, search, copy/export TXT/MD, change button placement, hide and restore it from the toolbar, reduce retention, test auto across reload and chat switching, test remember across restart, clear history, and verify old history remains after upgrade.
