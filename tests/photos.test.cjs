/* Photos of a paper book. The words come from tests/fixtures/photos/*.json, which is what Google's text recognition
   read from the same pictures on an Android 14 phone image (see android/.../PhotoTextTest.kt). */
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const { start, phone, story, ok, FIX } = require('./helpers.cjs');
const DIR = path.join(FIX, 'photos'), pic = n => path.join(DIR, n + '.jpg'), read = n => JSON.parse(fs.readFileSync(path.join(DIR, n + '.jpg.json')));
let env; before(async () => { env = await start() }); after(() => env.stop());

/* The app's side: answers with the recorded lines of the picture that has the same shape, in the size it was given. */
const app = `window.PLNative={secretGet:()=>JSON.parse(localStorage.getItem('pl.anthropicKey')||'""'),secretSet(){},readPhoto(id,b64){window.reads=(window.reads||0)+1;if(window.hold)return;const i=new Image();i.onload=()=>{
  const e=window.next&&window.next.length?window.next.shift():window.SHOTS.find(s=>Math.abs(s.W/s.H-i.width/i.height)<.02)||{lines:[],W:1,H:1},k=i.width/e.W;
  window.plPhotoText(id,JSON.stringify(e.error?e:{lines:e.lines.map(l=>({...l,x:l.x*k,y:l.y*k,w:l.w*k,h:l.h*k}))}))};i.src='data:image/jpeg;base64,'+b64}}`;
const shots = () => [read('IMG_9'), read('IMG_10')];
const run = (name, o, fn) => test(name, async () => { const t = await phone(env, { ...o, init: app + ';window.SHOTS=' + JSON.stringify(shots()) }), p = t.page;
  t.photos = async (...names) => { await p.setInputFiles('#phPick', names.map(pic)); await p.waitForFunction(() => !document.querySelector('.ph-grid .wait') && document.querySelector('[data-ph=save]:not(:disabled)'), null, { timeout: 60000 }) };
  t.start = async () => { await p.click('#addBtn'); await p.click('[data-ph=open]'); await p.waitForSelector('#phChapter') };
  t.save = async () => { await p.click('[data-ph=save]'); await p.waitForSelector('[data-ph=next]') };
  t.chapter = async (title, chapter, ...names) => { await t.start(); if (title) await p.fill('#phTitle', title); await p.fill('#phChapter', chapter); await t.photos(...names); await t.save() };
  t.text = n => p.evaluate(async n => (await window.PL.pageText(n)), n);
  try { await fn(t, p); assert.deepEqual(t.errors, []) } finally { await t.done() } });
const opened = p => p.waitForFunction(() => window.PL.R.pdf && document.querySelector('#spin').hidden);

run('photos become a readable chapter: right order, open book split, no page numbers, whole paragraphs', {}, async (t, p) => {
  await t.start(); await p.fill('#phTitle', 'The Art of War'); await p.fill('#phChapter', 'Laying plans'); await t.photos('IMG_10', 'IMG_9');
  assert.equal(await p.locator('.ph-grid li').count(), 3, 'one page and two from the open book'); assert.equal(await p.locator('.few').count(), 0);
  await t.save(); await p.click('[data-ph=text]'); await opened(p); assert.equal(await p.evaluate(() => window.PL.R.pdf.numPages), 3);
  const [a, b, c] = [await t.text(1), await t.text(2), await t.text(3)];
  assert.match(a.html, /<h3>[^<]*LAYING PLANS<\/h3>/); assert.match(a.plain, /^I\. LAYING PLANS Sun Tzu said/); assert.match(b.plain, /^The Commander stands/); assert.match(c.plain, /^If he is secure/);
  assert.match(b.plain, /marshaling of the army in its proper subdivisions, the graduations of rank/); assert.match(b.plain, /crush him\.?$/); assert.match(c.plain, /likely to win or lose\.?$/);
  for (const [x, n] of [[a, 6], [b, 5], [c, 5]]) assert.equal((x.html.match(/<p/g) || []).length, n, x.html);
  assert.ok(await p.isVisible('#cols')); assert.match(await p.textContent('#cols'), /Sun Tzu/); assert.equal(t.calls.length, 0); assert.deepEqual([...t.hosts], [new URL(env.url).host]) });

run('the pictures are kept, and search and contents work', {}, async (t, p) => { await t.chapter('War', 'Laying plans', 'IMG_9', 'IMG_10'); await p.click('[data-ph=pages]'); await opened(p); await p.waitForSelector('#sheet canvas');
  const dark = await p.evaluate(() => { const c = document.querySelector('#sheet canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let paper = 0, black = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 150) paper++; if (d[i] < 90) black++ } return [paper / d.length * 4, black / d.length * 4] }); assert.ok(dark[0] > .4 && dark[1] > .02, String(dark));
  await p.waitForFunction(() => window.PL.R.outline.length === 1); assert.equal(await p.evaluate(() => window.PL.R.outline[0].t), 'Laying plans');
  await t.menu(); await p.click('#findBtn'); await p.fill('#sIn', 'deception'); await p.click('#sForm button'); await p.waitForFunction(() => /1 result/.test(document.querySelector('#sRes').textContent)); assert.match(await p.textContent('#sRes'), /Page 2/) });

run('a story is made from a photographed chapter only after Convert is pressed', { key: true, api: ok(story()) }, async (t, p) => { await t.chapter('War', 'Laying plans', 'IMG_9', 'IMG_10'); await p.click('[data-ph=story]'); await p.waitForSelector('[data-st=convert]:not(:disabled)'); assert.match(await p.textContent('#storySheet'), /Laying plans.*Pages 1 to 3/s); assert.equal(t.calls.length, 0);
  await p.click('[data-st=convert]'); await p.waitForSelector('#story:not([hidden])'); assert.equal(t.calls.length, 1); const sent = JSON.stringify(t.calls[0].body); assert.match(sent, /All warfare is based on deception/); assert.match(sent, /Chapter: Laying plans/); assert.ok(!/image/.test(JSON.stringify(t.calls[0].body.messages)), 'no photo leaves the phone') });

run('Ask sends the words of the page, not the photo', { key: true, api: ok({ answer: 'Because.', example: '', formula: '', symbols: [], source: 'pages', pages: [2] }) }, async (t, p) => { await t.chapter('War', 'Laying plans', 'IMG_9', 'IMG_10'); await p.click('[data-ph=pages]'); await opened(p); await t.menu(); await p.click('#askBtn'); await p.fill('#akQ', 'Why deceive?'); assert.equal(await p.getAttribute('[data-ak=pic]', 'aria-checked'), 'false'); await p.click('[data-ak=answer]'); await p.waitForSelector('.ak-a'); assert.equal(typeof t.calls[0].body.messages[0].content, 'string'); assert.match(t.calls[0].body.messages[0].content, /governed by five constant factors/) });

run('a second chapter joins the book, and the last one can be taken back', {}, async (t, p) => { await t.chapter('War', 'One', 'IMG_9'); await p.click('[data-ph=next]'); assert.equal(await p.locator('#phTitle').count(), 0); await p.fill('#phChapter', 'Two <b>'); await t.photos('IMG_10'); await t.save();
  assert.equal(await p.evaluate(() => window.PL.books().length), 1); await p.click('[data-ph=text]'); await opened(p); assert.equal(await p.evaluate(() => window.PL.R.page), 2, 'opens at the new chapter'); assert.match((await t.text(1)).plain, /Sun Tzu/); assert.match((await t.text(2)).plain, /Commander/);
  await p.waitForFunction(() => window.PL.R.outline.length === 2); assert.deepEqual(await p.evaluate(() => window.PL.R.outline.map(o => [o.t, o.pg])), [['One', 1], ['Two <b>', 2]]);
  await p.evaluate(() => { const b = window.PL.R.book; b.bookmarks = [{ page: 1 }, { page: 3 }]; window.PL.closeReader() }); await p.click('[data-view=lib]'); await p.click('[data-menu]'); await p.click('[data-ph=cut]'); await p.click('#dlgY'); await p.waitForFunction(() => /Chapter removed/.test(document.querySelector('#toast').textContent));
  assert.deepEqual(await p.evaluate(() => { const b = window.PL.books()[0]; return [b.pages, b.page, b.bookmarks.length] }), [1, 1, 1]); await p.click('[data-menu]'); assert.equal(await p.locator('[data-ph=cut]').count(), 0, 'the only chapter stays'); await p.click('#menuSheet [data-open]'); await opened(p); assert.equal(await p.evaluate(() => window.PL.R.pdf.numPages), 1) });

run('unsaved photos survive a restart, and pages can be moved and removed', {}, async (t, p) => { await t.start(); await p.fill('#phTitle', 'War'); await p.fill('#phChapter', 'Plans'); await t.photos('IMG_9', 'IMG_10'); await p.click('[data-ph=move][data-i="0"][data-by="1"]'); await p.waitForTimeout(100);
  await p.reload(); await p.evaluate(() => window.PL.ready); await t.start(); await p.waitForSelector('.ph-grid li'); assert.equal(await p.inputValue('#phTitle'), 'War'); assert.equal(await p.inputValue('#phChapter'), 'Plans'); assert.equal(await p.locator('.ph-grid li').count(), 3);
  await p.click('[data-ph=del][data-i="2"]'); assert.equal(await p.locator('.ph-grid li').count(), 2); await t.save(); await p.click('[data-ph=text]'); await opened(p); assert.match((await t.text(1)).plain, /^The Commander/); assert.match((await t.text(2)).plain, /Sun Tzu/);
  assert.equal(await p.evaluate(async () => (await window.PL.DB.all('files')).length), 1, 'no draft is left behind'); await p.reload(); await p.evaluate(() => window.PL.ready); assert.equal(await p.locator('.card,.hero').count() > 0, true) });

run('a sideways photo is turned, and a photo without words is pointed out', {}, async (t, p) => { await p.evaluate(s => { window.next = s }, [read('sideways'), { ...read('IMG_9'), W: 1500 }, { lines: [], W: 1, H: 1 }]); await t.start(); await p.fill('#phTitle', 'War'); await t.photos('sideways'); assert.equal(await p.evaluate(() => window.reads), 2);
  assert.ok(await p.evaluate(async () => { const f = (await window.PL.DB.all('files'))[0]; return f.h > f.w }), 'now upright'); await t.photos('blurred'); assert.equal(await p.locator('.few').count(), 1); assert.match(await p.textContent('#phPages'), /sharper photo/) });

run('pictures that cannot be opened or read are explained and the rest is kept', {}, async (t, p) => { await t.start(); await p.fill('#phTitle', 'War'); await p.setInputFiles('#phPick', [{ name: 'a.heic', mimeType: 'image/heic', buffer: Buffer.from('nope') }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(pic('IMG_9')) }]); await p.waitForFunction(() => /JPEG/.test(document.querySelector('#toast').textContent)); assert.equal(await p.locator('.ph-grid li').count(), 1);
  await p.evaluate(() => { window.next = [{ error: 'x' }] }); await p.setInputFiles('#phPick', pic('IMG_9')); await p.waitForFunction(() => /Try that photo again/.test(document.querySelector('#toast').textContent)); assert.equal(await p.locator('.ph-grid li').count(), 1) });

run('a title is needed, nothing is saved twice, and Back closes the sheet', {}, async (t, p) => { await t.start(); await t.photos('IMG_9'); await p.click('[data-ph=save]'); assert.match(await p.textContent('#toast'), /title/); assert.equal(await p.evaluate(() => window.PL.books().length), 0); await p.fill('#phTitle', 'War'); await p.evaluate(() => { const b = document.querySelector('[data-ph=save]'); b.click(); b.click() }); await p.waitForSelector('[data-ph=next]'); assert.equal(await p.evaluate(() => window.PL.books().length), 1); assert.match(await p.textContent('#photoSheet'), /Chapter 1 is ready/); assert.equal(await p.evaluate(() => window.plBack()), true); assert.equal(await p.locator('.sheetp.on').count(), 0) });

run('the camera button asks for one photo from the camera', {}, async (t, p) => { await t.start(); const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-ph=camera]')]); assert.equal(await ch.element().getAttribute('capture'), 'environment'); assert.equal(ch.isMultiple(), false); await ch.setFiles(pic('IMG_9')); await p.waitForSelector('[data-ph=save]:not(:disabled)'); assert.equal(await p.locator('.ph-grid li').count(), 1) });

test('without the Android app the pages are still kept as pictures', async () => { const t = await phone(env), p = t.page; await p.click('#addBtn'); await p.click('[data-ph=open]'); await p.fill('#phTitle', 'War'); await p.setInputFiles('#phPick', pic('IMG_9')); await p.waitForSelector('[data-ph=save]:not(:disabled)'); await p.click('[data-ph=save]'); await p.click('[data-ph=pages]'); await opened(p); assert.equal(await p.evaluate(() => window.PL.R.pdf.numPages), 1); assert.deepEqual(t.errors, []); await t.done() });

for (const size of [{ width: 360, height: 640 }, { width: 412, height: 915 }, { width: 915, height: 412 }]) run(`the sheet fits a ${size.width} by ${size.height} screen and can be reached`, { size }, async (t, p) => { await t.start(); await p.fill('#phTitle', 'War'); await t.photos('IMG_9', 'IMG_10'); await p.locator('[data-ph=save]').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const bad = await p.evaluate(() => { const out = []; for (const b of document.querySelectorAll('#photoSheet button,#photoSheet .fld')) { const r = b.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth + 1 || r.height < 36 || r.width < 36) out.push(b.outerHTML.slice(0, 80) + Math.round(r.width) + 'x' + Math.round(r.height)) } return out }); assert.deepEqual(bad, []); await t.save() });
