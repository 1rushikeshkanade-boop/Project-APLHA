const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { start, phone, FIX } = require('./helpers.cjs');
let env; before(async () => { env = await start() }); after(() => env.stop());
const EPUB = fs.readFileSync(path.join(FIX, 'gutenberg.epub')), PDF = fs.readFileSync(path.join(FIX, 'with-contents.pdf'));
const file = b => r => r.fulfill({ status: 200, headers: { 'content-type': 'application/octet-stream', 'x-size': String(b.length) }, body: b });
/* A phone whose Android side answers library/... with reply. asked holds the books that were fetched. */
const run = (name, reply, fn, o = {}) => test(name, async () => {
  const t = await phone(env, { ...o, init: o.web ? undefined : () => { window.PLNative = { libraries: () => true } } }), p = t.page; t.asked = []; t.reply = reply;
  await t.ctx.route('**/library/**', r => { const u = new URL(r.request().url()); if (!/^\/library\/(gutenberg|oapen)\//.test(u.pathname)) return r.continue(); t.asked.push(u.pathname); return t.reply(r) });
  t.find = async q => { if (!await p.locator('#lbQ').isVisible()) { await p.click('[data-view=lib]'); await p.click('[data-sj=view][data-on=free]') } await p.fill('#lbQ', q); await p.waitForTimeout(260); await p.waitForFunction(() => !/Loading/.test(document.querySelector('#lbOut').textContent)) };
  t.show = async key => { await p.locator(`#lbOut [data-key="${key}"]`).first().click(); await p.waitForTimeout(300) };
  t.get = async key => { await t.show(key); await p.click('[data-lb=get]'); await p.waitForSelector('[data-lb=read]') };
  try { await fn(t, p); assert.deepEqual(t.errors, []); assert.deepEqual([...t.hosts], [new URL(env.url).host]); assert.equal(t.calls.length, 0) } finally { await t.done() }
});
const titles = p => p.$$eval('#lbOut .lb-row b', L => L.map(b => b.textContent));
const no = r => r.fulfill({ status: 500, body: '' });

run('searching finds books by title, author and translator, whatever the accents, and asks nobody', no, async (t, p) => {
  await t.find('origin of species'); assert.match((await titles(p))[0], /Origin of Species/);
  await t.find('machiavelli prince'); assert.equal((await titles(p))[0], 'The Prince');
  await t.find('Niccolo  MACHIAVELLI marriott'); assert.equal((await titles(p))[0], 'The Prince');
  await t.find('calculus made easy'); assert.equal((await titles(p))[0], 'Calculus Made Easy');
  await t.find('circular economy'); assert.ok((await titles(p)).length > 3); assert.match(await p.textContent('#lbOut h2'), /Modern books/);
  await t.find('48 laws of power'); assert.match(await p.textContent('#lbOut'), /still in copyright/);
  await t.find('qqzx .*(<i>'); assert.match(await p.textContent('#lbOut'), /Neither library/);
  assert.deepEqual(t.asked, []) });

test('every suggested book is in the list and named once', () => { const src = fs.readFileSync(path.join(__dirname, '../web/library.js'), 'utf8'), ids = [...src.matchAll(/\[(\d+),\d+,'/g)].map(m => m[1]), have = new Set(fs.readFileSync(path.join(__dirname, '../web/free/gutenberg.txt'), 'utf8').split('\n').map(l => l.split('\t')[0])); assert.ok(ids.length > 25); assert.deepEqual(ids.filter((x, i) => !have.has(x) || ids.indexOf(x) !== i), []) });

run('subjects narrow the search, more results open, and the choice can be taken back', no, async (t, p) => {
  await t.find(''); assert.ok(await p.locator('#lbOut .card').count() > 25); for (const s of ['Psychology', 'Maths', 'Power and people']) assert.ok((await p.textContent('#lbOut')).includes(s));
  await p.click('#lbSubj >> text=Physics'); await p.waitForTimeout(200); assert.match((await titles(p)).slice(0, 3).join(), /Candle|Opticks|Light/); const n = (await titles(p)).length;
  await p.locator('[data-lb=more]').first().click(); await p.waitForTimeout(200); assert.equal((await titles(p)).length, n + 40);
  await t.find('light'); assert.ok((await titles(p)).length > 2); await p.click('#lbSubj >> text=Physics'); await t.find(''); assert.ok(await p.locator('#lbOut .card').count() > 25) });

run('a classic becomes a book with cover, chapters, subject shelf and the reader’s own settings', file(EPUB), async (t, p) => {
  await t.find('chemical history of a candle'); await t.get('g14474'); assert.deepEqual(t.asked, ['/library/gutenberg/14474']);
  const b = await p.evaluate(() => { const [b] = window.PL.books(); return { ...b, cover: b.cover.length } }); assert.equal(b.title, 'The Chemical History of a Candle'); assert.equal(b.author, 'Michael Faraday'); assert.equal(b.subject, 'Physics'); assert.ok(b.cover > 2000);
  await p.click('[data-lb=read]'); await p.waitForFunction(() => window.PL.R.outline.length && document.querySelector('#spin').hidden);
  const r = await p.evaluate(async () => { const { R, pageText } = window.PL, T = []; for (let i = 1; i <= R.pdf.numPages; i++) T.push(await pageText(i)); return { T, O: R.outline.map(o => [o.t, o.d, o.pg]), hacked: !!window.HACKED } });
  const all = r.T.map(x => x.plain).join('\n'), on = m => r.T.findIndex(x => x.plain.includes(m)) + 1;
  assert.deepEqual(r.O.map(o => o.slice(0, 2)), [['Chapter I. The Bridge', 0], ['The green book', 1], ['Chapter II. The Flood', 0]]); assert.equal(r.O[0][2], on('MARK-A')); assert.equal(r.O[2][2], on('MARK-C')); assert.ok(on('MARK-C') > on('MARK-B'));
  assert.ok(!r.hacked); assert.ok(!/LICENCE|WRAPPER|Pg 7|HACKED|color:red/.test(all)); assert.ok(all.includes('naïve as he seemed. Ἀρετή.')); assert.match(all, /Carts 41/); assert.match(all, /Project Gutenberg, book 14474/);
  assert.ok(r.T[on('MARK-A') - 1].html.includes('<h3>Chapter I. The Bridge</h3>')); assert.match(r.T.map(x => x.plain).join(' '), /the river rose and MARK-B fell again\./);
  /* the picture and the formula are really drawn */
  const ink = await p.evaluate(async n => { const out = []; for (const i of n) { const pg = await window.PL.R.pdf.getPage(i), v = pg.getViewport({ scale: 1 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; const x = c.getContext('2d'); await pg.render({ canvasContext: x, viewport: v }).promise; const d = x.getImageData(0, 0, c.width, c.height).data; let blue = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 2] > 130 && d[k] < 80) blue++; const ops = await pg.getOperatorList(); out.push([blue, ops.fnArray.includes(window.pdfjsLib.OPS.constructPath)]) } return out }, [on('MARK-B'), r.O[1][2], on('MARK-C')]);
  assert.ok(Math.max(ink[0][0], ink[1][0]) > 5000); assert.ok(ink[2][1]) });

run('a modern book is kept exactly as its publisher made it, under the library’s title', file(PDF), async (t, p) => {
  await t.find('impossibilities of the circular economy'); const key = await p.locator('#lbOut [data-key^=o]').first().getAttribute('data-key'); await t.show(key); assert.match(await p.textContent('#menuBody'), /OAPEN Library.*CC/s); await p.click('[data-lb=get]'); await p.waitForSelector('[data-lb=read]');
  assert.deepEqual(t.asked, ['/library/oapen/' + key.slice(1)]); const [b, same] = await p.evaluate(async () => { const [b] = window.PL.books(), f = await window.PL.DB.get('files', b.id); return [b, f.data.byteLength] }); assert.match(b.title, /Circular Economy/); assert.equal(same, PDF.length); assert.equal(b.pages, 12) });

run('a downloaded book stays after a restart, is not fetched twice and can be removed and fetched again', file(EPUB), async (t, p) => {
  await t.find('as a man thinketh'); await t.get('g4507'); await p.reload(); await p.evaluate(() => window.PL.ready); await p.waitForTimeout(200);
  await t.find('as a man thinketh'); assert.match(await p.textContent('#lbOut'), /In library/); await t.show('g4507'); await p.click('[data-lb=read]'); await p.waitForFunction(() => window.PL.R.pdf); assert.equal(t.asked.length, 1);
  await p.evaluate(() => window.PL.closeReader()); await p.waitForTimeout(200); await p.click('[data-sj=view][data-on=""]'); await p.click('[data-menu]'); await p.waitForTimeout(300); await p.click('[data-del]'); await p.click('#dlgY'); await p.waitForTimeout(200); await p.click('[data-sj=view][data-on=free]'); await t.find('as a man thinketh'); await t.get('g4507'); assert.equal(t.asked.length, 2) });

for (const [name, reply, re] of [['no internet', r => r.abort(), /Check your internet/], ['no answer', r => r.fulfill({ status: 504, body: '' }), /Check your internet/], ['a missing book', r => r.fulfill({ status: 404, body: '' }), /no longer has/], ['a busy library', r => r.fulfill({ status: 502, body: '' }), /busy or refused/],
  ['a web page instead of a book', file(Buffer.from('<html>Are you a robot?</html>')), /not a book/], ['half a book', r => r.fulfill({ status: 200, headers: { 'x-size': '999999' }, body: EPUB }), /stopped halfway/], ['a damaged book', file(Buffer.concat([Buffer.from('PK'), Buffer.alloc(900)])), /could not be turned/]])
  run(`${name} is explained, leaves nothing behind and can be tried again`, reply, async (t, p) => {
    await t.find('as a man thinketh'); await t.show('g4507'); await p.click('[data-lb=get]'); await p.waitForSelector('#menuBody [role=alert]'); assert.match(await p.textContent('#menuBody [role=alert]'), re); assert.equal(await p.evaluate(() => window.PL.books().length), 0); assert.equal(await p.locator('iframe').count(), 0);
    t.reply = file(EPUB); await p.click('[data-lb=get]'); await p.waitForSelector('[data-lb=read]') });

run('a download can be cancelled, and goes on when its sheet is closed', async r => { await new Promise(d => setTimeout(d, 500)); await file(EPUB)(r).catch(() => {}) }, async (t, p) => {
  await t.find('as a man thinketh'); await t.show('g4507'); await p.click('[data-lb=get]'); await p.click('[data-lb=stop]'); await p.waitForSelector('[data-lb=get]:not([disabled])'); await p.waitForTimeout(600); assert.equal(await p.evaluate(() => window.PL.books().length), 0); assert.equal(await p.locator('#menuBody [role=alert]').count(), 0);
  await p.click('[data-lb=get]'); await p.mouse.click(200, 60); await p.waitForFunction(() => window.PL.books().length === 1); await p.waitForFunction(() => /is in your library/.test(document.querySelector('#toast').textContent)) });

run('in a browser without the app, the search works and downloads are explained', no, async (t, p) => { await t.find('meditations'); await t.show('g2680'); assert.match(await p.textContent('#menuBody'), /app for Android/); assert.equal(await p.locator('[data-lb=get]').count(), 0) }, { web: true });

for (const [w, h, scheme] of [[320, 568, 'light'], [412, 915, 'dark'], [600, 960, 'light']])
  run(`the tab and the sheet fit a ${w} × ${h} ${scheme} screen`, no, async (t, p) => {
    for (const q of ['', 'philosophy']) { await t.find(q); const o = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll('#v-lib :is(button,input)')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 36 }).map(e => e.textContent) })); assert.deepEqual(o, { wide: false, small: [] }) }
    await p.locator('.lb-row').first().click(); await p.waitForTimeout(300); const b = await p.locator('#menuSheet').boundingBox(), g = await p.locator('[data-lb=get]').boundingBox(); assert.ok(b.y >= 0 && g.y + g.height <= h) }, { size: { width: w, height: h }, opts: { colorScheme: scheme } });
