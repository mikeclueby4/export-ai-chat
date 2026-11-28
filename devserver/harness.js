// Paste into a chat tab (javascript_tool) to load the working copy of the userscript from the devserver.
// Safe to re-run: it reloads the script. Afterwards: await __exp.export('md') → {name, text, toast}. See AGENTS.md.
await (async () => {
    const ORIGIN = 'http://127.0.0.1:8765';
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const H = window.__exp ??= {};
    if (!H.patched) {
        // Once per page: stand-ins for the userscript manager, and capture of the exported Blob instead of a real download.
        H.patched = true;
        window.GM_addStyle = css => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); };
        window.GM_getValue = (k, d) => d;
        window.GM_setValue = () => {};
        H.blobs = []; H.names = [];
        const createObjectURL = URL.createObjectURL;
        URL.createObjectURL = b => { H.blobs.push(b); return createObjectURL.call(URL, b); };
        const click = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
            if (!this.href.startsWith('blob:')) return click.call(this);
            H.names.push(this.download);
        };
        // A named policy, not "default": a default policy would hide innerHTML regressions in the script.
        try { H.policy = window.trustedTypes?.createPolicy('exportAiChatDev', { createScript: s => s }); } catch (e) { H.policyError = String(e); }
        addEventListener('message', e => {
            if (e.origin !== ORIGIN || !e.data?.exportAiChatSrc) return;
            try { H.load(e.data.exportAiChatSrc); H.error = null; } catch (err) { H.error = String(err); }
        });
    }
    // Redefined on every run, so edits to this file take effect without reloading the tab.
    H.load = src => {
        document.querySelectorAll('.ai-export-drag-box, .ai-export-toast, #__expRelay').forEach(e => e.remove());
        // Build the button now, before an earlier injected copy's 3s poll recreates its own.
        src = src.replace('setTimeout(init, 1000);', 'init();');
        const code = s => H.policy ? H.policy.createScript(s) : s;
        try {
            (0, eval)(code(src)); // Gemini: eval allowed, Trusted Types enforced
        } catch (e) {
            if (!(e instanceof EvalError)) throw e;
            // claude.ai: no unsafe-eval, but an inline script carrying the page's own nonce runs.
            const s = document.createElement('script');
            s.nonce = document.querySelector('script[nonce]')?.nonce ?? '';
            s.textContent = code(src);
            document.head.appendChild(s);
            s.remove();
        }
        H.loaded = src.length;
    };
    H.export = async ext => {
        H.blobs.length = H.names.length = 0;
        document.querySelector('.ai-export-toast')?.remove();
        const btn = [...document.querySelectorAll('.ai-export-menu-item')].find(b => b.textContent.endsWith('.' + ext.toUpperCase()));
        if (!btn) return { error: 'no menu item for ' + ext };
        btn.click();
        for (let t = 0; t < 150 && !H.blobs.length && !document.querySelector('.ai-export-toast.error'); t++) await sleep(200);
        await sleep(300); // the warnings toast appears just after the Blob
        return { name: H.names[0], text: await H.blobs[0]?.text(), toast: document.querySelector('.ai-export-toast')?.innerText ?? null };
    };
    H.loaded = 0; H.error = null;
    let src;
    try { src = await (await fetch(ORIGIN + '/export-ai-chat.user.js', { cache: 'no-store' })).text(); } catch (e) { /* CSP blocks localhost: use the relay */ }
    if (src) {
        H.load(src);
        return `loaded ${H.loaded} chars via fetch` + (document.querySelector('.ai-export-drag-box') ? '' : ', but no button appeared: check the console');
    }
    // Popups need a real user gesture, so this button has to be clicked with the computer tool.
    const b = document.createElement('button');
    b.id = '__expRelay';
    b.textContent = 'LOAD export-ai-chat';
    Object.assign(b.style, { position: 'fixed', top: '10px', left: '50%', zIndex: 2147483647, padding: '10px', background: '#c00', color: '#fff', border: 0 });
    b.onclick = () => window.open(ORIGIN + '/relay.html', '_blank', 'width=320,height=160');
    document.body.appendChild(b);
    return 'fetch blocked: click the red "LOAD export-ai-chat" button, then check __exp.loaded / __exp.error' + (H.policyError ? ' (policy error: ' + H.policyError + ')' : '');
})();
