# devserver

Use this to try the working copy of `../export-ai-chat.user.js` in a real chat tab without installing it in Violentmonkey. It is meant for an agent driving Chrome (Claude in Chrome: `javascript_tool`, `computer`, `find`).

| File | What it is |
|---|---|
| `server.py` | Stdlib-only HTTP server on `127.0.0.1:8765`. Serves only `/export-ai-chat.user.js` (read fresh from the repo root on every request) and `/relay.html`, with CORS `*` and `no-store`. `GET /stop` shuts it down. It also exits after 30 idle minutes. |
| `relay.html` | Popup that fetches the script from the server and `postMessage`s it to the chat tab that opened it. Needed where the site's CSP blocks fetching from localhost (Gemini). |
| `harness.js` | Snippet to run in the chat tab. It stubs `GM_*`, captures export Blobs instead of downloading, and loads the script, by `fetch` where allowed and otherwise through a relay button. |

The repo is public. Don't add secrets, cookies or exported chats here, and don't widen `FILES` in `server.py`: any website can read what the server serves.

## Start

Run in the background (Bash tool, `run_in_background: true`), from the repo root:

```
python devserver/server.py
```

The first output line is `devserver: serving on http://127.0.0.1:8765 …`. If the port is taken, it exits saying so; a previous server is probably still running. Reuse it, or stop it and start again.

## Load the script into a chat tab

1. Open the conversation in a new tab, and reload it if an earlier copy was injected and you want a clean state.
2. Read `harness.js` and pass its whole contents as the `text` of `javascript_tool`.
3. It returns either `loaded N chars via fetch` (claude.ai) or `fetch blocked: …` (Gemini). In the second case, use `find` to locate the red "LOAD export-ai-chat" button and click it with `computer` `left_click`. A scripted `.click()` won't open the popup. Then check `__exp.loaded` (length > 0) and `__exp.error` (null).
4. After editing the userscript (or `harness.js` itself), run `harness.js` again. The server rereads the file on every request, and the harness redefines its helpers each run. Re-running replaces the button; an older copy's 3s poll keeps running but finds the button and does nothing. Reload the tab if behaviour still looks doubled.

Site notes (verified 2026-11-09):
- Gemini: the CSP blocks `fetch` to localhost (so use the relay) but allows `eval`. Trusted Types is enforced. The harness evaluates through a named policy (`exportAiChatDev`) and leaves `trustedTypes.defaultPolicy` null, so an `innerHTML` write in the script still throws as it would under Violentmonkey.
- claude.ai: `fetch` to localhost works, but `script-src` has no `'unsafe-eval'`. The harness falls back to an inline `<script>` carrying the page's own nonce.
- chatgpt.com (verified 2026-11-28): the CSP blocks `fetch` to localhost, so use the relay, as on Gemini.
- grok.com (verified 2026-12-19): the CSP blocks `fetch` to localhost, so use the relay. There's no `unsafe-eval`, so the harness falls back to the nonce `<script>`, as on claude.ai. On `/share/…` pages the relay popup didn't deliver the script (two clicks, no `Cross-Origin-Opener-Policy` header; cause unknown).
- Navigate to other chats through the site's own links (`a[href*="/app/"]` on Gemini). A full page load drops the injected script.

## Export and check

```js
const r = await __exp.export('md');   // 'md' | 'json' | 'csv' | 'txt' | 'html'
({ name: r.name, size: r.text?.length, toast: r.toast, head: r.text?.slice(0, 400) })
```

It clicks the menu item, waits up to 30s for the Blob or an error toast, and returns `{name, text, toast}`. Nothing lands in Downloads. Return only short slices or summaries of `text`; whole chats are large, and private. Also check `read_console_messages` with pattern `export-ai-chat|Trusted`.

## Stop

```
curl -s http://127.0.0.1:8765/stop
```

It prints `stopping`, and the background task ends with `devserver: stopped`. Close any tabs you opened.
