/* Friend challenges: two phones that pass messages to each other, as people do on WhatsApp. */
const { describe, test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, phone } = require('./helpers.cjs');
let env; before(async () => { env = await start() }); after(() => env.stop());

/* One person's phone on the Today page. at is their clock. */
async function person({ at = '2026-12-29T10:00:00+05:30', opts, ...o } = {}) {
  const t = await phone(env, { ...o, opts: { timezoneId: 'Asia/Kolkata', locale: 'en-IN', ...opts } }), p = t.page;
  await p.clock.install({ time: new Date(at) });
  t.restart = async () => { await p.waitForTimeout(150); await p.reload(); await p.evaluate(() => window.PLChallenge.ready) };
  t.act = (a, v, n = 0) => p.locator(`[data-ch="${a}"]${v == null ? '' : `[data-v="${v}"]`}`).nth(n).click();
  t.close = async () => { await p.evaluate(() => window.PL.closeSheets()); await p.waitForTimeout(300) };
  t.toast = re => p.waitForFunction(r => new RegExp(r).test(document.querySelector('#toast').textContent), re.source);
  t.slot = () => p.textContent('#challengeSlot'); t.sheet = () => p.textContent('#chSheet');
  t.kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('pl.challenges')));
  t.day = async n => { await p.clock.fastForward(n * 864e5); await p.clock.runFor(16000) };
  t.log = async f => { await p.evaluate(f => { window.PLDaily.facts = () => f; dispatchEvent(new CustomEvent('pl-day', { detail: '2026-12-29' })) }, f) };
  t.form = async ({ name, tasks = [], auto = [] }) => { for (const x of tasks) { await p.fill('#chTask', x); await t.act('own') } for (const a of auto) await t.act('auto', a); await p.fill('#chName', name) };
  t.create = async ({ title = 'New Year 2027', begin = 'now', len = 30, ...f }) => { await t.act('new'); await p.fill('#chTitle', title); await t.act('start', begin); await t.act('len', len); await t.form(f); await p.click('#chGo'); await t.toast(/Challenge ready/); await t.close(); return (await t.kept()).list[0].code };
  /* The message behind the WhatsApp button. */
  t.send = async () => { const u = new URL(await p.getAttribute('#challengeSlot a.btn', 'href')); assert.equal(u.origin + u.pathname, 'https://wa.me/'); return u.searchParams.get('text') };
  t.paste = async m => { await t.act('paste'); await p.fill('#chM', m); await p.click('#chGo') };
  t.join = async (m, f) => { await t.paste(m); await p.waitForSelector('#chTask'); await t.form(f); await p.click('#chGo'); await t.toast(/You are in/); await t.close() };
  t.get = async m => { await t.paste(m); await t.toast(/Updated/); await t.close() };
  await t.restart(); await p.click('#nav [data-view=day]'); return t;
}
const run = (name, people, fn) => test(name, async () => { const T = []; try { for (const o of people) T.push(await person(o)); await fn(...T); for (const t of T) { assert.deepEqual(t.errors, []); assert.deepEqual([...t.hosts], [new URL(env.url).host]) } } finally { for (const t of T) await t.done() } });
const line = o => 'PL1:' + Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '');

/* Every person has their own browser profile, so tests can run side by side. */
describe('friend challenges', { concurrency: 4 }, () => {
run('two people join one challenge with their own tasks and see each other\'s progress', [{}, {}], async (a, b) => {
  await a.create({ name: 'Rushikesh', tasks: ['Read 10 pages', 'No sugar'] }); const inv = await a.send(); assert.match(inv, /Rushikesh just started\.\n⬜ Read 10 pages\n⬜ No sugar/);
  await b.join('Look at this!\n' + inv + '\n', { name: 'Asha', tasks: ['Walk'] }); assert.match(await b.slot(), /Rushikesh0 of 2 done today/); await b.act('tick', 'a');
  const m = await b.send(); assert.match(m, /Asha has kept 100% so far\.\n✅ Walk/); await a.get(m); assert.match(await a.slot(), /Asha1 of 1 done today100%/);
  await a.act('tick', 'a'); await b.get(await a.send()); assert.match(await b.slot(), /Rushikesh1 of 2 done today/); await a.act('tick', 'a'); await b.get(await a.send()); assert.match(await b.slot(), /Rushikesh0 of 2 done today/);
  await a.act('one'); assert.match(await a.sheet(), /Asha.*Walk/); await a.restart(); assert.match(await a.slot(), /Asha1 of 1/);
});
run('old, repeated, own, broken and foreign messages are explained and change nothing', [{}, {}], async (a, b) => {
  await a.create({ name: 'R', tasks: ['Read'] }); const first = await a.send(); await b.join(first, { name: 'Asha', tasks: ['Walk'] }); await a.act('tick', 'a'); const second = await a.send(); await b.get(second);
  await b.paste(first); await b.toast(/already have/); await b.close(); await b.paste(second); await b.toast(/already have/); await b.close(); assert.match(await b.slot(), /R1 of 1/);
  await a.paste(second); await a.toast(/your own message/); await a.close(); await b.paste(second.slice(0, -30)); await b.toast(/Part of the message is missing/); await b.close(); await b.paste('Happy New Year!'); await b.toast(/not a Paperlight message/); assert.equal((await b.kept()).list.length, 1);
});
run('a friend is shown as of their last message, and several messages can be pasted together', [{}, {}, {}], async (a, b, c) => {
  await a.create({ name: 'R', tasks: ['Read'] }); const inv = await a.send(); await b.join(inv, { name: 'Asha', tasks: ['Walk'] }); await c.join(inv, { name: 'Dev', tasks: ['Run'] }); await b.act('tick', 'a'); await a.get(await b.send() + '\n\n' + await c.send()); assert.match(await a.slot(), /Asha1 of 1 done today100%/); assert.match(await a.slot(), /Dev0 of 1 done today/);
  await a.day(3); assert.match(await a.slot(), /Asha1 of 1 done on 29 Dec 2026, their last message100%/); await b.day(3); await a.get(await b.send()); assert.match(await a.slot(), /Asha0 of 1 done today33%/);
  await a.act('one'); await a.page.getByRole('button', { name: 'Remove Dev' }).click(); await a.page.click('#dlgY'); await a.page.waitForFunction(() => !/Dev/.test(document.querySelector('#challengeSlot').textContent));
});
run('a message holds only the name, tasks and finished days, and nothing is sent by itself', [{}], async a => {
  await a.page.locator('[data-dy=drink]').first().click(); await a.page.click('[data-dy=body]'); await a.page.fill('[data-f=weight]', '71.3'); await a.page.click('#dyBody .btn'); await a.close(); await a.create({ name: 'R', auto: ['water'] });
  const m = await a.send(), d = JSON.parse(Buffer.from(m.split('PL1:')[1], 'base64')); assert.deepEqual(d.slice(1, 4).concat(d.slice(5, 9)), ['New Year 2027', '2026-12-29', '2027-01-27', 'R', '2026-12-29', '2026-12-29', 1]); assert.deepEqual(d[9], [['b', 'Drink my water goal', 7, 'AA']].map(x => ['a', ...x.slice(1)])); assert.equal(d.length, 10); assert.doesNotMatch(m, /71\.3|250/);
});
run('reaching the water goal on Today ticks the linked task, undo takes it back, and it cannot be tapped', [{}], async a => {
  await a.create({ name: 'R', auto: ['water'] }); const on = () => a.page.getAttribute('#challengeSlot [data-ch=tick]', 'aria-checked'); await a.act('tick', 'a'); await a.toast(/ticks itself/); assert.equal(await on(), 'false');
  for (let i = 0; i < 4; i++) await a.page.locator('[data-dy=drink]').nth(1).click(); assert.equal(await on(), 'true'); await a.page.click('[data-dy=undo]'); assert.equal(await on(), 'false');
});
run('typed tasks are announced to the garden, linked ones are not', [{}], async a => {
  const code = await a.create({ name: 'R', tasks: ['Read'], auto: ['workout'] }); await a.page.evaluate(() => { window.E = []; addEventListener('pl-task', e => window.E.push(e.detail)) }); await a.act('tick', 'a'); await a.log({ workout: true }); await a.act('tick', 'a');
  assert.deepEqual(await a.page.evaluate(() => window.E), [true, false].map(done => ({ id: code + 'a', day: '2026-12-29', done, title: 'Read' })));
});
run('a year of 8 tasks still fits in one message and arrives complete', [{ at: '2027-01-01T10:00:00+05:30' }, { at: '2027-12-31T10:00:00+05:30' }], async (a, b) => {
  const T = [...'abcdefgh'].map(i => 'Task number ' + i + ' with a long name to keep up'.slice(0, 26)); await a.create({ name: 'R', len: 365, tasks: T }); await a.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pl.challenges')), c = s.list[0]; for (let d = 0; d < 365; d++) c.me.done[new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10)] = d % 2 ? 'aceg' : 'abcdefgh'; localStorage.setItem('pl.challenges', JSON.stringify(s)) });
  await a.page.clock.setFixedTime(new Date('2027-12-31T11:00:00+05:30')); await a.restart(); const m = await a.send(); assert.ok(encodeURIComponent(m).length < 4000, 'length ' + encodeURIComponent(m).length); await b.join(m, { name: 'Asha', tasks: ['Walk'] });
  assert.deepEqual(await b.page.evaluate(() => JSON.parse(localStorage.getItem('pl.challenges')).list[0].others[0].done), (await a.kept()).list[0].me.done);
});
run('a New Year challenge waits for 1 January, then counts from there', [{}], async a => {
  await a.create({ name: 'R', begin: 'jan', len: 365, tasks: ['Read'] }); assert.match(await a.slot(), /Starts on 1 Jan 2027, in 3 days/); assert.equal(await a.page.locator('#challengeSlot [data-ch=tick]').count(), 0);
  await a.day(3); await a.page.clock.runFor(16000); assert.match(await a.slot(), /Day 1 of 365/); await a.act('tick', 'a'); assert.match(await a.slot(), /You1 of 1 done today100%/); await a.day(2); await a.page.clock.runFor(16000); assert.match(await a.slot(), /You0 of 1 done today50%/);
});
run('the score is fair for weekly tasks, late joiners and the last short week', [{}], async a => {
  const s = (who, now, c = {}) => a.page.evaluate(([w, n, c]) => window.PLChallenge.score({ start: '2027-01-01', end: '2027-01-30', ...c }, w, n), [who, now, c]);
  const w = (p, days, from = '2027-01-01') => ({ from, tasks: [{ i: 'a', t: 'Gym', p }], done: Object.fromEntries(days.map(d => ['2027-01-' + String(d).padStart(2, '0'), 'a'])) });
  assert.equal(await s(w(7, []), '2026-12-31'), null); assert.equal(await s(w(7, []), '2027-01-01'), null); assert.equal(await s(w(7, [1]), '2027-01-03'), 50);
  assert.equal(await s(w(3, []), '2027-01-05'), null); assert.equal(await s(w(3, []), '2027-01-06'), 0); assert.equal(await s(w(3, []), '2027-01-07'), 0); assert.equal(await s(w(3, [1, 2, 3, 4, 5]), '2027-01-08'), 100); assert.equal(await s(w(3, [1, 2]), '2027-01-08'), 67);
  assert.equal(await s(w(7, [10], '2027-01-10'), '2027-01-11'), 100);
  assert.equal(await s(w(7, [1, 2], ), '2027-03-01', { end: '2027-01-02' }), 100); assert.equal(await s(w(3, []), '2027-03-01', { end: '2027-01-02' }), 0);
});
run('missing details are explained', [{}], async a => {
  await a.act('new'); await a.page.fill('#chTitle', ' '); await a.page.click('#chGo'); await a.toast(/Give the challenge a name/); await a.page.fill('#chTitle', 'T'); await a.page.fill('#chName', 'R'); await a.page.click('#chGo'); await a.toast(/at least one task/); await a.act('auto', 'am'); await a.page.fill('#chName', ' '); await a.page.click('#chGo'); await a.toast(/Enter your name/);
  await a.page.fill('#chTask', 'morning SKINCARE'); await a.act('own'); await a.toast(/already have/); await a.page.fill('#chTask', 'Read'); await a.page.fill('#chName', 'R'); await a.page.click('#chGo'); await a.toast(/Challenge ready/); assert.equal((await a.kept()).list[0].me.tasks.length, 2);
});
run('leaving asks first and removes the challenge', [{}], async a => { await a.create({ name: 'R', tasks: ['Read'] }); await a.act('one'); await a.act('leave'); await a.page.click('#dlgN'); assert.equal((await a.kept()).list.length, 1); await a.act('leave'); await a.page.click('#dlgY'); await a.toast(/You left/); assert.match(await a.slot(), /Challenge a friend/) });
run('tasks can be changed on the first day only, and ticks of removed tasks go', [{}], async a => {
  await a.create({ name: 'R', tasks: ['Read', 'Walk'] }); await a.act('tick', 'a'); await a.act('tick', 'b'); await a.act('one'); await a.act('edit'); await a.act('deltask', 0); await a.page.fill('#chTask', 'Sleep by 11'); await a.page.click('#chGo'); await a.toast(/Saved/);
  const m = (await a.kept()).list[0].me; assert.deepEqual(m.tasks.map(t => t.i + t.t), ['bWalk', 'aSleep by 11']); assert.deepEqual(m.done, { '2026-12-29': 'b' }); await a.close(); await a.day(1); await a.page.clock.runFor(16000); await a.act('one'); assert.equal(await a.page.locator('[data-ch=edit]').count(), 0);
});
run('a friend\'s text cannot run code, and hostile messages are refused', [{}, {}], async (a, b) => {
  const evil = '<img src=x onerror=boom()>'; await a.create({ title: evil, name: evil, tasks: [evil] }); await b.join(await a.send(), { name: 'Asha', tasks: ['Walk'] }); await b.act('one'); assert.equal(await b.page.locator('#challengeSlot img,#chSheet img').count(), 0); assert.match(await b.sheet(), /<img src=x/); await b.close();
  const good = ['abcdefgh12', 'T', '2027-01-01', '2027-01-30', 'zyxwvuts98', 'N', '2027-01-01', '2026-12-29', 1, [['a', 'Ok', 7, '']]];
  for (const [i, v] of [[0, '<b>'], [1, ''], [2, 'soon'], [3, '2026-01-01'], [3, '2099-01-01'], [4, '"]'], [6, '2020-01-01'], [7, 5], [8, '1'], [9, []], [9, 'x'], [9, [['z', 'Bad', 1, '']]]]) { const m = [...good]; m[i] = v; await b.paste(line(m)); await b.toast(/Part of the message is missing/); await b.close(); await b.page.evaluate(() => { document.querySelector('#toast').textContent = '' }) }
  await b.paste(line(good)); await b.page.waitForSelector('#chTask'); assert.equal(await b.page.textContent('#chSheet .cv-h'), 'T');
});
run('the card hides while an earlier day is shown', [{}], async a => { assert.equal(await a.page.isVisible('#challengeSlot'), true); await a.page.click('[data-dy=day][data-v="2026-12-27"]'); assert.equal(await a.page.isVisible('#challengeSlot'), false); await a.page.click('[data-dy=day][data-v="2026-12-29"]'); assert.equal(await a.page.isVisible('#challengeSlot'), true) });

/* ---------- layout ---------- */
const sizes = [{ width: 320, height: 568 }, { width: 412, height: 915 }, { width: 915, height: 412 }];
for (const size of sizes) run(`challenges fit a ${size.width} by ${size.height} screen, with buttons big enough to tap`, [{ size }, {}], async (a, b) => {
  const check = async (root, name) => { const r = await a.page.evaluate(s => { const b = document.querySelector(s); return { wide: Math.max(document.documentElement.scrollWidth - innerWidth, b.scrollWidth - b.clientWidth), small: [...b.querySelectorAll('button,a,select,input,textarea')].map(e => { const q = e.getBoundingClientRect(); return [e.textContent || e.id, q.width, q.height] }).filter(([, w, h]) => h < 40 || w < 36) } }, root); assert.ok(r.wide <= 0, `${name} is ${r.wide} too wide`); assert.deepEqual(r.small, [], name) };
  await check('#challengeSlot', 'empty card'); await a.act('new'); await a.act('auto', 'water'); await check('#chSheet .sbody', 'new'); await a.close();
  await a.create({ title: 'A very long name for a New Year challenge 2027 with friends', name: 'Rushikesh', auto: ['water', 'pm'], tasks: ['Read ten pages of a difficult book daily'] }); await b.join(await a.send(), { name: 'Anantapadmanabhan Venkatasubraman', tasks: ['Walk'] }); await a.get(await b.send()); await check('#challengeSlot', 'card');
  await a.act('one'); await a.page.waitForTimeout(300); await check('#chSheet .sbody', 'details'); await a.close(); await a.act('paste'); await check('#chSheet .sbody', 'paste');
});
for (const colorScheme of ['light', 'dark']) run(`challenge text can be read in the ${colorScheme} look`, [{ opts: { colorScheme } }], async a => {
  const low = () => a.page.evaluate(() => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = v => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data] }, lum = v => { const [r, g, b] = v.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }, out = [];
    for (const e of document.querySelectorAll('#challengeSlot *,#chSheet.on *')) { if (!e.offsetParent || ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue; let b = e, bg; while (b && (bg = rgb(getComputedStyle(b).backgroundColor))[3] < 255) b = b.parentElement; const [x, y] = [lum(rgb(getComputedStyle(e).color)), lum(bg)].sort((m, n) => n - m), r = (x + .05) / (y + .05); if (r < 4.5) out.push([e.textContent.slice(0, 20), r.toFixed(2)]) } return out });
  assert.deepEqual(await low(), []); await a.act('new'); await a.act('auto', 'am'); assert.deepEqual(await low(), []); await a.close(); await a.create({ name: 'R', tasks: ['Read'] }); await a.act('tick', 'a'); assert.deepEqual(await low(), []); await a.act('one'); assert.deepEqual(await low(), []);
});
});
