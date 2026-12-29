const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, phone } = require('./helpers.cjs');
let env; before(async () => { env = await start() }); after(() => env.stop());

/* Stands in for the Android app: remembers the reminders the page asked for. */
const app = () => { window.app = { sent: [], state: 'on', asked: 0 }; window.PLNative = { setReminders: j => window.app.sent.push(JSON.parse(j)), reminderState: () => window.app.state, askReminders: () => window.app.asked++, exactState: () => 'ask', askExact() {} } };
const run = (name, { at = '2026-12-29T08:00:00+05:30', opts, ...o }, fn) => test(name, async () => {
  const t = await phone(env, { ...o, opts: { timezoneId: 'Asia/Kolkata', locale: 'en-IN', ...opts } }), p = t.page;
  try {
    await p.clock.install({ time: new Date(at) });
    t.restart = async () => { await p.waitForTimeout(100); await p.reload(); await p.evaluate(() => Promise.all([window.PLDaily.loaded, window.PLNotes.loaded])) };
    t.nt = (a, n = 0) => p.locator(`[data-nt="${a}"]:visible`).nth(n).click();
    t.close = async () => { await p.evaluate(() => window.PL.closeSheets()); await p.waitForTimeout(400) };
    t.note = async () => { await t.menu(); await p.click('#noteBtn'); await p.waitForTimeout(350) };
    t.type = async s => { await p.fill('#ntText', s); await p.click('#ntForm .cv-go'); await p.waitForTimeout(350) };
    t.today = async () => { await p.click('#nav [data-view=day]') };
    t.put = L => p.evaluate(async L => { for (const [i, text] of L.entries()) await window.PL.DB.put('notes', { id: 'n' + i, text, bookId: '', book: '', page: 0, made: 1000 + i }) }, L);
    t.all = () => p.evaluate(() => window.PL.DB.all('notes'));
    t.sent = () => p.evaluate(() => window.app.sent.at(-1).items.filter(i => i.tag === 'note'));
    t.on = (v = {}) => p.evaluate(v => { const d = JSON.parse(localStorage.getItem('pl.daily') || '{}'); d.rems = { gym: { on: false, time: '18:00' }, am: { on: false, time: '08:00' }, pm: { on: false, time: '21:30' }, notes: { on: true, from: '09:00', to: '21:00', per: 1, ...v } }; localStorage.setItem('pl.daily', JSON.stringify(d)) }, v);
    await t.restart();
    await fn(t, p); assert.deepEqual(t.errors, []); assert.deepEqual([...t.hosts], [new URL(env.url).host]); assert.equal(t.calls.length, 0);
  } finally { await t.done() }
});
const card = p => p.locator('#notesSlot section');

/* ---------- writing ---------- */
run('a note written while reading keeps its book and page, and is still there after a restart', {}, async (t, p) => {
  await t.open('with-contents.pdf', 4); await t.note(); assert.equal(await p.isDisabled('#ntForm .cv-go'), true); assert.match(await p.textContent('#ntForm .cv-s'), /page 4$/);
  await t.type('  Say less   than needed.  '); await t.nt('close'); const [n] = await t.all(); assert.equal(n.text, 'Say less than needed.'); assert.equal(n.page, 4); assert.equal(n.bookId, await p.evaluate(() => window.PL.R.book.id));
  await t.note(); assert.match(await p.textContent('#noteSheet .nt-l'), /Say less than needed\.Page 4/); await p.keyboard.press('Escape'); await t.restart(); await t.today(); assert.equal(await p.textContent('.nt-q'), 'Say less than needed.');
});
run('a sentence from the page can be tapped instead of typed', {}, async (t, p) => {
  await t.open('with-contents.pdf', 4); await t.note(); await t.nt('pick'); await p.waitForSelector('[data-nt=add]'); const s = await p.textContent('[data-nt=add]'), page = await p.evaluate(async () => (await window.PL.pageText(4)).plain);
  assert.ok(page.includes(s)); await t.nt('add'); assert.equal(await p.inputValue('#ntText'), s); await p.click('#ntForm .cv-go'); await p.waitForTimeout(200); assert.equal((await t.all())[0].text, s);
});
run('a scanned page says that it has no sentences, and a note can still be typed', {}, async (t, p) => {
  await t.open('scanned.pdf'); await t.note(); await t.nt('pick'); await p.waitForSelector('.nt-s'); assert.match(await p.textContent('.nt-s'), /No sentence/); await t.type('From a scan'); assert.equal((await t.all()).length, 1);
});
run('a half-written note survives closing the sheet and turning the page', {}, async (t, p) => {
  await t.open('with-contents.pdf', 2); await t.note(); await p.fill('#ntText', 'Half a thou'); await t.close(); await p.evaluate(() => window.PL.go(3)); await t.note();
  assert.equal(await p.inputValue('#ntText'), 'Half a thou'); assert.match(await p.textContent('#ntForm .cv-s'), /page 2$/);
});
run('typing in a note does not turn pages, and length is limited', {}, async (t, p) => {
  await t.open('with-contents.pdf', 2); await t.note(); await p.click('#ntText'); await p.keyboard.type('a b c'); await p.keyboard.press('ArrowRight'); assert.equal(await p.evaluate(() => window.PL.R.page), 2);
  await p.fill('#ntText', ''); await p.click('#ntText'); await p.keyboard.insertText('x'.repeat(400)); assert.match(await p.textContent('#ntLeft'), /300 of 300/);
});
run('script in a note is shown as text', {}, async (t, p) => {
  await t.today(); await t.nt('write'); await t.type('<img src=x onerror="window.bad=1"><b id=bad>hi</b>'); await t.close(); assert.equal(await p.locator('#bad').count(), 0); assert.equal(await p.evaluate(() => window.bad), undefined); assert.match(await p.textContent('.nt-q'), /<b id=bad>/);
});

/* ---------- reading them again ---------- */
run('Today shows one note a day, another on a tap, and all of them in a list', {}, async (t, p) => {
  await t.today(); assert.match(await card(p).textContent(), /worth remembering/); await t.put(['one', 'two', 'three']); await t.restart(); const a = await p.textContent('.nt-q'), seen = new Set([a]);
  for (let i = 0; i < 2; i++) { await t.nt('next'); seen.add(await p.textContent('.nt-q')) } assert.equal(seen.size, 3); await t.nt('next'); assert.equal(await p.textContent('.nt-q'), a);
  await p.clock.fastForward(86400e3); await p.waitForTimeout(100); assert.notEqual(await p.textContent('.nt-q'), a); await t.nt('all'); assert.deepEqual(await p.locator('#noteSheet .nt-t').allTextContents(), ['three', 'two', 'one']);
});
run('a note can be changed and deleted, and Back returns to the list', {}, async (t, p) => {
  await t.put(['one', 'two']); await t.restart(); await t.today(); await t.nt('all'); await t.nt('edit'); assert.equal(await p.inputValue('#ntText'), 'two'); await p.fill('#ntText', 'thrown away'); await p.evaluate(() => window.plBack()); assert.equal(await p.locator('#noteSheet .nt-t').count(), 2);
  await t.nt('edit'); assert.equal(await p.inputValue('#ntText'), 'two'); await t.type('two, better'); assert.equal((await t.all()).find(n => n.id === 'n1').text, 'two, better');
  await t.nt('edit'); await t.nt('del'); await p.click('#dlgN'); assert.equal((await t.all()).length, 2); await t.nt('del'); await p.click('#dlgY'); await p.waitForTimeout(100); assert.deepEqual((await t.all()).map(n => n.text), ['one']);
  await t.nt('edit'); await t.nt('del'); await p.click('#dlgY'); await p.waitForTimeout(400); assert.match(await card(p).textContent(), /worth remembering/);
});
run('a note opens its page, and outlives its book', {}, async (t, p) => {
  await t.open('with-contents.pdf', 4); await t.note(); await t.type('Keep this'); await p.evaluate(() => window.PL.go(1)); await t.close(); await p.evaluate(() => window.PL.closeReader()); await p.waitForTimeout(200);
  await t.today(); await t.nt('open'); await p.waitForFunction(() => window.PL.R.pdf && window.PL.R.page === 4); await p.evaluate(() => window.PL.closeReader()); await p.waitForTimeout(200);
  await p.click('#nav [data-view=lib]'); await p.locator('#libBody [data-menu]').click(); await p.click('[data-del]'); await p.click('#dlgY'); await p.waitForTimeout(200); await t.restart(); await t.today();
  assert.equal(await p.textContent('.nt-q'), 'Keep this'); assert.match(await card(p).textContent(), /page 4/); assert.equal(await card(p).locator('[data-nt=open]').count(), 0);
});

/* ---------- reminders ---------- */
run('after the first note the reader is asked once, and nothing is sent without a yes', { init: app }, async (t, p) => {
  await t.today(); await t.nt('write'); await t.type('one'); assert.match(await p.textContent('#noteSheet'), /at a time you don't expect/); assert.deepEqual(await t.sent(), []); await t.nt('close'); await p.waitForTimeout(300);
  await t.nt('all'); await t.nt('write'); await t.type('two'); assert.equal(await p.locator('[data-nt=remon]').count(), 0); assert.deepEqual(await t.sent(), []);
});
run('switching on asks for permission and plans random times for 60 days', { init: app }, async (t, p) => {
  await p.evaluate(() => { window.app.state = 'ask' }); await t.today(); await t.nt('write'); await t.type('one'); await t.nt('remon'); assert.equal(await p.evaluate(() => window.app.asked), 1); assert.match(await p.textContent('#daySheet [role=alert]'), /not allowed/);
  await p.evaluate(() => { window.app.state = 'on'; window.plRemindersChanged() }); assert.equal(await p.locator('#daySheet [role=alert]').count(), 0); assert.doesNotMatch(await p.textContent('#daySheet'), /minutes late/);
  const L = await t.sent(); assert.equal(L.length, 61); assert.equal(new Set(L.map(i => i.date)).size, 61); assert.equal(L[0].date, '2026-12-29'); assert.ok(L.every(i => i.time >= '09:00' && i.time < '21:00')); assert.ok(new Set(L.map(i => i.time)).size > 30); assert.equal(new Set(L.map(i => i.id)).size, 61); assert.equal(L[0].text, 'one');
  await p.locator('#daySheet [data-dy=rem]').click(); assert.deepEqual(await t.sent(), []);
});
run('every note has its turn before one comes back, and never twice in a row', { init: app }, async (t, p) => {
  await t.put(['a', 'b', 'c', 'd', 'e']); await t.on(); await t.restart(); const L = (await t.sent()).map(i => i.text); for (let i = 0; i + 5 <= L.length; i += 5) assert.equal(new Set(L.slice(i, i + 5)).size, 5); for (let i = 1; i < L.length; i++) assert.notEqual(L[i], L[i - 1]);
});
run('the plan stays the same over a restart, and after days away it goes on with the notes not shown yet', { init: app }, async (t, p) => {
  await t.put(['a', 'b', 'c', 'd']); await t.on(); await t.restart(); const a = await t.sent(); await t.restart(); assert.deepEqual(await t.sent(), a);
  await p.clock.setFixedTime(new Date('2026-12-30T22:00:00+05:30')); await t.put(['a', 'b', 'c', 'd', 'new']); await t.restart(); const b = await t.sent(); assert.equal(b[0].date, '2026-12-31'); assert.equal(b.at(-1).date, '2027-02-28');
  const shown = a.slice(0, 2).map(i => i.text), next = b.slice(0, 3).map(i => i.text); assert.deepEqual([...shown, ...next].sort(), ['a', 'b', 'c', 'd', 'new']);
});
run('the plan is made longer in time, and works again after a very long absence', { init: app }, async (t, p) => {
  await t.put(['a', 'b']); await t.on(); await t.restart(); await p.clock.setFixedTime(new Date('2027-02-05T08:00:00+05:30')); await t.restart(); assert.equal((await t.sent()).at(-1).date, '2027-04-06');
  await p.clock.setFixedTime(new Date('2027-09-01T08:00:00+05:30')); await t.restart(); const L = await t.sent(); assert.equal(L.length, 61); assert.equal(L[0].date, '2027-09-01');
});
run('a new note does not move what comes today, and an edited note is sent with its new words', { init: app }, async (t, p) => {
  await t.put(['a', 'b']); await t.on(); await t.restart(); const first = (await t.sent())[0]; await t.today(); await t.nt('all'); await t.nt('write'); await t.type('c'); const L = await t.sent(); assert.deepEqual(L[0], first); assert.ok(L.some(i => i.text === 'c'));
  await t.nt('edit'); await t.type('c, better'); const M = await t.sent(); assert.ok(M.some(i => i.text === 'c, better')); assert.ok(!M.some(i => i.text === 'c')); assert.deepEqual(M.map(i => i.id), L.map(i => i.id));
});
run('a deleted note is never sent again', { init: app }, async (t, p) => {
  await t.put(['a', 'b']); await t.on(); await t.restart(); await t.today(); await t.nt('all'); await t.nt('edit'); await t.nt('del'); await p.click('#dlgY'); await p.waitForTimeout(100); const L = await t.sent(); assert.equal(L.length, 61); assert.ok(L.every(i => i.text === 'a'));
});
run('up to three a day, spread over the hours the reader chose', { init: app }, async (t, p) => {
  await t.put(['a', 'b', 'c', 'd']); await t.on(); await t.restart(); await t.today(); await t.nt('all'); await t.nt('rem'); await p.selectOption('[data-nr=per]', '3'); await p.selectOption('[data-nr=from]', '12:00'); await p.selectOption('[data-nr=to]', '15:00');
  const day = (await t.sent()).filter(i => i.date === '2026-12-30').map(i => i.time); assert.equal(day.length, 3); day.forEach((x, i) => assert.ok(x >= `${12 + i}:00` && x < `${13 + i}:00`, x)); assert.equal(await p.locator('[data-nr=to] option[value="12:00"]').count(), 0);
});
run('switched on in the evening, the first one comes tomorrow', { init: app, at: '2026-12-29T21:30:00+05:30' }, async (t, p) => { await t.put(['a']); await t.on(); await t.restart(); assert.equal((await t.sent())[0].date, '2026-12-30') });
run('a tapped notification opens Today with that note, also from inside a book', { init: app }, async (t, p) => {
  await t.put(['a', 'b', 'c']); await t.on(); await t.restart(); const L = await t.sent(); await t.open('with-contents.pdf');
  for (const i of L.slice(0, 3)) { await p.evaluate(id => window.plOpenToday(id), i.id); assert.equal(await p.textContent('.nt-q'), i.text); assert.equal(await p.isVisible('#reader'), false) }
  for (const id of ['note/gone/x', 'water-1000', undefined]) { await p.evaluate(id => window.plOpenToday(id), id); assert.equal(await p.isVisible('#v-day'), true) } await p.waitForTimeout(400); assert.ok(await card(p).evaluate(e => { const r = e.getBoundingClientRect(); return r.height > 0 }));
});
run('other reminders go on without notes', { init: app }, async (t, p) => { await t.today(); await p.locator('[data-dy=water]').click(); await p.locator('#daySheet [data-dy=rem]').click(); const L = await p.evaluate(() => window.app.sent.at(-1).items); assert.equal(L.length, 13); assert.ok(L.every(i => i.tag === 'water')) });

/* ---------- update and layout ---------- */
test('books and logs from version 1.3 survive the update', async () => { const t = await phone(env); try {
  const p = await t.ctx.newPage(); await t.page.close(); await p.goto(env.url + '/blank');
  await p.evaluate(() => new Promise((res, rej) => { indexedDB.deleteDatabase('paperlight').onsuccess = () => { const r = indexedDB.open('paperlight', 5); r.onupgradeneeded = () => { for (const n of ['books', 'files', 'stories', 'answers', 'days', 'sets', 'photos', 'garden']) r.result.createObjectStore(n, { keyPath: 'id' }) }; r.onsuccess = () => { const x = r.result.transaction(['books', 'days'], 'readwrite'); x.objectStore('books').put({ id: 'b1', title: 'Old book', pages: 9, added: 1 }); x.objectStore('days').put({ id: '2026-12-28', water: [{ ml: 500 }] }); x.oncomplete = () => { r.result.close(); res() } }; r.onerror = rej } }));
  await p.goto(env.url + '/'); await p.evaluate(() => window.PLNotes.loaded); assert.match(await p.textContent('#homeBody'), /Old book/); assert.equal(await p.evaluate(async () => (await window.PL.DB.get('days', '2026-12-28')).water[0].ml), 500);
  await p.evaluate(() => window.PL.DB.put('notes', { id: 'n1', text: 'x', made: 1 })); assert.equal(await p.evaluate(async () => window.PL.DB.ok && (await window.PL.DB.all('notes')).length), 1);
} finally { await t.done() } });
for (const [w, h] of [[320, 568], [360, 740], [412, 915]]) run(`nothing is cut off at ${w} wide`, { size: { width: w, height: h }, init: app }, async (t, p) => {
  const wide = 'Never outshine the master, because those above you should always feel comfortably superior in everything. ' + 'W'.repeat(60); await t.put([wide, 'two']); await t.on({ per: 3 }); await t.restart();
  const fits = async s => assert.deepEqual(await p.evaluate(s => [...document.querySelectorAll(`${s},${s} *`)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) }).map(e => e.outerHTML.slice(0, 80)), s), []);
  const small = async s => assert.deepEqual(await p.evaluate(s => [...document.querySelectorAll(`${s} button,${s} select`)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 40 && !e.closest('.tg') && !e.matches('.tg') }).map(e => e.outerHTML.slice(0, 80)), s), []);
  await t.today(); await fits('#notesSlot'); await small('#notesSlot'); await t.nt('all'); await p.waitForTimeout(350); await fits('#noteSheet'); await small('#noteSheet'); await t.nt('rem'); await p.waitForTimeout(350); await fits('#daySheet'); await t.close(); await p.click('#nav [data-view=home]');
  await t.open('with-contents.pdf', 4); await t.menu(); await fits('#botc'); await p.click('#noteBtn'); await t.nt('pick'); await p.waitForSelector('[data-nt=add]'); await p.waitForTimeout(350); await fits('#noteSheet'); await small('#noteSheet');
});
