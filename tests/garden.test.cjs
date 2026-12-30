const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, phone } = require('./helpers.cjs');
let env; before(async () => { env = await start() }); after(() => env.stop());

/* A phone in India at a set time, on the Today page. */
const run = (name, { at = '2026-12-29T10:00:00+05:30', opts, ...o }, fn) => test(name, async () => {
  const t = await phone(env, { ...o, opts: { timezoneId: 'Asia/Kolkata', locale: 'en-IN', ...opts } }), p = t.page;
  try {
    await p.clock.install({ time: new Date(at) });
    t.restart = async () => { await p.waitForTimeout(100); await p.reload(); await p.evaluate(() => window.PLGarden.loaded) };
    t.pass = async s => { await p.clock.fastForward(s * 1000); await p.waitForTimeout(80) };
    t.act = (a, v) => p.locator(`[data-dy="${a}"]${v == null ? '' : `[data-v="${v}"]`}`).first().click();
    t.gd = (a, v) => p.locator(`[data-gd="${a}"]${v == null ? '' : `[data-v="${v}"]`}`).first().click();
    t.close = async () => { await p.evaluate(() => window.PL.closeSheets()); await p.waitForTimeout(350) };
    t.go = async v => { await p.click(`#nav [data-view=${v}]`) };
    t.coins = () => p.evaluate(() => window.PLGarden.coins());
    t.flowers = async () => (await p.evaluate(() => window.PL.DB.all('garden'))).filter(f => f.on);
    t.water = async () => { for (let i = 0; i < 4; i++) await t.act('drink', 500) };
    t.toast = () => p.textContent('#toast');
    t.task = async (n, once) => { await t.gd('tasks'); if (once) await t.gd('every', 0); await p.fill('#gdTask input', n); await p.click('#gdTask .btn'); await t.close() };
    /* Coins from earlier days, without playing them. */
    t.give = n => p.evaluate(async n => { await window.PL.DB.put('garden', { id: 'gift', type: 'daisy', day: '2026-12-01', month: '2026-12', task: 'water', title: 'Water goal', coins: n, on: true, cell: 0, t: 0 }) }, n).then(t.restart);
    await t.restart(); await t.go('day');
    await fn(t, p); assert.deepEqual(t.errors, []); assert.deepEqual([...t.hosts], [new URL(env.url).host]); assert.equal(t.calls.length, 0);
  } finally { await t.done() }
});

/* ---------- earning ---------- */
run('water, a workout and skincare each plant their flower and pay once', {}, async (t, p) => {
  await t.act('drink', 500); assert.equal(await t.coins(), 0); assert.equal((await t.flowers()).length, 0);
  for (let i = 0; i < 3; i++) await t.act('drink', 500); await p.waitForTimeout(50); assert.match(await t.toast(), /Water goal reached\. Cornflower planted, 10 coins earned/); assert.equal(await t.coins(), 10);
  await t.act('drink', 500); assert.equal(await t.coins(), 10);
  await t.act('gym'); await t.act('addex', 'Squat'); await t.act('saveset'); await t.act('saveset'); await t.close(); assert.equal(await t.coins(), 30);
  for (const s of ['Cleanser', 'Moisturiser', 'Sunscreen']) await p.click(`[data-dy=skin][data-p=am][data-v=${s}]`); for (const s of ['Cleanser', 'Moisturiser']) await p.click(`[data-dy=skin][data-p=pm][data-v=${s}]`); assert.equal(await t.coins(), 55);
  assert.deepEqual((await t.flowers()).map(f => f.type).sort(), ['cornflower', 'daisy', 'golden', 'marigold', 'moonflower']); assert.equal(await p.locator('.gd-pots .on').count(), 4); assert.match(await p.textContent('.gd-pots .won'), /Golden flower won/);
  await t.restart(); assert.equal(await t.coins(), 55); assert.equal((await t.flowers()).length, 5);
  await t.act('undo'); await t.act('undo'); assert.equal(await t.coins(), 30); assert.ok(!(await t.flowers()).some(f => f.type === 'golden')); await t.act('drink', 500); assert.equal(await t.coins(), 55);
});
run('undoing a task takes its flower back, and doing it again brings the same one without paying twice', {}, async (t, p) => {
  await t.water(); const [a] = await t.flowers(); await t.act('undo'); assert.equal(await t.coins(), 0); assert.equal((await t.flowers()).length, 0);
  for (let i = 0; i < 3; i++) { await t.act('drink', 500); await t.act('undo') } await t.act('drink', 500); assert.equal(await t.coins(), 10); assert.deepEqual((await t.flowers()).map(f => [f.id, f.cell]), [[a.id, a.cell]]);
  await t.act('gym'); await t.act('addex', 'Squat'); await t.act('saveset'); assert.equal(await t.coins(), 30); await t.act('delset'); assert.equal(await t.coins(), 10);
});
run('each day pays again, and yesterday can still be finished', { at: '2026-12-29T23:00:00+05:30' }, async (t, p) => {
  await t.act('drink', 500); await t.pass(7200); await t.water(); assert.equal(await t.coins(), 10); await t.act('day', '2026-12-29'); assert.match(await p.textContent('.gd-card h2'), /this day/); assert.equal(await p.locator('.gd-pots .on').count(), 0);
  for (let i = 0; i < 3; i++) await t.act('drink', 500); assert.equal(await t.coins(), 20); assert.deepEqual((await t.flowers()).map(f => f.day).sort(), ['2026-12-29', '2026-12-30']);
});
run('what was logged before the garden existed is rewarded once', {}, async (t, p) => {
  await p.evaluate(async () => { const day = (id, ml) => ({ id, water: [{ t: 0, ml }], goal: 2000, skin: { am: [], pm: [], amDone: true }, body: {}, time: [], read: 0 }); await window.PL.DB.put('days', day('2026-12-27', 2000)); await window.PL.DB.put('days', day('2026-12-28', 500)) });
  await t.restart(); assert.equal(await t.coins(), 20); await t.restart(); assert.equal(await t.coins(), 20); assert.equal((await t.flowers()).length, 3);
});
run('a goal raised later leaves earlier days alone', {}, async (t, p) => {
  await t.water(); await t.pass(86400); await t.act('water'); await p.fill('#dyGoal', '4000'); await t.act('savewater'); assert.equal(await t.coins(), 10); await t.restart(); assert.equal(await t.coins(), 10);
});

/* ---------- own tasks and challenges ---------- */
run('own tasks plant a flower, daily ones return tomorrow, and one-time ones wait until done', {}, async (t, p) => {
  await t.task('Walk for 20 minutes'); await t.task('Call the bank', true); const tick = n => p.locator('[data-gd=tick]').filter({ hasText: n }).click(), names = () => p.locator('[data-gd=tick] span').allTextContents();
  await tick('Walk'); await p.waitForTimeout(50); assert.match(await t.toast(), /Zinnia planted, 5 coins/); assert.equal(await t.coins(), 5); await tick('Walk'); assert.equal(await t.coins(), 0); await tick('Walk');
  await t.pass(86400); assert.deepEqual(await names(), ['Walk for 20 minutes', 'Call the bank']); assert.equal(await p.locator('[data-gd=tick][aria-checked=true]').count(), 0);
  await tick('Call'); await t.pass(86400); assert.deepEqual(await names(), ['Walk for 20 minutes']); assert.equal(await t.coins(), 10); await t.restart(); assert.deepEqual(await names(), ['Walk for 20 minutes']);
  await t.gd('tasks'); await t.gd('deltask'); await p.click('#dlgY'); await p.waitForFunction(() => !document.querySelector('[data-gd=tick]')); assert.equal((await t.flowers()).length, 2);
});
run('empty, repeated and too many tasks are refused, and only the first 5 a day earn coins', {}, async (t, p) => {
  await t.gd('tasks'); const add = async n => { await p.fill('#gdTask input', n); await p.click('#gdTask .btn') }; await add('   '); assert.equal(await p.locator('[data-gd=deltask]').count(), 0);
  for (let i = 1; i <= 12; i++) await add('Task ' + i); await add('task 3'); assert.match(await t.toast(), /already have/); await add('One more'); assert.match(await t.toast(), /12 tasks/); await t.close();
  for (let i = 0; i < 7; i++) await p.locator('[data-gd=tick]').nth(i).click(); assert.equal(await t.coins(), 25); assert.equal((await t.flowers()).length, 7);
});
run('a challenge task plants a poppy once, and a broken message is ignored', {}, async (t, p) => {
  const send = d => p.evaluate(async d => { dispatchEvent(new CustomEvent('pl-task', { detail: d })); await new Promise(r => setTimeout(r, 30)) }, d), x = { id: 'ch1-2', day: '2026-12-29', title: '<img src=x onerror=boom()>Read', done: true };
  await send(x); await send(x); assert.equal(await t.coins(), 5); assert.equal((await t.flowers())[0].type, 'poppy'); await t.go('garden'); await p.click('.gd-cell:not(.none)'); assert.match(await p.textContent('#gardenSheet'), /<img src/); assert.equal(await p.locator('#gardenSheet img:not(.fl,.coin,.ic)').count(), 0);
  await send({ ...x, done: false }); assert.equal(await t.coins(), 0); for (const bad of [null, {}, { id: 'x', day: 'soon', done: true }]) await send(bad); assert.equal((await t.flowers()).length, 0);
});

/* ---------- shop and garden ---------- */
run('a flower is paid for only when it is planted, on an empty place', {}, async (t, p) => {
  await t.give(100); await t.go('garden'); await t.gd('shop'); await t.gd('pick', 'tulip'); assert.equal(await p.isVisible('.gd-bar'), true); assert.equal(await t.coins(), 100);
  await t.gd('cell', 0); assert.match(await t.toast(), /already grows/); assert.equal(await t.coins(), 100); await t.gd('stopplan'); assert.equal((await t.flowers()).length, 1); assert.equal(await p.isVisible('.gd-bar'), false);
  await t.gd('shop'); await t.gd('pick', 'tulip'); await p.waitForTimeout(350); await t.gd('cell', 8); assert.equal(await t.coins(), 70); await t.gd('cell', 9); await t.gd('pick', 'lavender'); assert.equal(await t.coins(), 30); await t.restart();
  assert.deepEqual((await t.flowers()).map(f => [f.type, f.cell]).sort(), [['daisy', 0], ['lavender', 9], ['tulip', 8]]); assert.equal(await t.coins(), 30);
});
run('a flower that costs too much cannot be bought, also after its coins were taken back', {}, async (t, p) => {
  await t.water(); await t.go('garden'); await t.gd('shop'); await p.waitForTimeout(400); await p.locator('[data-gd=pick][data-v=rose]').click({ force: true }); assert.match(await t.toast(), /need 90 coins more/); await t.close();
  await t.give(20); await t.go('garden'); await t.gd('shop'); await t.gd('pick', 'tulip'); await p.waitForTimeout(350); await t.gd('cell', 35); assert.equal(await t.coins(), 0);
  await t.go('day'); await t.act('undo'); assert.equal(await t.coins(), -10); assert.match(await p.textContent('.gd-purse'), /^0/); await t.act('drink', 500); assert.equal(await t.coins(), 0);
});
run('flowers can be moved and can swap places', {}, async (t, p) => {
  await t.give(60); await t.go('garden'); await t.gd('cell', 7); await t.gd('pick', 'tulip'); await p.waitForTimeout(350); await t.gd('cell', 7); await t.gd('move'); await p.waitForTimeout(350); await t.gd('cell', 0);
  const where = async () => Object.fromEntries((await t.flowers()).map(f => [f.type, f.cell])); assert.deepEqual(await where(), { daisy: 7, tulip: 0 }); await p.waitForTimeout(100);
  await t.gd('cell', 7); await t.gd('move'); await p.waitForTimeout(350); await t.gd('cell', 20); assert.deepEqual(await where(), { daisy: 20, tulip: 0 }); assert.equal(await t.coins(), 30);
});
run('every month has its own garden, and a new year starts a new one', { at: '2026-12-31T20:00:00+05:30' }, async (t, p) => {
  await t.water(); await t.pass(6 * 3600); await t.water(); await t.go('garden'); assert.match(await p.textContent('.gd-month h2'), /January 20271 flower/); await p.click('[aria-label="Earlier month"]'); assert.match(await p.textContent('.gd-month h2'), /December 20261 flower/); assert.equal(await p.isDisabled('[aria-label="Earlier month"]'), true); assert.equal(await t.coins(), 20);
});
run('a very full month keeps one flower per place and leaves room', {}, async (t, p) => {
  await p.evaluate(async () => { for (let d = 1; d <= 28; d++) { const day = '2026-12-' + String(d).padStart(2, '0'); for (let i = 0; i < 7; i++) dispatchEvent(new CustomEvent('pl-task', { detail: { id: 'c' + i, day, done: true, title: 'x' } })) } await new Promise(r => setTimeout(r, 300)) });
  const L = await t.flowers(); assert.equal(L.length, 196); assert.equal(new Set(L.map(f => f.cell)).size, 196); await t.go('garden'); assert.ok(await p.locator('.gd-cell.none').count() >= 6); assert.equal(await t.coins(), 28 * 25);
});

/* ---------- names, data and layout ---------- */
test('books and logs from the version before the garden survive the update', async () => { const t = await phone(env); try { const p = await t.ctx.newPage(); await t.page.close();
  await p.goto(env.url + '/blank'); await p.evaluate(() => new Promise((res, rej) => { indexedDB.deleteDatabase('paperlight').onsuccess = () => { const r = indexedDB.open('paperlight', 4); r.onupgradeneeded = () => { for (const n of ['books', 'files', 'stories', 'answers', 'days', 'sets', 'photos']) r.result.createObjectStore(n, { keyPath: 'id' }) }; r.onsuccess = () => { const x = r.result.transaction(['books', 'sets'], 'readwrite'); x.objectStore('books').put({ id: 'b1', title: 'Old book', pages: 3, page: 2, added: 1 }); x.objectStore('sets').put({ id: 's1', ex: 'Squat', day: '2026-12-20', kg: 80, reps: 5, t: 1 }); x.oncomplete = () => { r.result.close(); res() } }; r.onerror = rej } }));
  await p.goto(env.url + '/'); await p.evaluate(() => window.PLGarden.loaded); assert.deepEqual(await p.evaluate(async () => [(await window.PL.DB.all('books')).length, (await window.PL.DB.all('sets')).length, window.PL.DB.ok, window.PLGarden.coins()]), [1, 1, true, 20]) } finally { await t.done() } });
run('names typed by the user are shown as plain text', {}, async (t, p) => { await t.task('"><img src=x onerror=boom()>'); await t.gd('tick'); await p.waitForTimeout(50); assert.equal(await p.locator('#gardenSlot img:not(.fl,.coin,.ic)').count(), 0); assert.match(await p.textContent('.gd-tasks'), /<img src/) });
for (const size of [{ width: 320, height: 568 }, { width: 412, height: 915 }, { width: 915, height: 412 }]) run(`the garden fits and can be tapped at ${size.width} x ${size.height}`, { size }, async (t, p) => {
  const check = async (root, name) => { const r = await p.evaluate(s => { const e = document.querySelector(s); return { wide: Math.max(document.documentElement.scrollWidth - innerWidth, ...[...e.querySelectorAll('button,input,h2,h3,p,small,b,span')].filter(x => x.offsetParent && !x.closest('[aria-hidden],.vh')).map(x => x.getBoundingClientRect()).map(b => Math.max(-b.left, b.right - innerWidth))), small: [...e.querySelectorAll('button,input')].filter(b => b.offsetParent).map(b => [b.textContent.slice(0, 20) || b.className, b.offsetWidth, b.offsetHeight]).filter(([, w, h]) => h < 40 || w < 36) } }, root); assert.ok(r.wide <= 0, `${name} is ${r.wide} too wide`); assert.deepEqual(r.small, [], name) };
  await t.give(1000); await t.go('day'); await t.task('A long name for a task that has to wrap on phones'); await check('#gardenSlot', 'Today'); await t.gd('tasks'); await p.waitForTimeout(350); await check('#gardenSheet .sbody', 'tasks'); await t.close();
  await t.go('garden'); await check('#gardenBody', 'garden'); await t.gd('shop'); await p.waitForTimeout(350); await check('#gardenSheet .sbody', 'shop'); await t.gd('pick', 'lotus'); await p.waitForTimeout(350); const b = await p.locator('.gd-bar').boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= size.width && b.y + b.height <= size.height - 60);
  await t.gd('cell', 3); await t.gd('cell', 3); await p.waitForTimeout(350); await check('#gardenSheet .sbody', 'flower');
});
for (const colorScheme of ['light', 'dark']) run(`text in the garden can be read in the ${colorScheme} look`, { opts: { colorScheme } }, async (t, p) => {
  const low = root => p.evaluate(root => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = v => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data] }, lum = v => { const [r, g, b] = v.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }, out = [];
    for (const e of document.querySelectorAll(root + ' *')) { if (!e.offsetParent || e.closest('[disabled],.vh,.gd-glim') || ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue; let b = e, bg; while (b && (bg = rgb(getComputedStyle(b).backgroundColor))[3] < 255) b = b.parentElement; if (e.closest('.gd-month h2')) { const d = document.createElement('i'); d.style.color = 'var(--sky1)'; e.append(d); bg = rgb(getComputedStyle(d).color); d.remove() } const [x, y] = [lum(rgb(getComputedStyle(e).color)), lum(bg)].sort((m, n) => n - m), r = (x + .05) / (y + .05); if (r < 4.5) out.push([e.textContent.slice(0, 20), r.toFixed(2)]) } return out }, root);
  await t.give(50); await t.go('day'); await t.task('Walk'); assert.deepEqual(await low('#gardenSlot'), []); await t.go('garden'); assert.deepEqual(await low('#gardenBody'), []); await t.gd('shop'); await p.waitForTimeout(350); assert.deepEqual(await low('#gardenSheet'), []); await t.gd('pick', 'tulip'); assert.deepEqual(await low('.gd-bar'), []);
});
run('arrow keys walk the garden, Enter plants, and Back or Escape cancels', {}, async (t, p) => {
  await t.give(100); await t.go('garden'); await t.gd('shop'); await t.gd('pick', 'tulip'); await p.focus('.gd-cell[tabindex="0"]'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); assert.deepEqual((await t.flowers()).map(f => f.cell).sort(), [0, 7]);
  await t.gd('shop'); await t.gd('pick', 'tulip'); assert.equal(await p.evaluate(() => window.plBack()), true); assert.equal(await p.isVisible('.gd-bar'), false); assert.equal(await p.isVisible('#v-garden'), true); await t.gd('shop'); await p.keyboard.press('Escape'); assert.equal(await p.locator('#gardenSheet.on').count(), 0);
  await t.gd('shop'); await t.gd('pick', 'tulip'); await t.go('home'); assert.equal(await p.isVisible('.gd-bar'), false); await t.go('garden'); assert.equal(await p.isVisible('.gd-bar'), false);
});

/* ---------- growing and islands ---------- */
run('plants grow with each glass, and the list on top adds one', {}, async (t, p) => {
  const plant = () => p.locator('.gd-stage img').first().getAttribute('src'); assert.match(await plant(), /seed/); await t.gd('sip'); assert.match(await plant(), /sprout/); assert.match(await p.textContent('#gardenSlot .gd-pots li'), /250 ml of 2 L/);
  for (let i = 0; i < 3; i++) await t.gd('sip'); assert.match(await plant(), /bud/); for (let i = 0; i < 4; i++) await t.gd('sip'); assert.match(await plant(), /cornflower/); assert.equal(await t.coins(), 10); assert.equal(await p.locator('[data-gd=sip]').count(), 0);
});
run('the second island opens at 28 flowers, and what the page promises is true', {}, async (t, p) => {
  const plant = (a, b) => p.evaluate(async ([a, b]) => { for (let i = a; i < b; i++) dispatchEvent(new CustomEvent('pl-task', { detail: { id: 'n' + i, day: '2026-12-29', done: true, title: 'x' } })); await new Promise(r => setTimeout(r, 100)) }, [a, b]), lands = () => p.locator('.gd-land').count();
  await t.go('garden'); assert.match(await p.textContent('.gd-next'), /Island 228 more flowers/); await plant(0, 27); assert.equal(await lands(), 1); assert.match(await p.textContent('.gd-next'), /One more flower/); await plant(27, 28); assert.equal(await lands(), 2); assert.match(await p.textContent('.gd-next'), /Island 329 more/);
});
run('a tap on any tile plants on that tile', { size: { width: 412, height: 915 } }, async (t, p) => {
  await t.give(2000); await t.go('garden'); for (const cell of [35, 20, 5, 30, 14, 1]) { await t.gd('shop'); await t.gd('pick', 'tulip'); await p.waitForTimeout(350); const c = p.locator(`.gd-cell[data-v="${cell}"]`); await c.scrollIntoViewIfNeeded(); const b = await c.boundingBox(); await p.mouse.click(b.x + b.width / 2 + 7, b.y + b.height / 2 - 3); assert.ok((await t.flowers()).some(f => f.cell === cell && f.type === 'tulip'), 'place ' + cell) }
});
for (const [hour, sky] of [['06', 'dusk'], ['12', 'day'], ['18', 'dusk'], ['22', 'night']]) run(`the sky at ${hour}:00 is ${sky}`, { at: `2026-12-29T${hour}:00:00+05:30` }, async (t, p) => { await t.go('garden'); assert.equal(await p.getAttribute('.gd-scene', 'data-sky'), sky) });
test('every picture the page names is in the app', async () => { const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '../web/art'), have = new Set(fs.readdirSync(dir)); const t = await phone(env); try { const names = await t.page.evaluate(() => window.Flowers.names); for (const n of [...names, 'seed', 'sprout', 'bud', 'zinniacut', 'i-coin', 'i-glass', 'i-dumbbell', 'i-sun', 'i-moon', 'i-check', 'i-lock', 'glim-body', 'glim-arm', 'glim-legs', 'glim-bar', 'glim-pouch', ...[0, 1, 2].flatMap(i => [`island${i}d`, `island${i}n`])]) assert.ok(have.has(n + '.webp'), n) } finally { await t.done() } });

/* ---------- reading grows flowers too ---------- */
const readFor = (p, min) => p.evaluate(async min => { const day = PLDaily.today(), d = (await PL.DB.get('days', day)) || { id: day }; d.read = min * 60; await PL.DB.put('days', d) }, min);
run('reaching the daily reading goal grows one paper flower and pays once', {}, async (t, p) => {
  await readFor(p, 14); await t.restart(); assert.equal(await t.coins(), 0); assert.match(await p.textContent('#readGoal'), /14 min today/);
  await readFor(p, 16); await t.restart(); await t.go('day'); assert.equal(await t.coins(), 10); assert.deepEqual((await t.flowers()).map(f => f.type), ['paperflower']); assert.match(await p.textContent('#gardenSlot'), /Paper flower planted/);
  await t.restart(); assert.equal(await t.coins(), 10); assert.match(await p.textContent('#topPurse'), /^10/);
});
run('the reading goal can be changed, and reading is not needed for the golden flower', {}, async (t, p) => {
  await readFor(p, 6); await t.restart(); await t.go('day'); assert.match(await p.textContent('#gardenSlot'), /Finish all four/); await p.click('#gardenSlot [data-gd=read]'); await p.waitForTimeout(350); await t.gd('readgoal', '5'); assert.equal(await t.coins(), 10);
});
run('a finished book pays once', {}, async (t, p) => {
  const end = () => p.evaluate(async () => { dispatchEvent(new CustomEvent('pl-book', { detail: { id: 'bk', title: 'Meditations' } })); await new Promise(r => setTimeout(r, 120)) });
  await end(); assert.equal(await t.coins(), 30); await end(); assert.equal(await t.coins(), 30); assert.equal((await t.flowers()).length, 1);
});
