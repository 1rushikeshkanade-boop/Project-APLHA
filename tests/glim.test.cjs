const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, phone } = require('./helpers.cjs');
let env; before(async () => { env = await start() }); after(() => env.stop());

/* Counts the sounds that would be played. */
const ears = () => { window.beeps = 0; const n = () => ({ gain: { setValueAtTime() { }, linearRampToValueAtTime() { }, exponentialRampToValueAtTime() { } }, frequency: {}, connect(x) { return x }, start() { window.beeps++ }, stop() { } }); window.AudioContext = class { constructor() { this.currentTime = 0; this.state = 'running'; this.destination = n() } createOscillator() { return n() } createGain() { return n() } } };
const run = (name, { at = '2026-12-29T10:00:00+05:30', opts, ...o }, fn) => test(name, async () => {
  const t = await phone(env, { glim: true, init: ears, ...o, opts: { timezoneId: 'Asia/Kolkata', locale: 'en-IN', ...opts } }), p = t.page;
  try {
    await p.clock.install({ time: new Date(at) });
    t.restart = async () => { await p.waitForTimeout(100); await p.reload(); await p.evaluate(() => window.PLGarden.loaded) };
    /* Taps through the page itself, so nothing scrolls. */
    t.tap = s => p.evaluate(s => document.querySelector(s).click(), s);
    t.drink = (n = 1) => p.evaluate(n => { for (let i = 0; i < n; i++) document.querySelector('[data-dy=drink][data-v="500"]').click() }, n);
    t.skin = async a => { for (const s of a === 'am' ? ['Cleanser', 'Moisturiser', 'Sunscreen'] : ['Cleanser', 'Moisturiser']) await t.tap(`[data-dy=skin][data-p=${a}][data-v=${s}]`) };
    t.gym = async () => { await t.tap('[data-dy=gym]'); await t.tap('[data-dy=addex][data-v=Squat]'); await t.tap('[data-dy=saveset]') };
    t.party = async () => await p.isVisible('#cheer') ? p.textContent('#cheerT') : '';
    t.collect = async () => { await p.click('#cheer [data-gl=collect]'); await p.waitForTimeout(120) };
    t.over = () => p.waitForFunction(() => document.querySelector('#cheer').hidden, null, { timeout: 5000 });
    t.coins = () => p.evaluate(() => window.PLGarden.coins());
    t.me = () => p.getAttribute('#glimHome .glim', 'class'); t.line = () => p.textContent('.gl-say p');
    await t.restart(); await p.click('#nav [data-view=day]');
    await fn(t, p); assert.deepEqual(t.errors, []); assert.deepEqual([...t.hosts], [new URL(env.url).host]); assert.equal(t.calls.length, 0);
  } finally { await t.done() }
});

/* ---------- reactions ---------- */
run('Glim drinks along, then settles into a happier mood, and an undo gets no cheer', {}, async (t, p) => {
  assert.match(await t.me(), /m-calm/); assert.match(await t.line(), /Good morning/); await t.drink(); assert.match(await t.me(), /a-drink/); const s = await t.line(); assert.ok((await p.evaluate(() => window.Glim.say.drink)).includes(s)); assert.equal(await p.isVisible('#glimPop'), false);
  await t.drink(); assert.notEqual(await t.line(), s); await p.waitForTimeout(2400); assert.match(await t.me(), /^glim m-happy$/); await t.tap('[data-dy=undo]'); assert.doesNotMatch(await t.me(), /a-/);
});
run('out of sight Glim pops up without blocking a tap', {}, async (t, p) => {
  await t.gym(); await t.collect(); await t.over(); await p.waitForTimeout(400); await p.fill('#dyKg', '900'); await t.tap('[data-dy=saveset]'); assert.equal(await p.isVisible('#glimPop'), false);
  await p.fill('#dyKg', '30'); await t.tap('[data-dy=saveset]'); assert.equal(await p.locator('#glimPop .a-lift').count(), 1); assert.match(await p.textContent('#glimPop'), /best|record/i); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#glimPop')).pointerEvents), 'none');
  await t.tap('[data-dy=saveset]'); assert.doesNotMatch(await p.textContent('#glimPop'), /New best|new record/); await p.waitForTimeout(2700); assert.equal(await p.isVisible('#glimPop'), false);
});
run('ticking a skincare step gets foam, unticking does not, and Glim can be poked', {}, async (t, p) => {
  const s = '[data-dy=skin][data-p=am][data-v=Cleanser]'; await t.tap(s); assert.match(await t.me(), /a-wash/); await p.waitForTimeout(2300); await t.tap(s); assert.doesNotMatch(await t.me(), /a-/); await p.click('[data-gl=poke]'); assert.match(await t.me(), /a-giggle/);
});
run('an own task gets a quick cheer with its flower and coins', {}, async (t, p) => {
  await t.tap('[data-gd=tasks]'); await p.fill('#gdTask input', 'Read'); await p.press('#gdTask input', 'Enter'); await p.evaluate(() => window.PL.closeSheets()); await p.waitForTimeout(350); await t.tap('[data-gd=tick]'); assert.match(await t.me(), /a-cheer/); assert.match(await t.line(), /\+5/); assert.equal(await t.party(), '');
});

/* ---------- celebrations ---------- */
run('finishing water brings Glim with the coins, and the purse counts up to the right number', {}, async (t, p) => {
  await t.drink(3); await p.click('[data-dy=drink][data-v="500"]'); assert.match(await t.party(), /Water goal reached/); assert.equal(await p.textContent('.ch-purse'), '0'); assert.equal(await p.textContent('[data-gl=collect]'), 'Collect 10 coins'); assert.equal(await t.coins(), 10);
  assert.equal(await p.evaluate(() => document.activeElement.dataset.gl), 'collect'); await t.collect(); assert.ok(await p.locator('.ch-coin').count() > 0); await p.waitForFunction(() => document.querySelector('.ch-purse').textContent === '10', null, { timeout: 4000 }); await t.over(); assert.equal(await p.locator('.ch-coin:visible').count(), 0);
  assert.equal(await p.evaluate(() => document.activeElement.dataset.dy), 'drink'); assert.match(await t.line(), /One flower/);
});
run('undoing and doing it again does not celebrate twice, but tomorrow does', {}, async (t, p) => {
  await t.drink(4); await t.collect(); await t.over(); await t.tap('[data-dy=undo]'); await t.drink(); await p.waitForTimeout(100); assert.equal(await t.party(), ''); assert.match(await p.textContent('#toast'), /10 coins earned/);
  await p.clock.fastForward(86400000); await p.waitForTimeout(100); await t.drink(4); assert.match(await t.party(), /Water/); assert.match(await p.textContent('.ch-run'), /2 days in a row/);
});
run('Back and Escape close a celebration and the coins are kept, also when the app is closed', {}, async (t, p) => {
  await t.drink(4); assert.equal(await p.evaluate(() => window.plBack()), true); assert.equal(await t.party(), ''); assert.equal(await p.isVisible('#v-day'), true); assert.equal(await t.coins(), 10); await t.skin('pm'); assert.match(await t.party(), /Evening/); await p.keyboard.press('Escape'); assert.equal(await t.party(), '');
  await t.gym(); assert.match(await t.party(), /Workout/); await t.restart(); assert.equal(await t.party(), ''); assert.equal(await t.coins(), 35);
});
run('two at once come one after the other, and all four end with a dance once', {}, async (t, p) => {
  await t.skin('am'); await t.skin('pm'); assert.match(await t.party(), /Morning/); await p.keyboard.press('Escape'); await p.waitForTimeout(50); assert.match(await t.party(), /Evening/); assert.equal(await p.textContent('.ch-purse'), '5'); await p.keyboard.press('Escape');
  await t.drink(4); await p.keyboard.press('Escape'); await t.gym(); await p.keyboard.press('Escape'); await p.waitForTimeout(50); assert.match(await t.party(), /Golden flower won/); assert.equal(await p.locator('#cheer .a-dance').count(), 1); await p.click('[data-gl=collect]'); await t.over();
  await p.evaluate(() => window.PL.closeSheets()); await t.tap('[data-dy=undo]'); await t.drink(); await p.waitForTimeout(100); assert.equal(await t.party(), ''); assert.match(await t.me(), /m-(wow|sip)/);
});
run('days in a row wait for today, and end after a missed day', {}, async (t, p) => {
  const next = async n => { await p.clock.fastForward(n * 86400000); await p.waitForTimeout(100) }, runs = () => p.locator('.gl-run').evaluate(e => e.hidden ? '' : e.textContent); assert.equal(await runs(), '');
  await t.drink(4); await p.keyboard.press('Escape'); assert.equal(await runs(), '1 day in a row'); await next(1); assert.match(await runs(), /1 day in a row. Finish one task to keep it/); await t.drink(4); await p.keyboard.press('Escape'); assert.equal(await runs(), '2 days in a row'); await next(2); assert.equal(await runs(), '');
});

/* ---------- switches and layout ---------- */
run('reactions and sounds can be switched off and stay off', {}, async (t, p) => {
  await t.drink(); assert.ok(await p.evaluate(() => window.beeps) > 0); await p.click('#nav [data-view=garden]'); await p.click('[data-glset=sound]'); await p.evaluate(() => { window.beeps = 0 }); await p.click('#nav [data-view=day]'); await t.drink(3); assert.match(await t.party(), /Water/); await p.waitForTimeout(700); await t.collect(); await t.over(); assert.equal(await p.evaluate(() => window.beeps), 0);
  await p.click('#nav [data-view=garden]'); await p.click('[data-glset=fun]'); await t.restart(); assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('pl.glim'))), { fun: false, sound: false }); await p.click('#nav [data-view=day]'); await t.gym(); await p.waitForTimeout(100); assert.equal(await t.party(), ''); assert.match(await p.textContent('#toast'), /Marigold planted/); assert.equal(await p.isVisible('#glimPop'), false);
});
run('with reduced motion the coins are simply counted', { opts: { reducedMotion: 'reduce' } }, async (t, p) => { await t.drink(4); assert.equal(await p.locator('.ch-rain i').count(), 0); await p.click('[data-gl=collect]'); assert.equal(await p.textContent('.ch-purse'), '10'); await t.over() });
run('no sound device or a browser without one does not matter', { init: () => { window.AudioContext = class { constructor() { throw new Error('none') } } } }, async (t, p) => { await t.drink(4); assert.match(await t.party(), /Water/) });
for (const size of [{ width: 320, height: 568 }, { width: 412, height: 915 }, { width: 915, height: 412 }]) for (const colorScheme of ['light', 'dark']) run(`the longest lines fit at ${size.width} x ${size.height} in the ${colorScheme} look`, { size, opts: { colorScheme } }, async (t, p) => {
  await p.evaluate(() => { for (const L of Object.values(window.Glim.say)) { const x = [...L].sort((a, b) => b.length - a.length)[0]; L.splice(0, L.length, x) } }); await t.drink();
  const h = await p.evaluate(() => { const a = document.querySelector('#glimHome').getBoundingClientRect(), b = document.querySelector('.gl-say p').getBoundingClientRect(); return [b.right <= a.right - 4, b.top >= a.top, document.documentElement.scrollWidth <= innerWidth] }); assert.deepEqual(h, [true, true, true]);
  await t.drink(3); await p.waitForTimeout(1400); const r = await p.evaluate(() => { const c = document.querySelector('#cheer'), q = s => c.querySelector(s).getBoundingClientRect(), g = q('.ch-glim .glim'), b = q('.btn'), u = q('.ch-purse'), s = q('.ch-scene'), x = q('.ch-text'); return { top: g.top - s.top, left: g.left, btn: innerHeight - b.bottom, h: b.height, purse: innerWidth - u.right, text: x.bottom <= innerHeight + 1 && x.right <= innerWidth + 1, over: g.top < u.bottom && g.right > u.left && g.top < u.bottom - 12 } });
  assert.ok(r.top >= 0 && r.left >= 0 && r.btn >= 0 && r.h >= 44 && r.purse >= 0 && r.text && !r.over, JSON.stringify(r));
});

run('Glim never interrupts reading: the cheer for a finished book waits until it is closed', {}, async (t, p) => {
  await p.click('#nav [data-view=home]'); await t.open('with-contents.pdf'); await p.waitForTimeout(100); const pages = await p.evaluate(() => PL.R.pdf.numPages);
  for (let i = 0; i <= pages; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(120) }
  assert.equal(await p.evaluate(() => PLGarden.coins()), 30); assert.equal(await t.party(), '');
  await p.evaluate(() => PL.closeReader()); await p.waitForTimeout(150); assert.match(await t.party(), /Book finished/);
});
