/* The limits screen, with a stand-in for the Android side (window.PLLimits). */
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start } = require('./helpers.cjs');
let env; before(async () => { env = await start() }); after(() => env.stop());

async function open(state, android = true) {
  const page = await env.browser.newPage({ viewport: { width: 393, height: 852 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  if (android) await page.addInitScript(state => {
    window.S = { agreed: true, usage: true, overlay: true,
      apps: [{ app: 'insta', name: 'Instagram', minutes: 45, usedMinutes: 72 }, { app: 'yt', name: 'YouTube', minutes: 0, usedMinutes: 0 }], ...state };
    window.opened = [];
    window.PLLimits = { state: () => JSON.stringify(S), agree: v => { S.agreed = v }, openUsageAccess: () => opened.push('usage'), openOverlayAccess: () => opened.push('overlay'),
      openAppInfo: () => opened.push('info'), setMinutes: (app, m) => { S.apps.find(a => a.app === app).minutes = m } };
  }, state);
  await page.goto(env.url);
  await page.click('[data-view=more]');
  return { page, slot: page.locator('#limitsSlot'), S: () => page.evaluate(() => ({ ...S, opened })), done: async () => { assert.deepEqual(errors, []); await page.close() } };
}

test('nothing is shown outside the Android app', async () => {
  const t = await open({}, false); assert.equal(await t.slot.innerText(), ''); await t.done();
});
test('nothing is allowed without agreeing, and Back closes the question', async () => {
  const t = await open({ agreed: false, usage: false, overlay: false });
  await t.page.click('text=Set up app limits'); await t.page.click('text=Not now'); assert.equal((await t.S()).agreed, false);
  await t.page.click('text=Set up app limits');
  assert.equal(await t.page.evaluate(() => plBack()), true); assert.equal(await t.page.locator('#limitsAgree').count(), 0);
  assert.equal(await t.slot.getByText('Usage access').count(), 0); await t.done();
});
test('setup asks for each permission and ends at the limits', async () => {
  const t = await open({ agreed: false, usage: false, overlay: false }), allow = t.slot.getByRole('button', { name: 'Allow', exact: true });
  await t.page.click('text=Set up app limits'); await t.page.click('#limitsAgree >> text=Agree');
  await allow.nth(0).click(); await allow.nth(1).click(); assert.deepEqual((await t.S()).opened, ['usage', 'overlay']);
  await t.page.evaluate(() => { S.usage = true; plLimitsChanged() }); assert.equal(await allow.count(), 1); assert.match(await t.slot.innerText(), /Allowed/);
  await t.page.evaluate(() => { S.overlay = true; plLimitsChanged() }); assert.match(await t.slot.innerText(), /1 h 12 min today/); await t.done();
});
test('a time limit is saved, and can be removed', async () => {
  const t = await open({}), pick = t.page.getByLabel('Daily time for YouTube');
  await pick.selectOption('120'); assert.equal((await t.S()).apps[1].minutes, 120); assert.equal(await pick.inputValue(), '120');
  await pick.selectOption('0'); assert.equal((await t.S()).apps[1].minutes, 0); await t.done();
});
