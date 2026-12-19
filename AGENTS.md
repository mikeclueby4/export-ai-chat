# AGENTS.md

## Project

An adapted/updated version of the Greasy Fork userscript **"Export ChatGPT/Gemini/Grok/Claude Chat -> MD, JSON, CSV, TXT, HTML"** (script #573478, v1.0.0, by Kairox, MIT licence).

The userscript adds a draggable floating "EXPORT" button to AI chat sites. Clicking it opens a menu to download the current conversation as Markdown, JSON, CSV, TXT, or HTML. Everything happens client-side, by reading the web client's own conversation API (ChatGPT, Claude, Gemini, Grok) or copying the rendered page DOM (HTML on every site). Nothing goes to third parties. The only requests are read-only same-origin API calls for the whole conversation.

- Upstream source: https://update.greasyfork.org/scripts/573478/Export%20ChatGPTGeminiGrokClaude%20Chat%20-%3E%20MD%2C%20JSON%2C%20CSV%2C%20TXT%2C%20HTML.user.js
- Greasy Fork page: https://greasyfork.org/scripts/573478

## File outline

```
export-ai-chat/
├── AGENTS.md                         # This file
├── export-ai-chat.user.js            # Our working copy of the userscript (edit this one)
├── devserver/                        # Local server + in-page harness for browser testing (see devserver/AGENTS.md)
└── reference/
    └── export-ai-chat.user.js        # Unmodified upstream v1.0.0, kept for reference only
```

Do not edit anything in `reference/`. All development happens in the root `export-ai-chat.user.js`.

### Differences between the root copy and upstream

- Removed the ~200 localized `@name:xx` and `@description:xx` metadata lines.
- Removed the `i18n` table and `navigator.language` lookup. `exportLabel` is now the constant `"EXPORT"`.
- Removed `@downloadURL` and `@updateURL`, so userscript managers won't auto-update it from Greasy Fork and overwrite our changes.
- Changed `@namespace` from `AI_I18N_Final` to `mikeclueby4/export-ai-chat`. Managers identify a script by name + namespace, so the new namespace stops it being treated as the upstream script.
- v1.1.0: replaced `HtmlToMarkdown` and `Chat` with a per-site `Sites` table, a DOM-walking `Md` converter and a turn-based `Chat` (details below).
- v1.2.0: rewrote the ChatGPT selectors for its 2026-11 DOM: turns, code blocks, inline code, citation pills and writing blocks.
- v1.2.1: the button is anchored to the bottom-right corner (it was positioned from the top-left), so it stays in place when the window is resized or zoomed.
- v1.3.0: Claude exports MD/JSON/CSV/TXT from its conversation API, because the 2026-11 transcript is virtualized (a 16-turn chat had 5 rows mounted). HTML still copies the rendered DOM, with new selectors, and the button warns that it holds only rendered turns. Export errors and warnings now show on the button for 5s.
- v1.3.1: export filenames start with `YYYYMMDD-`, using the same date as the frontmatter `date` (the conversation start if known, else the export time).
- v1.4.0: Gemini exports MD/JSON/CSV/TXT from its `hNvQHb` RPC. This gives raw Markdown, citation URLs without clicking chips, canvas contents (absent from the DOM) and a start date. HTML still copies the rendered DOM, with the "rendered turns only" warning. The chip-clicking code is gone.
- v1.5.0: Gemini Deep Research. While the report pane is open, every format exports the report alone, with `[cite: n]` markers turned into Markdown footnotes and a numbered source list. In chat exports the report is embedded the same way, and the research plan is rendered instead of left as a placeholder.
- v1.5.1: Gemini chat answers grounded in attached Google Docs also cite with `[cite: n]`. These now become footnotes, with the Doc titles as sources. In chat exports, footnote labels are prefixed with the turn number (`[^3.12]`), so a report and an answer in the same export don't collide.
- v1.6.0: warnings and errors appear in a toast next to the button instead of on its label. Warnings fade after 10s; errors show their message and stay until clicked. API exports are checked for signs of a moved field that would otherwise lose content silently:
  - empty messages
  - footnote references with no source
  - leftover `[cite: …]` markers
  - for Gemini, unresolved placeholders (now listed by type) and web citations without a URL

  Code blocks are excluded from the checks. Verified 2026-11-09: clean exports of the Deep Research and Debian chats show no toast; renaming the `"44"` key gave "58 footnote(s) without a source"; an HTTP 400 gave an error toast.

- v1.6.3: the button is built with `createElement`/`createElementNS` instead of `innerHTML`, and the pass-through `trustedTypes` default policy is gone, so the host page's Trusted Types protection is untouched. Verified 2026-11-09 on Gemini (Trusted Types enforced, `defaultPolicy` stays `null`): button, icon, menu, toast and all five formats work.
- v1.6.4: ChatGPT multi-line code blocks exported empty, because they now hold the code in a bare `<pre>` with no `[data-code-block-source]`. Layout answers (see ChatGPT extras) export diagrams as plain box text under a note that arrows and layout are missing. Verified 2026-11-28 on a Platform SSO chat: the XML and Bash blocks have their code, and one note precedes its one diagram.
- v1.6.5: citation pills in ChatGPT layout answers exported as a favicon image plus a bare label ("learn.jamf.com+1"), because they are popovers with no link in the DOM. Their sources now come from the conversation the start-date lookup already fetches, rendered like Claude's: ` ([Source: title](url), …)` with every source. `utm_source=chatgpt.com` is also stripped from ordinary links. Verified 2026-11-28 on the Platform SSO chat: 10 pills, 21 sources, no favicons or `utm_source` left.
- v1.7.0: ChatGPT exports MD/JSON/CSV/TXT from its conversation API, because the transcript is now virtualized: a 7-turn chat had 3 turns mounted, around the scroll position. HTML still copies the rendered DOM, with the "rendered turns only" warning. The DOM-walking hooks for ChatGPT (code blocks, inline code, citation pills, writing blocks, diagram note) are gone. Verified 2026-12-03 on a 7-turn layout-answer chat (113 sources, 15 code blocks, no toast) and four other chats, one of them with plain-answer citation markers.
- v1.7.1: ChatGPT layout answers hold blocks of GenUI components in their API text. Each top-level block now goes verbatim into a ```` ```genui ```` fence, and inline `<text …>` styling in table cells keeps only its text. The leftover-tag warning now covers lowercase tags too; v1.7.0's only matched capitalized ones, so these blocks slipped through unflagged. Verified 2026-12-03: the PAA chat has 21 fenced blocks, and two of the four other chats have 5 and 3; no tags are left outside code and no toast appears.
- v1.8.0: Gemini Deep Research visuals (charts and interactive widgets, e.g. a filterable table) were left as bare `http://googleusercontent.com/visual_element_N` lines, with no warning, because the leftover check only matched `…/type/N`. They now export as `**Visual: title**` plus their caption. An IMAGE visual becomes its picture link; a CODE visual (an interactive HTML page whose script builds its content from a data object) goes verbatim into an ```` ```html ```` fence. The leftover check now matches both placeholder forms and also runs on pane-open report exports. Separately, a turn's `[12]` can now be a plain dense array (field n at index n-1), which hid the canvas map, so pane-closed chat exports had lost the whole report; `fields()` reads both forms. Verified 2026-12-18 on a Deep Research chat with one IMAGE and one CODE visual: pane open and closed, all five formats, no toast; the research plan (object-form `[12]`) still renders.
- v1.8.1: a regenerated Deep Research report (Markdown plus a ```` ```mermaid ```` fence, which passes through untouched) failed with "Cannot read properties of null", because a report source can now be a NotebookLM notebook with no web entry. Non-web sources now export as text: `Custom MCP connector result (no title or link)`, `<name> (uploaded, no link)` and `<title> (NotebookLM notebook)`. Before, the first two came out as broken links like `[Work](uploaded:Work)`. Empty `[cite: ]` markers (38 in that report) are dropped instead of becoming a `[^]` footnote. A source of any other shape is left out, so the missing-source warning catches it. Verified 2026-12-18 on the same chat, now 3 turns with two reports: pane open and closed, all formats, no toast.
- v1.9.0: Grok exports MD/JSON/CSV/TXT from its conversation API. The old `div.message-bubble` selector matched nothing, the class names are now atomic (`grok-xxxx`), and the transcript is virtualized: with an 8-turn chat scrolled to the bottom, 7 turns were mounted. HTML still copies the rendered DOM (new `data-testid` selectors), with the "rendered turns only" warning. Generated images export as `![prompt](https://assets.grok.com/…)`, placed before the line whose `<grok:render>` tag they replace (the tag can sit mid-sentence; the page draws the image there as a block). Weather, sports and other live cards hold no data in the chat record, so each gets a `*[Live card, not exported: tool (args)]*` line at the end of its answer. Share pages (`/share/…`) have no conversation id, so only HTML works there; other formats fail with "no conversation id in URL". Verified 2026-12-19 on the showcase chat (see Grok API): all five formats, 8 turns, python/javascript/bash fences, `\(…\)` math intact, 2 images, 2 live-card notes, no toast except HTML's. On its share page the HTML selectors found all 7 mounted turns; the devserver relay didn't load the script there (cause unknown), so the share export itself is untested.
- v1.9.1: Grok answers that searched the web end with `**Sources**` and a `- [title](url)` list, from `webSearchResults` with duplicate URLs removed. The answer text has no citation markers, so the sources can't be placed inline. Verified 2026-12-19 on the showcase chat: 35 results, 28 distinct URLs. That is the page's "28 sources", and the list matches its sources panel in order.
- v1.5.2: CSV cells starting with `= + - @ tab CR` get a leading `'` (formula injection). The exported HTML carries a `<meta>` CSP (`default-src 'none'; style-src 'unsafe-inline'; img-src data:`), so the saved file runs no script and loads nothing remote. Remote images in it no longer show.

## Output format (MD)

```markdown
---
status: report
title: "Exported LLM Chat: <chat title>"
date: YYYY-MM-DD HH:mm        # conversation start if known, else export time (local time)
updated: YYYY-MM-DD HH:mm     # export time; only present when the start date is known
source: <origin + path of the chat>
---

# <chat title>

## You said

...

## Gemini said

...
```

- Turn headings are the site's own screen-reader label (e.g. ChatGPT's hidden "You said:"), falling back to `Sites.<site>.labels` (always used for API exports). Headings inside a message are shifted so they start at `###`.
- JSON is `{title, source, date, updated?, messages: [{role, label, content}]}`; CSV is `role,label,content`; TXT is the same Markdown content with `Label:` lines.
- Start dates: ChatGPT takes `create_time` (epoch seconds) from its conversation API (for HTML with a 3s timeout, falling back to export time). Claude takes `created_at` from its conversation API response, Gemini the first turn's timestamp from its RPC, Grok the conversation's `createTime`.
- Gemini citations render as ` ([Source: title](url), …)` at each cited span's end. Citations ending at the same offset share one parenthesis. Gemini's UI merges adjacent ones into a single "name +1" chip; the export keeps them separate. A canvas renders as `**Canvas: title (file.ext)**` plus a fence (language = file extension) in the last turn that shows it. Earlier turns get `*[Canvas: title (file.ext), current version in a later turn]*`, because the RPC returns only the current version for every turn. Answers grounded in attached Google Docs become footnotes `[^turn.n]`, followed by `**Sources**` and `[^turn.n]: Doc title` lines; the RPC gives no URL for these.
- Gemini Deep Research: with the report pane open, the export holds a single `## Deep Research report` turn. Its title is the pane's title and its date is the timestamp of the turn that holds the report. The report's own headings are shifted to start at `###`. Citations are footnotes `[^n]`, followed by `**Sources**` and `[^n]: [title](url)` lines. With the pane closed, the chat export embeds the report the same way under `**Deep Research report: title**`. The plan renders as `**Research plan: title**` plus a numbered step list. A report's visuals render as `**Visual: title**` and the caption (`<b>` as bold), then either `![title](image url)` (type IMAGE) or the visual's whole HTML source in an ```` ```html ```` fence (type CODE). The image URLs are `lh3.googleusercontent.com/gg/…`; they load in a signed-in browser, but whether they load signed out or expire is untested. The pane's "sources read" lists are not exported.
- ChatGPT citations render as ` ([Source: title](url), …)` with every source, and `utm_source=chatgpt.com` removed. Commentary notes ("I'll check …"), thinking and tool calls are dropped.
- Claude citations render as ` ([Source: title](url), …)` at each cited span's end. Artifacts opened by a tool render as a paragraph `[Artifact: title](url)` where the tool call was. Thinking, tool calls and tool results are dropped.
- Grok generated images render as `![prompt](https://assets.grok.com/…)` (alt `Generated image` when the prompt is null) before the line that held their tag. Live cards (weather, sports, …) become `*[Live card, not exported: tool_name (key: value, …)]*` at the end of the answer, followed by `**Sources**` and a `- [title](url)` list of the web search results, one per URL. Thinking and tool calls are dropped. Math stays as Grok wrote it (`\(…\)`, `\[…\]`).

## How the script is organized

All code lives in one IIFE. Line numbers refer to the root `export-ai-chat.user.js`:

| Lines | Part | What it does |
|---|---|---|
| 1–18 | `==UserScript==` header | `@include` for chatgpt.com, grok.com, gemini.google.com, claude.ai; grants `GM_addStyle`, `GM_setValue`, `GM_getValue`, `unsafeWindow` (Gemini's `WIZ_global_data`) |
| 26–39 | `exportLabel`, `LOG`, `CommonUtil` | Button label, console prefix, small DOM element factory |
| 40–60 | `Util` | Date formatting (local `YYYY-MM-DD HH:mm`), YAML quoting, filename sanitizing, timeouts, same-origin JSON fetch |
| 62–472 | `Sites` | **All per-site logic**: `match`, `labels`, `title`/`titleSuffix`, `turns()` → `[{el, role}]` in DOM order, `label(turn)`, `content(el)` (root to convert), `skip` selectors, `hook(el, ctx, md)` for custom elements, optional `preLang(pre)`, `startDate()`, and every site's `api()` → `{startDate, turns: [{role, label, md}], warnings?}` |
| 474–618 | `SKIP`, `BLOCK_TAGS`, `Md` | Recursive DOM→Markdown walker over the live DOM (read-only): blocks, nested lists, tables, code fences, inline code, links, images, KaTeX, blockquotes. Code is kept behind placeholders so whitespace tidying can't touch it. `shiftHeadings()` does the `###` shift for ready-made (API) Markdown |
| 620–717 | `Chat` | `collect()` returns `site.api()` turns for non-HTML formats when a site has one; otherwise it looks up the start date and converts each DOM turn. `frontmatter()`, `build(fmt)` per format, `check()` flags API output that looks like a moved field (see v1.6.0), `export()` triggers the Blob download and returns the warnings |
| 719–745 | `GM_addStyle(...)` | Styles for the floating button and menu, including dark mode |
| 747–846 | `init()` | Builds the button and menu, runs the async export with progress shown on the button, shows warnings and errors in a toast next to it, handles dragging, places the menu by screen quadrant. The button is anchored bottom-right (`right`/`bottom` offsets saved with `GM_setValue`) and re-clamped to the viewport on `resize`, so it follows window resizing and zoom |
| 848–849 | Bootstrap | Runs `init` after 1s, then every 3s (re-injects after SPA navigation). The script writes no HTML strings into the page, so it needs no Trusted Types policy |

### Per-site DOM selectors (likely to go stale)

| Platform | Turns (role) | Label | Content root | Title | Code blocks |
|---|---|---|---|---|---|
| ChatGPT (HTML only) | next sibling of `h4[data-conversation-role]` | first `span` of that `h4` ("You said:") | `[class*="MarkdownRoot"]`, `.whitespace-pre-wrap` (user text) | `document.title` | — |
| Grok (HTML only) | `[data-testid="user-message"]`, `[data-testid="assistant-message"]` | `:scope > h2` ("You", "Grok") | first child that is neither the `h2` nor a `[data-testid]` (user `span`, assistant `div`) | `document.title` minus ` - Grok` or ` \| Shared Grok Conversation` | — |
| Gemini (HTML only) | `user-query-content`, `model-response` (tag); with the Deep Research pane open, just `deep-research-immersive-panel` | `.screen-reader-user-query-label span`, `.screen-reader-model-response-label` | `.query-text`, `message-content .markdown` (also the pane's report body) | pane's `h2.title-text`, else `document.title` minus ` - Google Gemini` (upstream's `conversations-list div.selected` was stale by 2026-10) | — |
| Claude (HTML only) | `[data-testid="user-message"]`, `[data-testid="assistant-message"]` | hidden `h3` before the colon ("You said: …", "Claude responded: …"); the user's is in the enclosing `[data-testid="transcript-row"]` | user message; assistant `:scope > h3 + div` | `document.title` minus ` - Claude` | — |

Claude API (verified 2026-11-08; upstream's `.font-claude-response` was stale): `GET /api/organizations/{org}/chat_conversations/{id}?tree=True&rendering_mode=messages&render_all_tools=true`, with `org` from the `lastActiveOrg` cookie. Without these parameters, `structured_content` is missing. `chat_messages` holds every branch; the current one is found by walking `parent_message_uuid` back from `current_leaf_message_uuid`. `sender` is `human`/`assistant`. `content[]` blocks are `text` (raw Markdown, with `citations[{end_index, sources[{title, url}]}]`), `thinking`, `tool_use` and `tool_result`. An artifact shows up as a `tool_result` with `structured_content.{title, url}`, e.g. from the `Artifact` tool. A 16-turn chat with web results was 626 KB and loaded in 0.7s. The transcript DOM is virtualized: rows (`[data-testid="transcript-row"][data-index]`) mount around the viewport.

Things deliberately not exported yet: transcript file cards (`[data-testid="file-card-block"]`). In the one example, a project file written by the `Projects` tool, the API has only a `doc_uuid` and no URL. Also not exported: skill-proposal cards and user attachments (`attachments`/`files` are untested). Older chats with `<antArtifact>` tags in the text are untested.

ChatGPT API (verified 2026-12-03; replaced the DOM walker, whose 2026-11 selectors are in git history): `GET /backend-api/conversation/{id}` with `Authorization: Bearer <accessToken from /api/auth/session>`. A 7-turn chat with web research was 2.4 MB, 300 nodes, and loaded in 1.4s. `mapping` holds every branch; the current one is found by walking `parent` back from `current_node`. Shown messages are `author.role` `user`/`assistant` with `recipient` `all`, `content.content_type` `text`, `channel` not `commentary`, and no `metadata.is_visually_hidden_from_conversation`; the text is `content.parts` (strings). Dropped: `thoughts`, `reasoning_recap`, `code` (tool calls), `tool` messages, `commentary` progress notes (not shown in the chat), and a hidden final message that repeated the end of the shown answer. Consecutive shown messages of one role are joined into one turn. The transcript DOM is virtualized: `h4[data-conversation-role]` turns mount around the scroll position.

Citations in the API (verified 2026-12-03) come in two forms:
- Layout answers, which carry `metadata.model_dil_v2` (`code`, `constants`, `appData`, `fallbackMarkdown`), have `<Cite refs={["turn…view0", …]}/>` or `<Cite ref="…"/>` tags in `parts[0]`. They map, in order, to the `__dil.jsx(Cite,{…"__resolutionId":__dilConstants["n"]})` calls in `code`; that id keys `appData.opGenui.componentResults`, whose `state.items[]` are `{url, title, source_label, ref_id}`. In all 7 answers the tag and call counts matched. `<MemoryCite />` resolves to an empty state and is dropped. `fallbackMarkdown` is shorter and writes citations as private-use markers, so it isn't used.
- Plain answers have `genui{"citation":{"ref(s)":…}}` markers in the text. `metadata.content_references` has one `grouped_webpages` entry per marker, with the marker as `matched_text` and `items[{title, url, supporting_websites[{title, url}]}]`; the supporting websites are the marker's further sources. Other entry types (`client_defined_widget` wrapping code fences, `hidden`, `sources_footnote`) are ignored.

GenUI components (verified 2026-12-03): layout answers' `parts[0]` also holds blocks in a Svelte-like component language. A top-level block starts at column 0 with a lowercase tag (`card`, `box`, `badge`, …), sometimes preceded by `{@body const …}` state lines, and ends with its closing tag at column 0. Static blocks are `card`/`box`/`row`/`col`/`grid`/`grid-item`/`text`/`caption`/`title`/`divider`/`spacer`/`icon name="arrow-down"`/`badge`/`svg`/`table`/`table-row`/`table-cell`. Interactive blocks add `{#each … as x,i}` loops, `select`, `checkbox` and `button onClick={()=>GenUI.copy(…)}`, backed by `DIL.useState`. The source shows structure the DOM export lost (column order, which arrow joins which box), so each block is exported verbatim in a ```` ```genui ```` fence instead of being rendered. Inside Markdown table cells, `<text color=… weight=…>…</text>` keeps only its text.

The export warns about Cite tags without sources, any tag (other than `br`) left in an answer outside code, and leftover private-use markers. Untested: user attachments and images, and writing blocks.

Gemini API (verified 2026-11-09 on a 12-turn chat with canvas and code blocks, 130 KB in 0.4s, and five chats with web citations): `POST /_/BardChatUi/data/batchexecute?rpcids=hNvQHb&source-path=/app/{id}&bl={cfb2h}&f.sid={FdrFJe}&hl=en&_reqid=…&rt=c`, form body `f.req=[[["hNvQHb", "[\"c_{id}\",100,null,1,[1],[4],null,1]", null, "generic"]]]` and `at={SNlM0e}`. The three tokens come from `window.WIZ_global_data`. The response is `)]}'` plus length-prefixed chunks. The line starting `[["wrb.fr"` holds the result as a JSON string at `[0][2]`. Field indices in that result:
- `[0]` is the turns, **newest first**. The second argument (100) is the page size. With 2, `[1]` held a continuation token (a long base64 string) and `[0]` the 2 newest turns. When all turns fit, `[1]` is null. Paging isn't implemented, so the export fails when `[1]` is set.
- Per turn: `[2][0][0]` is the user text, `[3][0]` the response drafts, `[3][3]` the id of the draft shown (matched against each draft's `[0]`), and `[4][0]` the epoch seconds.
- Per draft: `[1][0]` is the response Markdown, without thoughts. `[2][1]` is the citations, each `[[snippet, , , [[start, end], …]], [1], [[url, title, favicon, …, siteName(6)]], id]`, where `[start, end]` is a UTF-8 byte range in the Markdown. `[37]` is the "Searched the web" source list, which is not exported.
- `[12]` is a JSPB message: field n is at index n-1, and once the fields get sparse the rest sit in a trailing object keyed `"n"`. The object was at `[12][0]` in one chat and at `[12][8]` in another. On 2026-12-18 the report turn of a Deep Research chat had a dense 70-element array with no object (canvas map `"57"` at `[12][56]`), while its plan turn still had `[{"8", "56", "70"}]`. Most turns in 39 recent chats were a dense 8-element array. `fields()` merges both forms into one object keyed by field number.
- Canvases: the Markdown holds `http://googleusercontent.com/immersive_entry_chip/N`, `["57"]` maps that placeholder to a canvas id, and `[30]` holds `[id, , title, , content, …, filename(9)]`. A code canvas's filename has an extension (`setup.sh`, `[10]` = 1). A Deep Research report's "filename" is its id (`im_…`, `[10]` = 3). Text-document canvases are untested and would currently be treated as reports.
- Deep Research (verified 2026-11-09 on a 3-turn chat with a 28 KB report and 51 sources; the response was 1.2 MB):
  - The plan turn holds `http://googleusercontent.com/deep_research_confirmation_content/0`. `["56"]` is `[title, [[n, step, details], …], eta, buttons, [placeholder, 0], …]`, where `details` is newline-separated "(1) …" lines.
  - The report turn's `[30]` entry has the report Markdown at `[4]`, with `[cite: 1, 2]` markers. `[5][0]["44"]` is `[[marker], [[, , , [[favicon, url, title, , , urlWithTextFragment], number, …]], …]]` per distinct marker, and the numbers cover every cited source. Besides web pages (verified 2026-12-18): a custom MCP connector's result has url `custom_mcp__<hash>` and no title; an uploaded source has url `uploaded:<name>` and its name as title; a NotebookLM notebook has a null `[0]` and, at `[2]`, `[[[…, ["notebooks/<id>"](14)], 20, title, …, 14], …, title]`, the attached-Docs shape. Reports can also hold empty `[cite: ]` markers, and `"44"` then has an entry with no source list. `[8]` and `[17]` are large structured copies of the same report, not used.
- Chat answers grounded in attached Google Docs (verified 2026-11-09, first turn of the same chat): the draft Markdown `[1][0]` has `[cite: 2, 26]` markers, `[2][1]` is empty, and the `[12]` object's `"44"` is `[[marker, 0], [source, …], [snippet, 0]]` per marker. Each source is `[, [[, 20, title, …, mimeType(11)], …, title]]`, with no URL and no number. The sources are listed in the order of the marker's numbers, and each number mapped to one title throughout.
- Deep Research visuals (verified 2026-12-18 on a 2-turn chat, 0.9 MB response): the report Markdown holds `http://googleusercontent.com/visual_element_N` (no `/N` path) on a line of its own. The report entry's `[5][0]["69"]` lists `[[placeholder, , title, captionHtml, type], html, html, [], [, image], [, snapshot], false, , [, image]]`. The two html strings were identical: a full HTML page (5 KB for IMAGE, 26 KB for CODE). For IMAGE, the page is just `<h3>`, an `<img>` whose src is `[4][1]`, and the caption. For CODE, the rows of a filterable table were built by an inline script from a `SCORECARD_DATA` object, so the static HTML held no `<tr>`. `[5][1]` looks like a snapshot of the whole rendered visual. The same list also appears as the turn's `[12]` field 69 (`[12][68]`), but the chat answer text referenced none, so it isn't read. In the DOM, a visual is a cross-origin `iframe` (`*.scf.usercontent.goog/gemini-code-immersive/shim.html`) in `div.attachment-container web-preview`, so HTML export can't show it. The page CSP blocks `fetch` to the image URLs, but `<img>` loads them.
- DOM for Deep Research: the pane is `deep-research-immersive-panel`, and it is removed from the DOM when closed. Its title is `h2.title-text`. Its paragraphs have ids `p-<canvas id>-<n>`, which is how the export finds the matching `[30]` entry.
- Other `http://googleusercontent.com/<type>/N` and `…/<type>_N` placeholders (images, etc.) are untested. They are left in the text, and the button warns about them.

The DOM had no canvas content for earlier turns, and the one `inline-preview` rendered the script as mangled Markdown. Code-block labels were display names ("Bash", "Plaintext").

Grok API (verified 2026-12-19 on an 8-turn showcase chat with code, math, tables, two generated images, weather and sports cards, and a web-search answer; plain same-origin `fetch`, no extra headers):
- `GET /rest/app-chat/conversations/{id}` → `{title, createTime (ISO), modifyTime, …}`.
- `GET …/{id}/response-node?includeThreads=true` → `responseNodes[{responseId, sender: human|assistant, parentResponseId}]`. The export walks `parentResponseId` back from the URL's `?rid=` if it is a known response, else from the last node. That chat was linear, so branch selection is untested.
- `POST …/{id}/load-responses` with JSON body `{"responseIds": […]}` → `responses[]` (59 KB for that chat; `GET` gives 501). `message` is raw Markdown. Other fields include `createTime`, `steps`, `cardAttachmentsJson`, `webSearchResults`, `fileAttachments` (ids of generated images on assistant turns), `thinkingStartTime`/`EndTime` and `model`.
- Generated images: the message holds `<grok:render card_id="OubtJ" card_type="generated_image_card" type="render_generated_image"></grok:render>`. `cardAttachmentsJson` (an array of JSON strings) has an entry with that `id`, whose `image_chunk.imageUrl` is a path on `https://assets.grok.com/` and whose `prompt` may be null. Whether those URLs load signed out is untested.
- Live cards: only the call is stored, in `steps[].toolUsageCards[].mcp.{toolName, toolArgsJson}` (`weather_forecast`, `sports_search`; `create_image` is the image tool). The page fetches the data when it renders the card and puts it in a blank gap in the text, with no marker.
- `webSearchResults[{url, title, preview}]` (35 on the search answer) had no inline citation markers in the text. Its 28 distinct URLs are the page's "28 sources", in the panel's order, so the export lists them at the end of the answer. The same results also appear in `steps[].webSearchResults` and per search in `steps[].toolUsageResults[].webSearchResults.results`. Inline citations (perhaps a `<grok:render>` of another type), user attachments and branches are untested. Any `<grok:…>`/`<xai:…>` tag left outside code triggers a warning.
- DOM: the transcript is virtualized (rows `[id^="response-"]`). Each message has an `h2` "You"/"Grok". The assistant message's children are the `h2`, `[data-testid="conversation-trace-slot"]` (thinking), the content `div` and a `section`; the user's are the `h2`, a text `span` and `[data-testid="user-message-actions"]`. Class names are atomic (`grok-xxxx`) and not usable.
- Reference chats: https://grok.com/c/656393a5-9636-43cb-bb5c-a44d72f1779a (private) and its share https://grok.com/share/bGVnYWN5_a1691ebf-5577-4dfb-b6a4-12719adffc65. The share is a public, server-rendered snapshot of the same chat in a bare UI with the same `data-testid` structure. It makes no `/rest/` calls, so it is only useful for the DOM/HTML.

### Known limitations

- HTML exports contain only the messages currently in the DOM, so lazily rendered or virtualized history can be missing.
- HTML export embeds raw page `innerHTML`, including site classes and inline SVG, with no sanitizing.
- It uses `document.onmousemove`/`onmouseup` assignments, which can clobber the page's own handlers.
- Polls `init` every 3s indefinitely.

## Guiding principles

- This is a personal tool. Keep the code small and fix the cases that actually come up: when an export comes out wrong, analyze that chat and fix it then. Don't build speculative handling, fallback chains or generic frameworks for cases nobody has hit.
- Use one data source per site and format. Pick whichever gives complete output with the least code. A site's own same-origin API is fine: API shapes change, but so do DOM class names and test ids, and an API usually returns the whole conversation and the original Markdown. Prefer it when the DOM is virtualized or would need clicking or scrolling to reveal content.
- Don't fall back silently from the API to the DOM. If the source fails, the export fails visibly on the button and in the console, and the fix goes in the next session.
- HTML export is a quick copy of what is rendered on the page and makes no promise of completeness. When we know it may be partial, the button says so.
- Record what was verified, and when, in this file, with the site's real selector or field names, so the next fix starts from facts.

## Conventions

- Plain JavaScript in a single userscript file with no build step unless one is added deliberately. It should run in Tampermonkey and Violentmonkey.
- Keep the userscript metadata block accurate: bump `@version` on every behaviour change, and keep `@match`/`@include` and `@grant` minimal.
- Don't add back `@downloadURL`/`@updateURL` pointing at Greasy Fork. Only add update URLs if we publish this script ourselves.
- English only, no localization tables.
- Isolate per-site logic (selectors, code-block parsing, title lookup) so a site's DOM change touches one place.
- Credit the original author and keep the MIT licence notice in the derived script.

## Testing

There are no automated tests. To test manually, install the script in a userscript manager, open a conversation on each supported site, export every format, and check the output: message order, roles, code fences and languages, math, lists, links, and the title/filename.

Quick check without installing: use [devserver/](devserver/AGENTS.md). It serves the working copy on `127.0.0.1:8765`, and `harness.js` loads it into a chat tab: by `fetch` on claude.ai, through a popup relay where the CSP blocks localhost (Gemini). The harness stubs `GM_*`, captures exports as Blobs, and loads the script with `eval` and a named Trusted Types policy, never a `default` one, which would hide `innerHTML` regressions.
