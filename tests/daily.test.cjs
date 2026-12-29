const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), zlib = require('node:zlib');
const { start, phone } = require('./helpers.cjs');
let env; before(async () => { env = await start() }); after(() => env.stop());

/* Stands in for the Android app: remembers what the page asked for. */
const app = () => {
  window.app = { reminders: [], asked: 0, usage: 0, exact: 'ask', exactAsked: 0, state: 'on', access: true };
  window.PLNative = {
    setReminders: j => window.app.reminders.push(JSON.parse(j)), reminderState: () => window.app.state, askReminders: () => window.app.asked++, askUsage: () => window.app.usage++, exactState: () => window.app.exact, askExact: () => window.app.exactAsked++,
    usageDays: () => JSON.stringify({ access: window.app.access, days: window.app.access ? [
      { day: '2026-12-29', apps: [{ id: 'com.instagram.android', name: 'Instagram', min: 42 }, { id: 'x', name: '<b id=bad>YouTube</b>', min: 75 }] },
      { day: '2026-12-28', apps: [{ id: 'com.instagram.android', name: 'Instagram', min: 60 }] }] : [] })
  };
};
/* A phone in India at a set time, on the Today page. */
const run = (name, { at = '2026-12-29T10:00:00+05:30', opts, ...o }, fn) => test(name, async () => {
  const t = await phone(env, { ...o, opts: { timezoneId: 'Asia/Kolkata', locale: 'en-IN', ...opts } }), p = t.page;
  try {
    await p.clock.install({ time: new Date(at) });
    t.restart = async () => { await p.waitForTimeout(100); await p.reload(); await p.evaluate(() => window.PLDaily.loaded) };
    t.pass = async s => { await p.clock.fastForward(s * 1000); await p.waitForTimeout(80) };
    t.act = (a, v, n = 0) => p.locator(`[data-dy="${a}"]${v == null ? '' : `[data-v="${v}"]`}`).nth(n).click();
    t.close = async () => { await p.evaluate(() => window.PL.closeSheets()); await p.waitForTimeout(400) };
    t.day = k => p.evaluate(k => window.PL.DB.get('days', k), k);
    t.toast = () => p.textContent('#toast');
    t.card = n => p.locator(`#dayBody section[aria-label="${n}"]`);
    await t.restart(); await p.click('#nav [data-view=day]');
    await fn(t, p); assert.deepEqual(t.errors, []); assert.deepEqual([...t.hosts], [new URL(env.url).host]); assert.equal(t.calls.length, 0);
  } finally { await t.done() }
});
const big = p => p.textContent('.dy-water .big');

/* ---------- water ---------- */
run('drinks add up, can be undone and deleted, and are still there after a restart', {}, async (t, p) => {
  await t.act('drink', 250); await t.act('drink', 500); await t.act('drink', 500); assert.equal(await big(p), '1.25 Lof 2 L');
  await t.act('undo'); assert.equal(await big(p), '750 mlof 2 L'); await t.restart(); assert.equal(await big(p), '750 mlof 2 L');
  await t.act('water'); await t.act('deldrink', 0); assert.equal(await big(p), '500 mlof 2 L'); assert.equal((await t.day('2026-12-29')).water.length, 1);
});
run('the goal and glass can be changed, wrong numbers are refused, and earlier days keep their goal', {}, async (t, p) => {
  await t.act('drink', 500); await t.act('water');
  for (const bad of ['', '0', '99999', 'lots', '-5']) { await p.fill('#dyGoal', bad); await t.act('savewater'); assert.match(await t.toast(), /goal must be between/) }
  await p.fill('#dyGoal', '3000'); await p.fill('#dyGlass', '300'); await t.act('savewater'); assert.equal(await big(p), '500 mlof 3 L'); assert.equal(await p.locator('[data-dy=drink][data-v="300"]').count(), 1);
  await t.pass(86400); await t.act('water'); await p.fill('#dyGoal', '1000'); await t.act('savewater'); await t.act('day', '2026-12-29'); assert.equal(await big(p), '500 mlof 3 L');
});
run('reaching the goal is announced once', {}, async (t, p) => {
  for (let i = 0; i < 4; i++) await t.act('drink', 500); assert.match(await t.toast(), /goal reached/i); assert.match(await t.card('Water').textContent(), /Goal reached/);
  await p.evaluate(() => { document.querySelector('#toast').textContent = '' }); await t.act('drink', 250); assert.equal(await t.toast(), '');
});
run('a new day starts empty at local midnight without a restart, and yesterday can still be corrected', { at: '2026-12-29T23:59:00+05:30' }, async (t, p) => {
  await t.act('drink', 500); await t.pass(90); assert.equal(await big(p), '0 mlof 2 L'); await t.act('drink', 250);
  await t.act('day', '2026-12-29'); assert.equal(await p.textContent('#dayTitle'), 'Yesterday'); assert.match(await big(p), /^500 ml/); await t.act('drink', 250);
  assert.equal((await t.day('2026-12-29')).water.length, 2); assert.equal((await t.day('2026-12-30')).water.length, 1);
});

/* ---------- reminders ---------- */
const last = p => p.evaluate(() => window.app.reminders.at(-1));
run('reminders are off until switched on, then sent to the app and sent again after a restart', { init: app }, async (t, p) => {
  assert.deepEqual((await last(p)).items, []); await t.act('water'); await t.act('rem');
  const r = await last(p); assert.deepEqual(r.items.map(i => i.time), ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00']); assert.equal(new Set(r.items.map(i => i.id)).size, 13); assert.ok(r.items.every(i => i.doneDay === '' && i.tag === 'water'));
  await t.restart(); assert.equal((await last(p)).items.length, 13); await t.act('water'); await t.act('rem'); assert.deepEqual((await last(p)).items, []);
});
run('times can be changed, also past midnight, without losing a goal that is being typed', { init: app }, async (t, p) => {
  await t.act('water'); await t.act('rem'); await p.fill('#dyGoal', '2750'); await p.selectOption('[data-rem=from]', '22:00'); await p.selectOption('[data-rem=to]', '02:00');
  assert.deepEqual((await last(p)).items.map(i => i.time), ['22:00', '23:00', '00:00', '01:00', '02:00']); assert.equal(await p.inputValue('#dyGoal'), '2750');
  await p.selectOption('[data-rem=to]', '22:00'); await p.selectOption('[data-rem=every]', '30'); assert.deepEqual((await last(p)).items.map(i => i.time), ['22:00']);
});
const quiet = async (p, id) => (await last(p)).items.find(i => i.id === id).doneDay;
run('reminders stop for the day at the goal, and return after an undo or on the next day', { init: app }, async (t, p) => {
  await t.act('water'); await t.act('rem'); await t.close(); for (let i = 0; i < 4; i++) await t.act('drink', 500); assert.equal(await quiet(p, 'water-1000'), '2026-12-29'); await t.act('undo'); assert.equal(await quiet(p, 'water-1000'), '');
  await t.act('drink', 500); await t.pass(86400); assert.equal(await quiet(p, 'water-1000'), '');
});
run('water every 30 minutes, and the page sends nothing when nothing changed', { init: app }, async (t, p) => {
  await t.act('water'); await t.act('rem'); await p.selectOption('[data-rem=every]', '30'); assert.equal((await last(p)).items.length, 25); const n = () => p.evaluate(() => window.app.reminders.length), a = await n(); await t.close(); await t.act('drink', 250); await t.act('undo'); assert.equal(await n(), a);
});
run('the workout reminder follows the weekly plan and is quiet once the workout is done', { init: app }, async (t, p) => {
  await t.act('plan', null, 0); assert.equal(await p.locator('#daySheet [data-dy=rem]').count(), 0); await t.act('planday', 2); await t.act('newroutine', 'Pull'); await t.act('exin', 'Squat'); await t.act('exin', 'Deadlift'); await t.act('plan', null, 1); await t.act('rem', 'gym'); await p.selectOption('[data-at=gym]', '19:30');
  const gym = async () => (await last(p)).items.filter(i => i.tag === 'gym'); assert.deepEqual(await gym(), [{ id: 'gym-2', tag: 'gym', time: '19:30', days: [2], title: 'Pull today', text: 'Squat, Deadlift', doneDay: '' }]);
  await t.close(); await t.act('ex', 'Squat'); await save(t, p, '50', '8'); assert.equal((await gym())[0].doneDay, ''); await t.close(); await t.act('ex', 'Deadlift'); await save(t, p, '80', '5'); assert.equal((await gym())[0].doneDay, '2026-12-29'); await t.restart(); assert.equal((await gym())[0].doneDay, '2026-12-29');
});
run('skincare reminders come at their own time and are quiet once the steps are ticked', { init: app }, async (t, p) => {
  await t.act('skinedit'); await t.act('rem', 'am'); await t.act('rem', 'pm'); await p.selectOption('[data-at=pm]', '22:00'); await t.close(); assert.deepEqual((await last(p)).items.map(i => [i.id, i.time, i.doneDay]), [['skin-am', '08:00', ''], ['skin-pm', '22:00', '']]);
  await p.click('[data-dy=skin][data-p=pm][data-v=Cleanser]'); await p.click('[data-dy=skin][data-p=pm][data-v=Moisturiser]'); assert.equal(await quiet(p, 'skin-pm'), '2026-12-29'); assert.equal(await quiet(p, 'skin-am'), '');
});
run('reminders can be made exact, and say how late they can be until then', { init: app }, async (t, p) => {
  await t.act('water'); await t.act('rem'); assert.match(await p.textContent('#daySheet'), /10 minutes late/); await t.act('exact'); assert.equal(await p.evaluate(() => window.app.exactAsked), 1);
  await p.evaluate(() => { window.app.exact = 'on'; window.plRemindersChanged() }); assert.doesNotMatch(await p.textContent('#daySheet'), /late/);
});
run('other parts of the page hear about each change and can read what is finished', {}, async (t, p) => {
  await p.evaluate(() => { window.heard = []; addEventListener('pl-day', e => window.heard.push([e.detail, JSON.stringify(window.PLDaily.facts(e.detail))])) }); const now = async () => (await p.evaluate(() => window.heard.at(-1)));
  const is = o => ['2026-12-29', JSON.stringify({ water: false, workout: false, am: false, pm: false, ...o })]; for (let i = 0; i < 4; i++) await t.act('drink', 500); assert.deepEqual(await now(), is({ water: true })); await t.act('undo'); assert.deepEqual(await now(), is({}));
  await t.act('gym'); await t.act('addex', 'Squat'); await save(t, p, '50', '8'); assert.deepEqual(await now(), is({ workout: true })); await t.act('delset'); assert.deepEqual(await now(), is({})); await save(t, p, '50', '8'); await t.close();
  await t.act('plan'); await t.act('planday', 2); await t.act('newroutine', 'Pull'); await t.act('exin', 'Deadlift'); assert.equal(await p.evaluate(() => window.PLDaily.facts('2026-12-29').workout), true); assert.equal(await p.evaluate(() => window.PLDaily.facts('2026-12-20').workout), false);
});
run('a refused notification permission is explained and can be fixed', { init: app }, async (t, p) => {
  await p.evaluate(() => { window.app.state = 'ask' }); await t.act('water'); await t.act('rem'); assert.equal(await p.evaluate(() => window.app.asked), 1);
  assert.match(await p.textContent('#daySheet [role=alert]'), /not allowed/); await t.act('remask'); assert.equal(await p.evaluate(() => window.app.asked), 2);
  await p.evaluate(() => { window.app.state = 'on'; window.plRemindersChanged() }); assert.equal(await p.locator('#daySheet [role=alert]').count(), 0);
});
run('tapping a reminder opens Today, even from inside a book', { init: app }, async (t, p) => {
  await p.click('#nav [data-view=home]'); await p.evaluate(() => window.plOpenToday()); assert.equal(await p.isVisible('#v-day'), true);
  await p.click('#nav [data-view=home]'); await p.setInputFiles('#file', require('node:path').join(__dirname, 'fixtures/with-contents.pdf')); await p.locator('[data-open]').first().click(); await p.waitForFunction(() => window.PL.R.pdf);
  await p.evaluate(() => window.plOpenToday()); assert.equal(await p.isVisible('#v-day'), true); assert.equal(await p.isVisible('#reader'), false);
});
run('in a browser the page says that reminders and app times need the Android app', {}, async (t, p) => {
  assert.match(await t.card('Time').textContent(), /Paperlight app for Android/); await t.act('water'); assert.equal(await p.isDisabled('#daySheet [data-dy=rem]'), true); assert.match(await p.textContent('#daySheet'), /need the Paperlight app/);
});

/* ---------- gym ---------- */
const save = async (t, p, kg, reps) => { await p.fill('#dyKg', kg); await p.fill('#dyReps', reps); await t.act('saveset') };
run('sets show the current and best weight and reps, and are kept', {}, async (t, p) => {
  await t.act('gym'); await t.act('addex', 'Bench press'); await save(t, p, '60', '8'); await save(t, p, '62,5', '5'); assert.match(await t.toast(), /New best/); await save(t, p, '60', '10');
  await t.pass(86400); await t.close(); await t.act('gym'); await t.act('ex', 'Bench press', 0); assert.equal(await p.inputValue('#dyKg'), '60'); await save(t, p, '60', '12');
  assert.match(await p.textContent('.dy-two'), /Current60 kg × 12TodayBest62.5 kg × 5Yesterday/); await t.restart(); assert.match(await t.card('Gym').textContent(), /Bench press1 set, goal 62.5 kg × 660 kg × 12/);
  await t.act('ex', 'Bench press'); assert.equal(await p.locator('.dy-line').count(), 1); assert.match(await p.textContent('#daySheet'), /60 kg × 8, 62.5 kg × 5, 60 kg × 10/);
  await p.waitForTimeout(400); const b = await p.locator('.dy-line svg').boundingBox(); await p.mouse.move(b.x + 4, b.y + 60); assert.match(await p.textContent('.dy-line figcaption'), /29 Dec: 62.5 kg/);
});
run('body weight exercises count reps, steppers work, and impossible numbers are refused', {}, async (t, p) => {
  await t.act('gym'); await p.fill('#dyEx', '  My   push-up '); await p.press('#dyEx', 'Enter'); assert.match(await p.textContent('#daySheet .cv-h'), /^My push-up$/);
  await p.fill('#dyKg', '2'); await t.act('step', -2.5); assert.equal(await p.inputValue('#dyKg'), '0'); await p.fill('#dyReps', '14'); await t.act('step', 1); await t.act('saveset'); assert.match(await p.textContent('.dy-two'), /Current15 reps/);
  for (const [kg, r] of [['601', '5'], ['abc', '5'], ['', '5'], ['20', '0'], ['20', '2.7x'], ['20', '501']]) { await save(t, p, kg, r); assert.match(await t.toast(), /must be between/) }
  assert.equal(await p.evaluate(async () => (await window.PL.DB.all('sets')).length), 1);
});
run('a set can be deleted, and removing an exercise keeps its history', {}, async (t, p) => {
  await t.act('gym'); await t.act('addex', 'Squat'); await save(t, p, '80', '5'); await save(t, p, '90', '3'); await p.locator('[data-dy=delset]').nth(1).click(); assert.match(await p.textContent('.dy-two'), /Current80 kg × 5/);
  await t.act('delex'); await p.click('#dlgY'); await p.waitForSelector('[data-dy=addex][data-v=Squat]'); await p.fill('#dyEx', 'squat'); await t.act('addex', 'Squat'); assert.match(await p.textContent('.dy-two'), /80 kg × 5/);
});

/* ---------- weekly plan and goals ---------- 29 December 2026 is a Tuesday. */
const goal = p => p.textContent('.dy-goal > div'), title = p => p.textContent('#dayBody section[aria-label=Gym] h2');
run('each weekday shows its own routine with its exercises, ready to log, also after a restart', {}, async (t, p) => {
  assert.match(await t.card('Gym').textContent(), /Plan a routine for each day/); await t.card('Gym').locator('.btn', { hasText: 'Plan my week' }).click(); assert.match(await p.textContent('#daySheet .dy-rows li'), /^Monday/);
  await t.act('planday', 1); await t.act('newroutine', 'Push'); await t.act('exin', 'Bench press'); await p.fill('#dyPlanEx input', 'Cable fly'); await p.press('#dyPlanEx input', 'Enter'); await t.act('plan', null, 1);
  await t.act('planday', 2); await p.fill('#dyRoutine input', 'Pull'); await p.press('#dyRoutine input', 'Enter'); await t.act('exin', 'Lat pulldown'); await t.act('exin', 'Barbell row'); await t.act('exup', 1); await t.act('plan', null, 1);
  assert.match(await p.textContent('#daySheet'), /MondayBench press, Cable flyPush.*Tuesday, todayBarbell row, Lat pulldownPull.*WednesdayRest day/); await t.restart();
  assert.equal(await title(p), 'Pull'); assert.deepEqual(await t.card('Gym').locator('[data-dy=ex] span').evaluateAll(L => L.map(e => e.firstChild.data)), ['Barbell row', 'Lat pulldown']);
  await t.act('ex', 'Barbell row'); await save(t, p, '40', '10'); await t.close(); assert.match(await t.card('Gym').textContent(), /Barbell row1 set40 kg × 10/);
  await t.pass(86400); assert.match(await t.card('Gym').textContent(), /Rest day/); await t.pass(5 * 86400); assert.equal(await title(p), 'Push'); await t.pass(86400); assert.equal(await title(p), 'Pull'); assert.match(await t.card('Gym').textContent(), /Barbell rowGoal 40 kg × 11Log/);
});
run('a routine can be shared by days, changed and deleted without losing sets', {}, async (t, p) => {
  await t.act('plan'); await t.act('planday', 2); await t.act('newroutine', 'Legs'); await t.act('exin', 'Squat'); await t.act('plan', null, 1); await t.act('planday', 5); await p.locator('[data-dy=setday]', { hasText: 'Legs' }).click(); assert.match(await p.textContent('#daySheet'), /Also used on Tuesday/);
  await p.fill('#dyPlanEx input', 'SQUAT'); await p.press('#dyPlanEx input', 'Enter'); assert.match(await t.toast(), /already in Legs/); await p.fill('#dyRoutine input', 'legs'); await p.press('#dyRoutine input', 'Enter'); assert.match(await t.toast(), /already have that routine/);
  await t.act('exin', 'Leg press'); await t.close(); assert.match(await t.card('Gym').textContent(), /Squat.*Leg press/); await t.act('ex', 'Squat'); await save(t, p, '80', '5'); await t.act('delex'); assert.match(await p.textContent('#dlgT'), /weekly plan/); await p.click('#dlgY'); await p.waitForSelector('[data-dy=addex][data-v=Squat]'); await t.close();
  await t.act('plan'); await t.act('planday', 2); assert.doesNotMatch(await p.textContent('#daySheet .ak-l'), /Squat/); await t.act('delroutine'); await p.click('#dlgY'); await p.waitForFunction(() => /RoutineRest day/i.test('Routine' + document.querySelector('#daySheet .chips').textContent) && !document.querySelector('[data-dy=delroutine]'));
  await t.close(); assert.match(await t.card('Gym').textContent(), /Squat1 set80 kg × 5/); assert.equal(await p.evaluate(async () => (await window.PL.DB.all('sets')).length), 1);
});
run('the next goal is one more rep, then more weight, and stops at the target', {}, async (t, p) => {
  const next = async (kg, reps) => { await t.pass(86400); await t.act('gym'); await p.click('#daySheet [data-dy=ex]'); await save(t, p, kg, reps); const g = await goal(p); await t.close(); return g };
  await t.act('gym'); await t.act('addex', 'Squat'); assert.match(await goal(p), /Log a set first/); await save(t, p, '60', '10'); assert.match(await goal(p), /Next time60 kg × 11/); await t.close();
  assert.match(await next('60', '9'), /Goal today60 kg × 11$/); assert.match(await next('60', '10'), /Next time60 kg × 11Goal reached/); assert.match(await next('60', '12'), /Next time62.5 kg × 8Goal reached/);
  await t.act('gym'); await p.click('#daySheet [data-dy=ex]'); await t.act('target'); await p.fill('#dyKg', 'x'); await p.click('#dyTarget .btn'); assert.match(await t.toast(), /must be between/); await p.fill('#dyKg', '64'); await p.fill('#dyReps', '9'); await p.click('#dyTarget .btn');
  assert.match(await p.textContent('.dy-goal'), /Target64 kg × 94 kg to go/); assert.match(await p.textContent('.dy-line'), /Target 64 kg/); await t.close();
  assert.match(await next('62.5', '9'), /Next time64 kg × 6/); assert.match(await next('64', '9'), /Next time64 kg × 10Goal reached/); await t.act('gym'); await p.click('#daySheet [data-dy=ex]'); assert.match(await p.textContent('.dy-goal'), /Target reached/);
  await t.act('target'); await t.act('deltarget'); assert.match(await p.textContent('.dy-goal'), /Set a target/);
});
run('small weights rise by 1 kg and body weight exercises by reps', {}, async (t, p) => {
  await t.act('gym'); await t.act('addex', 'Lateral raise'); await save(t, p, '7.5', '12'); assert.match(await goal(p), /8.5 kg × 8/); await p.click('#daySheet [data-dy=gym]'); await t.act('addex', 'Push-up'); await save(t, p, '0', '20'); assert.match(await goal(p), /21 reps/);
});
run('a gym log from version 1.2 is kept and gets goals', {}, async (t, p) => {
  await p.evaluate(async () => { localStorage.setItem('pl.daily', JSON.stringify({ goal: 2500, exercises: ['Deadlift'] })); await window.PL.DB.put('sets', { id: 's1', ex: 'Deadlift', day: '2026-12-28', kg: 100, reps: 5, t: 1 }) }); await t.restart();
  assert.match(await big(p), /2.5 L/); await t.act('gym'); await t.act('ex', 'Deadlift'); assert.match(await p.textContent('#daySheet'), /Current100 kg × 5.*Goal today100 kg × 6/); await t.close(); await t.act('plan'); await t.act('planday', 2); await t.act('newroutine', 'Back'); assert.equal(await p.locator('[data-dy=exin][data-v=Deadlift]').count(), 1);
});

/* ---------- skincare and body ---------- */
run('skincare steps are ticked per day, and changing the steps leaves finished days alone', {}, async (t, p) => {
  const tick = (part, v) => p.click(`[data-dy=skin][data-p=${part}][data-v="${v}"]`), card = () => t.card('Skincare').textContent();
  await tick('am', 'Cleanser'); await tick('am', 'Moisturiser'); assert.match(await card(), /0 of the last 7 mornings/); await tick('am', 'Sunscreen'); assert.match(await card(), /1 of the last 7 mornings and 0 of/); assert.equal(await p.getAttribute('[data-dy=skin][data-p=pm][data-v=Cleanser]', 'aria-checked'), 'false');
  await t.pass(86400); assert.equal(await p.locator('.dy-tick[aria-checked=true]').count(), 0); await t.act('skinedit'); await p.fill('[data-step=am] input', 'Serum'); await p.press('[data-step=am] input', 'Enter'); await t.act('delstep', 'pm0'); await t.close();
  assert.match(await card(), /1 of the last 7 mornings/); assert.equal(await p.locator('[data-p=am]').count(), 4); await tick('pm', 'Moisturiser'); assert.match(await card(), /1 of the last 7 evenings/);
});
run('measurements show the change since the start, and a day can be corrected', {}, async (t, p) => {
  const f = async v => { await t.act('body'); await p.fill('[data-f=weight]', v); await p.click('#dyBody .btn') };
  await f('72,4'); await t.close(); await t.pass(3 * 86400); await f('71.6'); assert.match(await t.card('Body').textContent(), /Down 0.8 kg since 29 Dec71.6 kg/); assert.equal(await p.locator('.dy-line').count(), 1);
  await p.fill('[data-f=waist]', '5'); await p.click('#dyBody .btn'); assert.match(await t.toast(), /Waist must be between/); await p.fill('[data-f=waist]', ''); await p.fill('[data-f=weight]', ''); await p.click('#dyBody .btn'); assert.match(await t.card('Body').textContent(), /72.4 kg/);
});
/* A plain PNG of any size. */
const png = (w, h) => { const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0) } return ~c >>> 0 }, part = (n, d) => { const b = Buffer.concat([Buffer.from(n), d]), o = Buffer.alloc(8); o.writeUInt32BE(d.length); o.writeUInt32BE(crc(b), 4); return Buffer.concat([o.subarray(0, 4), b, o.subarray(4)]) }, head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 0], 8); return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), part('IDAT', zlib.deflateSync(Buffer.alloc((w + 1) * h))), part('IEND', Buffer.alloc(0))]) };
run('progress photos are made smaller, kept, and can be deleted; a broken file is refused', {}, async (t, p) => {
  await t.act('body'); await p.setInputFiles('#dyPhoto', { name: 'me.png', mimeType: 'image/png', buffer: png(1500, 3000) }); await p.waitForSelector('.dy-ph img');
  assert.deepEqual(await p.evaluate(async () => { const [x] = await window.PL.DB.all('photos'), i = new Image(); i.src = x.img; await i.decode(); return [i.width, i.height, x.img.slice(0, 15)] }), [640, 1280, 'data:image/jpeg']);
  await p.setInputFiles('#dyPhoto', { name: 'no.png', mimeType: 'image/png', buffer: Buffer.from('nothing') }); await p.waitForFunction(() => /could not be opened/.test(document.querySelector('#toast').textContent));
  await t.restart(); await t.act('body'); await p.waitForSelector('.dy-ph img'); await t.act('delphoto'); await p.click('#dlgY'); await p.waitForFunction(() => !document.querySelector('.dy-ph')); assert.equal(await p.evaluate(async () => (await window.PL.DB.all('photos')).length), 0);
});

run('a photo is saved even when the sheet is drawn again while the gallery is open, and the same photo can be picked twice', { at: '2026-12-29T23:59:50+05:30' }, async (t, p) => {
  const file = { name: 'me.png', mimeType: 'image/png', buffer: png(30, 40) }, count = async n => { let have; for (let i = 0; i < 50 && have !== n; i++) { await p.waitForTimeout(60); have = await p.evaluate(async () => (await window.PL.DB.all('photos')).length) } assert.equal(have, n) };
  await t.act('body'); await p.waitForTimeout(300); const open = p.waitForEvent('filechooser'); await t.act('photo'); const gallery = await open; await t.pass(30); await gallery.setFiles(file); await count(1);
  await p.setInputFiles('#dyPhoto', file); await count(2);
});

/* ---------- time ---------- */
run('a timer keeps running through a restart and adds up with time added by hand', {}, async (t, p) => {
  await t.act('start', 'Building'); await t.pass(1800); await t.restart(); await t.pass(1800); assert.match(await p.textContent('.dy-run'), /Building1 h/); await t.act('stop');
  await t.act('addtime'); await p.fill('#dyH', '1'); await p.fill('#dyM', '15'); await p.click('#dyTime .btn'); assert.match(await p.textContent('#dyTotals'), /Building2 h 15 min/);
  await t.act('addtime'); await p.fill('#dyH', '23'); await p.click('#dyTime .btn'); assert.match(await t.toast(), /more than 24 hours/); await t.close();
  await t.act('time'); await t.act('delblock', 0); assert.match(await p.textContent('#dyTotals'), /Building1 h 15 min/);
});
run('time that runs past midnight is shared between the two days', { at: '2026-12-29T23:30:00+05:30' }, async (t, p) => {
  await t.act('start', 'Study'); await t.pass(5400); assert.match(await p.textContent('#dyTotals'), /Study1 h/); await t.act('stop');
  const m = async k => Math.round((await t.day(k)).time[0].min); assert.deepEqual([await m('2026-12-29'), await m('2026-12-30')], [30, 60]);
  await t.act('time'); await t.act('range', 7); assert.match(await p.textContent('#daySheet .dy-bars'), /Study1 h 30 min/);
});
run('a forgotten timer asks how long it really was, and a very short one is not saved', {}, async (t, p) => {
  await t.act('start', 'Work'); await t.pass(20); await t.act('stop'); assert.match(await t.toast(), /Under a minute/); await t.act('start', 'Work'); await t.pass(5 * 3600); await t.act('stop'); assert.match(await p.textContent('#daySheet .cv-s'), /5 h/);
  await p.fill('#dyH', '9'); await p.click('#dyTime .btn'); assert.match(await t.toast(), /only 5 h/); await p.fill('#dyH', '2'); await p.fill('#dyM', '0'); await p.click('#dyTime .btn'); assert.match(await p.textContent('#dyTotals'), /Work2 h$/); assert.equal(await p.locator('.dy-run').count(), 0);
  await t.act('start', 'Rest'); await t.pass(4 * 3600); await t.act('stop'); await t.act('droptimer'); assert.doesNotMatch(await p.textContent('#dyTotals'), /Rest/);
});
run('reading counts by itself while a book is open and used, and never twice', {}, async (t, p) => {
  const open = async () => { await p.click('#nav [data-view=home]'); await p.locator('[data-open]').first().click(); await p.waitForFunction(() => window.PL.R.pdf && document.querySelector('#spin').hidden) }, read = async () => ((await t.day('2026-12-29')) || { read: 0 }).read;
  await p.setInputFiles('#file', require('node:path').join(__dirname, 'fixtures/with-contents.pdf')); await open(); for (let i = 0; i < 6; i++) { await p.keyboard.press('ArrowRight'); await p.clock.runFor(60000) } await p.waitForTimeout(100);
  const six = await read(); assert.ok(six >= 300 && six <= 361, 'read ' + six); await p.clock.runFor(1800000); await p.waitForTimeout(100); const idle = await read(); assert.ok(idle - six <= 361, 'idle ' + idle);
  await p.evaluate(() => window.plOpenToday()); await p.waitForTimeout(100); assert.match(await p.textContent('#dyTotals'), /Reading in Paperlight/); await t.act('start', 'Study'); await open(); await p.keyboard.press('ArrowRight'); const b = await read(); await p.clock.runFor(180000); await p.waitForTimeout(100); assert.equal(await read(), b);
});
run('phone apps are shown per day and for the week, and names cannot run code', { init: app }, async (t, p) => {
  assert.match(await t.card('Time').textContent(), /1 h 57 min on your phone in total/); assert.equal(await p.locator('#bad').count(), 0); await t.act('time'); await t.act('range', 7); assert.match(await p.textContent('#daySheet'), /Instagram1 h 42 min/);
  await t.close(); await p.evaluate(() => { window.app.access = false; window.plRemindersChanged() }); await t.act('usage'); assert.equal(await p.evaluate(() => window.app.usage), 1);
});
run('an app without the new functions, or with a broken answer, does not break Today', { init: () => { window.PLNative = { usageDays: () => 'oops', setReminders() { throw new Error('no') } } } }, async (t, p) => { await t.act('drink', 250); assert.match(await big(p), /^250 ml/); assert.match(await t.card('Time').textContent(), /newer version/) });

/* ---------- names, data and layout ---------- */
run('names typed by the user are shown as plain text', {}, async (t, p) => {
  const evil = '"><img src=x onerror=boom()>'; await t.act('plan'); await t.act('planday', 2); await p.fill('#dyRoutine input', evil.slice(0, 30)); await p.press('#dyRoutine input', 'Enter'); await t.close(); assert.equal(await title(p), evil.slice(0, 30)); await t.act('gym'); await p.fill('#dyEx', evil); await p.press('#dyEx', 'Enter'); await save(t, p, '20', '5'); await t.close(); await t.act('time'); await p.fill('#dyAct input', evil); await p.press('#dyAct input', 'Enter'); await t.close();
  assert.equal(await p.locator('#dayBody img').count(), 0); assert.match(await t.card('Gym').textContent(), /<img src=x/); await t.card('Gym').locator('[data-dy=ex]').click(); assert.equal(await p.textContent('#daySheet .cv-h'), evil);
});
test('books, stories and answers from stage 2 survive the update', async () => { const t = await phone(env); try {
  const p = await t.ctx.newPage(); await t.page.close(); await p.goto(env.url + '/blank');
  await p.evaluate(async () => { const N = ['books', 'files', 'stories', 'answers']; await new Promise(r => { const d = indexedDB.deleteDatabase('paperlight'); d.onsuccess = d.onerror = r }); await new Promise((res, rej) => { const q = indexedDB.open('paperlight', 3); q.onupgradeneeded = () => { for (const n of N) q.result.createObjectStore(n, { keyPath: 'id' }) }; q.onsuccess = () => { const x = q.result.transaction(N, 'readwrite'); for (const n of N) x.objectStore(n).put({ id: 'old', bookId: 'old', title: 'Old book', pages: 12, added: 1, q: 'Why?' }); x.oncomplete = () => { q.result.close(); res() } }; q.onerror = rej }) });
  await p.goto(env.url + '/'); await p.evaluate(() => window.PLDaily.loaded); await p.click('#nav [data-view=day]'); await p.click('[data-dy=drink]'); await p.waitForTimeout(100); await p.reload(); await p.evaluate(() => window.PLDaily.loaded);
  assert.deepEqual(await p.evaluate(async () => { const o = []; for (const n of ['books', 'files', 'stories', 'answers', 'days']) o.push((await window.PL.DB.all(n)).length); return o }), [1, 1, 1, 1, 1]) } finally { await t.done() } });
run('Back goes from an exercise to the list, then closes the sheet, then goes home', {}, async (t, p) => {
  const back = () => p.evaluate(() => window.plBack()); await t.act('gym'); await t.act('addex', 'Squat'); await t.act('target'); await back(); assert.equal(await p.textContent('#daySheet .cv-h'), 'Squat'); await back(); assert.equal(await p.textContent('#daySheet .cv-h'), 'Gym'); await back(); assert.equal(await p.locator('.sheetp.on').count(), 0); await back(); assert.equal(await p.isVisible('#v-home'), true); assert.equal(await back(), false);
});
const SHEETS = ['water', 'gym', 'ex', 'skinedit', 'body', 'time', 'addtime'];
for (const size of [{ width: 320, height: 568 }, { width: 412, height: 915 }, { width: 915, height: 412 }]) run(`Today and its sheets fit a ${size.width} by ${size.height} screen, with buttons big enough to tap`, { size, init: app }, async (t, p) => {
  const check = async (root, name) => { const r = await p.evaluate(s => { const b = document.querySelector(s); return { wide: Math.max(document.documentElement.scrollWidth - innerWidth, b.scrollWidth - b.clientWidth), small: [...b.querySelectorAll('button:not(.tg),select,input:not([type=file])')].map(e => { const q = e.getBoundingClientRect(); return [e.textContent || e.id, q.width, q.height] }).filter(([, w, h]) => h < 40 || w < 36) } }, root); assert.ok(r.wide <= 0, `${name} is ${r.wide} too wide`); assert.deepEqual(r.small, [], name) };
  await t.act('gym'); await t.act('addex', 'Incline dumbbell press'); await save(t, p, '102.5', '12'); await t.act('target'); await check('#daySheet .sbody', 'target'); await p.click('#dyTarget .btn'); await t.close(); await t.act('plan'); await check('#daySheet .sbody', 'plan'); await t.act('planday', 2); await t.act('newroutine', 'Upper body'); await t.act('exin', 'Incline dumbbell press'); await t.act('exin', 'Romanian deadlift'); await check('#daySheet .sbody', 'planday'); await t.close(); await t.act('drink', 250); await t.act('start', 'Building'); await check('#dayBody', 'Today');
  for (const s of SHEETS) { await p.locator(`#dayBody [data-dy=${s}]`).first().click(); if (s === 'water') await t.act('rem'); if (s === 'skinedit') await t.act('rem', 'am'); await p.waitForTimeout(400); await check('#daySheet .sbody', s); const b = await p.locator('#daySheet').boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= size.height + 1, s); await t.close() }
});
for (const colorScheme of ['light', 'dark']) run(`text on Today can be read in the ${colorScheme} look, on dry and wet paper`, { opts: { colorScheme }, init: app }, async (t, p) => {
  const low = () => p.evaluate(() => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = v => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data] }, lum = v => { const [r, g, b] = v.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }, out = [], wet = rgb(getComputedStyle(document.querySelector('.dy-water .fill')).backgroundColor);
    for (const e of document.querySelectorAll('#dayBody *,#daySheet.on *')) { if (!e.offsetParent || e.closest('[disabled]') || ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue; let b = e, bg; while (b && (bg = rgb(getComputedStyle(b).backgroundColor))[3] < 255) b = b.parentElement; const f = rgb(getComputedStyle(e).color); for (const g of [bg, ...(b && b.matches('.dy-water,body') && e.closest('.dy-water,.gl') ? [wet] : [])]) { const [x, y] = [lum(f), lum(g)].sort((m, n) => n - m), r = (x + .05) / (y + .05); if (r < 4.5) out.push([e.textContent.slice(0, 20), r.toFixed(2)]) } } return out });
  await t.act('drink', 250); await t.act('skin'); await t.act('start', 'Building'); assert.deepEqual(await low(), []); await t.act('plan'); await t.act('planday', 2); await t.act('newroutine', 'Push'); await t.act('exin', 'Squat'); assert.deepEqual(await low(), [], 'planday'); await t.close(); await t.act('ex', 'Squat'); await save(t, p, '50', '8'); await t.act('target'); await p.click('#dyTarget .btn'); assert.deepEqual(await low(), [], 'ex'); await t.close(); assert.deepEqual(await low(), [], 'Today with a plan'); for (const s of ['water', 'gym', 'body', 'time']) { await t.act(s); await p.waitForTimeout(400); assert.deepEqual(await low(), [], s); await t.close() }
});
run('Today works with the keyboard and keeps its place', {}, async (t, p) => { await p.focus('[data-dy=drink]'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); assert.match(await big(p), /^500 ml/); assert.equal(await p.evaluate(() => document.activeElement.dataset.dy), 'drink') });
