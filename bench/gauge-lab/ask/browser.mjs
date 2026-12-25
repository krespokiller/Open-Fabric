// A browser that an agent uses with words, as a person would (E31): it sees the text of the page and the things that can be pressed or
// filled in, each with a number. Never the code of the page nor the calls. Needs Playwright on the machine; the bench does not.
//   const b = await startBrowser('http://127.0.0.1:8080'); fs.writeFileSync('browser', b.command, { mode: 0o755 }); ... await b.stop();
import http from 'node:http';
import { createRequire } from 'node:module';

export const HELP = `browser open /          opens a page of the service
browser look            shows the page again
browser click 3         presses the thing number 3
browser type 5 "text"   fills in the box number 5 (dates as 2026-12-31, date and time as 2026-12-31T10:00)
browser choose 7 "one"  chooses in the list number 7
browser back            goes back`;
const MOST = 9000;

// Runs in the page. Numbers what can be used and writes down what is seen, in order.
function read() {
  document.querySelectorAll('[data-n]').forEach((e) => e.removeAttribute('data-n'));
  const out = []; let line = ''; let n = 0; const end = () => { if (line.trim()) out.push(line.replace(/\s+/g, ' ').trim()); line = ''; };
  const seen = (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && !e.hidden; };
  const label = (e) => (e.labels?.[0]?.innerText || e.getAttribute('aria-label') || e.placeholder || e.title || '').replace(/\s+/g, ' ').trim();
  const walk = (node) => {
    if (node.nodeType === 3) { line += node.data.replace(/\s+/g, ' '); return; }
    if (node.nodeType !== 1 || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'svg'].includes(node.tagName) || !seen(node)) return;
    const t = node.tagName; const kind = (node.type || '').toLowerCase(); const mark = () => { node.dataset.n = String(++n); return `[${n}]`; }; const off = node.disabled ? ', cannot be used now' : '';
    if (t === 'INPUT' && kind === 'hidden') return;
    if (t === 'INPUT' && ['checkbox', 'radio'].includes(kind)) { line += ` ${mark()} (${kind}, ${node.checked ? 'on' : 'off'}${off}: ${label(node)}) `; return; }
    if (t === 'INPUT' && ['submit', 'button', 'reset'].includes(kind)) { line += ` ${mark()} button "${node.value}"${off} `; return; }
    if (t === 'INPUT' || t === 'TEXTAREA') { line += ` ${mark()} box (${kind || 'text'}${off}: ${label(node)}) = "${node.value}" `; return; }
    if (t === 'SELECT') { line += ` ${mark()} list (${label(node)}${off}) = "${node.selectedOptions[0]?.text.trim() ?? ''}", can be: ${[...node.options].slice(0, 40).map((o) => `"${o.text.trim()}"`).join(', ')} `; return; }
    if (t === 'BUTTON' || node.getAttribute('role') === 'button') { line += ` ${mark()} button "${node.innerText.replace(/\s+/g, ' ').trim() || label(node)}"${off} `; return; }
    if (t === 'A' && node.hasAttribute('href')) { line += ` ${mark()} link "${node.innerText.replace(/\s+/g, ' ').trim() || label(node)}" `; return; }
    if (t === 'BR') { end(); return; }
    const block = !/^(inline|contents)/.test(getComputedStyle(node).display) && !['TD', 'TH'].includes(t); if (block) end();
    if (/^H[1-6]$/.test(t)) line += '# ';
    for (const c of node.childNodes) walk(c);
    if (['TD', 'TH'].includes(t)) line += ' | '; if (block) end();
  };
  walk(document.body); end(); return out.join('\n');
}

export async function startBrowser(base, { port = 0 } = {}) {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
  const browser = await chromium.launch(); const context = await browser.newContext(); const page = await context.newPage(); page.setDefaultTimeout(5000); let said = []; let steps = 0;
  page.on('dialog', async (d) => { said.push(`The page said: "${d.message()}"`); await d.accept().catch(() => {}); });
  // Nothing outside the service: what a page asks from the internet is not there.
  await context.route((u) => u.origin !== base, (r) => r.abort());
  const settle = async () => { await page.waitForLoadState('load').catch(() => {}); await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(150); };
  const at = async (n) => { const e = page.locator(`[data-n="${Number(n)}"]`); if (!(await e.count())) throw new Error(`there is no number ${n} on the page; look again`); return e; };
  const act = async ([what, a, ...rest]) => {
    const text = rest.join(' ');
    if (what === 'open') { if (!/^\//.test(a ?? '')) throw new Error('a page starts with /'); await page.goto(base + a); } else if (what === 'back') await page.goBack(); else if (what === 'click') await (await at(a)).click(); else if (what === 'type') await (await at(a)).fill(text);
    else if (what === 'choose') { const e = await at(a); await e.selectOption({ label: text }).catch(() => e.selectOption(text)); } else if (what !== 'look') return HELP;
    await settle(); const seen = await page.evaluate(read); const all = [...said, `Page ${new URL(page.url()).pathname}`, seen || '(the page is empty)'].join('\n'); said = [];
    return all.length > MOST ? `${all.slice(0, MOST)}\n(the page goes on)` : all;
  };
  let turn = Promise.resolve();
  const server = http.createServer((req, res) => { let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => { turn = turn.then(async () => { steps++; let out; try { out = await act(JSON.parse(body)); } catch (e) { out = `It could not be done: ${e.message.split('\n')[0]}`; } res.end(out); }); }); });
  await new Promise((ok) => { server.listen(port, '127.0.0.1', ok); });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const command = `#!/usr/bin/env node\nfetch(${JSON.stringify(url)}, { method: 'POST', body: JSON.stringify(process.argv.slice(2)) }).then((r) => r.text()).then((t) => console.log(t), () => { console.log('the browser does not answer'); process.exit(1); });\n`;
  return { command, act, steps: () => steps, stop: async () => { server.closeAllConnections(); server.close(); await browser.close(); } };
}
