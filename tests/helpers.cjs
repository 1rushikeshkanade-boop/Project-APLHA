const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const WEB = path.join(__dirname, '..', 'web'), FIX = path.join(__dirname, 'fixtures');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
const KEY = 'sk-ant-api03-' + 'test'.repeat(8);

async function start() {
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/blank') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<title>blank</title>') }
    const f = path.join(WEB, u === '/' ? 'index.html' : u);
    fs.readFile(f, (e, b) => { if (e || !f.startsWith(WEB)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b) });
  });
  await new Promise(d => server.listen(0, d));
  return { url: `http://localhost:${server.address().port}`, browser: await chromium.launch(), async stop() { await this.browser.close(); server.close() } };
}

/* A chapter story the way the AI is asked to write it. */
const scene = (o = {}) => { const v = { heading: 'A lamp maker', picture: 'p4 dusk village: king left offer lamp shine; moon right', text: 'He wrote down how each lamp burned, so he could predict it.', ...o }; return `## ${v.heading}\n${v.picture}\n${v.text}\n` };
const story = (o = {}) => { const v = { title: 'The patient lamp maker', hook: 'What can a year of small notes teach you?', symbol: 'lamp', takeaways: ['Keep records.', 'Patterns appear slowly.', 'Prediction is the test.'],
  scenes: [scene(), scene({ heading: 'How he learned', picture: 'p5 sea steps: Watch > Write > Predict' }), scene({ heading: 'The visitor', picture: 'p6 ember room: king right point; stranger left leave' })], ...o };
  return `# ${v.title}\n? ${v.hook}\n* ${v.symbol}\n${v.scenes.join('')}${v.takeaways.map(x => '+ ' + x).join('\n')}` };

/* The API's event stream, as documented for POST /v1/messages with stream: true. */
function sse(text, { stop = 'end_turn', usage = { input_tokens: 5200, output_tokens: 3100 } } = {}) {
  const ev = (t, d) => `event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`, parts = text.match(/[\s\S]{1,120}/g) || [];
  return ev('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { ...usage, output_tokens: 1 } } }) +
    ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }) + parts.map(p => ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: p } })).join('') +
    ev('content_block_stop', { index: 0 }) + ev('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: usage.output_tokens } }) + ev('message_stop', {});
}
const CORS = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' };
const ok = (s, o) => r => r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: sse(typeof s === 'string' ? s : JSON.stringify(s), o) });
const fail = (status, type, message) => r => r.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json', 'x-should-retry': 'false' }, body: JSON.stringify({ type: 'error', error: { type, message } }) });

/* A phone with Paperlight open. api answers calls to Anthropic; calls and errors are recorded. */
async function phone(env, { api, size = { width: 412, height: 915 }, inset = 36, init, key, glim = false, opts = {} } = {}) {
  const ctx = await env.browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 1, ...opts });
  const page = await ctx.newPage(), t = { ctx, page, calls: [], hosts: new Set(), errors: [] };
  page.on('pageerror', e => t.errors.push(e.message));
  page.on('request', q => { const u = new URL(q.url()); if (/^http/.test(u.protocol)) t.hosts.add(u.host) });
  await ctx.route('https://api.anthropic.com/**', async r => { t.calls.push({ headers: await r.request().allHeaders(), body: r.request().postDataJSON(), url: r.request().url() }); await (t.api || api || fail(500, 'api_error', 'no mock'))(r) });
  await page.addInitScript(px => { const f = () => document.documentElement && document.documentElement.style.setProperty('--nst', px + 'px'); f(); document.addEventListener('DOMContentLoaded', f) }, inset);
  if (key) await page.addInitScript(k => { if (location.protocol !== 'about:') localStorage.setItem('pl.anthropicKey', JSON.stringify(k)) }, KEY);
  /* Celebrations cover the page, so only the tests about Glim switch them on. */
  if (!glim) await page.addInitScript(() => { if (location.protocol !== 'about:' && !localStorage.getItem('pl.glim')) localStorage.setItem('pl.glim', '{"fun":false,"sound":false}') });
  if (init) await page.addInitScript(init);
  await page.goto(env.url + '/'); await page.evaluate(() => window.PL.ready);
  t.add = async name => { await page.setInputFiles('#file', path.join(FIX, name)); await page.waitForFunction(() => /Added|already/.test(document.querySelector('#toast').textContent)) };
  t.open = async (name, at = 1) => { await t.add(name); await page.locator('[data-open]').first().click(); await page.waitForFunction(() => window.PL.R.pdf && window.PL.R.book && document.querySelector('#spin').hidden); await page.waitForTimeout(150); if (at !== 1) await page.evaluate(n => window.PL.go(n), at) };
  t.menu = async () => { if (!await page.evaluate(() => document.querySelector('#reader').classList.contains('ui'))) await page.mouse.click(206, 450); await page.waitForTimeout(260) };
  t.sheet = async () => { await t.menu(); await page.click('#stBtn'); await page.waitForTimeout(300) };
  t.convert = async () => { await t.sheet(); await page.click('[data-st=convert]') };
  t.done = () => ctx.close();
  return t;
}
module.exports = { start, phone, story, scene, sse, ok, fail, KEY, FIX, CORS };
