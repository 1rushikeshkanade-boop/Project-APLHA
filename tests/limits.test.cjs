/* The limits screen, with a stand-in for the Android side (window.PLLimits). */
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start } = require('./helpers.cjs');
let env; before(async () => { env = await start() }); after(() => env.stop());

async function open(state, android = true) {
  const page = await env.browser.newPage({ viewport: { width: 393, height: 852 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  if (android) await page.addInitScript(state => {
    window.S = { agreed: true, on: true, countReels: true, reels: 14, reelLimit: 20, reelsStopped: false, lastReelAt: 0,
      apps: [{ app: 'insta', name: 'Instagram', minutes: 45, usedMinutes: 22 }, { app: 'yt', name: 'YouTube', minutes: 0, usedMinutes: 0 }], ...state };
    window.opened = [];
    window.PLLimits = { state: () => JSON.stringify(S), agree: v => { S.agreed = v }, openPermission: () => opened.push('permission'),
      openAppInfo: () => opened.push('info'), shareReport: () => opened.push('report'), setCountReels: v => { S.countReels = v },
      setReelLimit: n => { S.reelLimit = n }, setMinutes: (app, m) => { S.apps.find(a => a.app === app).minutes = m }, allowReelsToday: () => { S.reelsStopped = false } };
  }, state);
  await page.goto(env.url);
  await page.click('[data-view=more]');
  return { page, slot: page.locator('#limitsSlot'), S: () => page.evaluate(() => ({ ...S, opened })), done: async () => { assert.deepEqual(errors, []); await page.close() } };
}

test('nothing is shown outside the Android app', async () => {
  const t = await open({}, false); assert.equal(await t.slot.innerText(), ''); await t.done();
});
test('the permission is opened only after agreeing', async () => {
  const t = await open({ agreed: false, on: false });
  await t.page.click('text=Set up app limits'); await t.page.click('text=Not now');
  assert.deepEqual([(await t.S()).agreed, (await t.S()).opened], [false, []]);
  await t.page.click('text=Set up app limits');
  assert.equal(await t.page.evaluate(() => plBack()), true); assert.equal(await t.page.locator('#limitsAgree').count(), 0);
  await t.page.click('text=Set up app limits'); await t.page.click('#limitsAgree >> text=Agree');
  assert.deepEqual([(await t.S()).agreed, (await t.S()).opened], [true, ['permission']]);
  await t.page.evaluate(() => { S.on = true; plLimitsChanged() }); assert.match(await t.slot.innerText(), /reels today, of 20/); await t.done();
});
test('limits are saved', async () => {
  const t = await open({}), reels = t.page.getByLabel('Reels a day');
  await reels.fill('30'); await reels.press('Tab'); assert.equal((await t.S()).reelLimit, 30);
  await reels.fill(''); await reels.press('Tab'); assert.equal((await t.S()).reelLimit, 0);
  await reels.fill('-4'); await reels.press('Tab'); assert.equal((await t.S()).reelLimit, 0);
  await t.page.getByLabel('Daily time for YouTube').selectOption('60'); assert.equal((await t.S()).apps[1].minutes, 60);
  await t.page.getByLabel('Count Instagram reels').click(); assert.equal((await t.S()).countReels, false); await t.done();
});
test('stopping reels for the day can be undone', async () => {
  const t = await open({ reelsStopped: true }); await t.page.click('text=Undo');
  assert.equal((await t.S()).reelsStopped, false); await t.done();
});
