/* Settings for daily app time limits. Works only inside the Android app, which provides window.PLLimits. */
(() => {
  const phone = window.PLLimits;
  const slot = document.getElementById('limitsSlot');
  if (!phone || !slot) return;

  const TIMES = [0, 15, 30, 45, 60, 90, 120, 180, 240, 300, 360];
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const time = m => m === 0 ? 'No limit' : [m >= 60 && `${Math.floor(m / 60)} h`, m % 60 && `${m % 60} min`].filter(Boolean).join(' ');
  const row = (title, note, control) =>
    el('div', { className: 'sw' }, el('span', {}, title, note ? el('small', { textContent: note }) : ''), control || '');
  const button = (label, onclick, ghost) => el('button', { className: 'btn' + (ghost ? ' ghost' : ''), textContent: label, onclick });

  document.head.append(el('style', { textContent: `
#limitsSlot .btn{height:auto;min-height:44px;padding:8px 16px;flex:none}
#limitsSlot h2.sec:first-child{margin-top:0}
#limitsSlot:not(:empty)+.note{margin-top:32px!important}
#limitsSlot .acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
#limitsSlot p{margin:0 0 10px}
#limitsSlot .sel{height:44px;flex:none}
#limitsSlot details{margin-top:12px;font-size:14px;color:var(--mute)}
#limitsSlot summary{cursor:pointer;min-height:32px}` }));

  /* Google Play requires this explanation before usage access is requested. */
  function askToAgree() {
    const close = () => modal.remove();
    const modal = el('div', { className: 'modal' },
      el('div', { className: 'mb', role: 'dialog', ariaModal: 'true', ariaLabel: 'Allow Paperlight to limit apps' },
        el('p', {}, el('b', { textContent: 'Allow Paperlight to limit apps?' })),
        el('p', { textContent: 'Paperlight asks Android how long each social app was open today, and covers an app with a full screen message when the time you set is used up.' }),
        el('p', { textContent: 'It sees which apps were open and when, never what you do in them. This stays on your phone.' }),
        el('div', { className: 'ma' }, button('Not now', close, true), button('Agree', () => { phone.agree(true); close(); paint(); }))));
    modal.id = 'limitsAgree';
    document.body.append(modal);
    modal.querySelector('.btn:last-child').focus();
  }

  function setup(s) {
    if (!s.agreed) return el('div', { className: 'box' },
      el('p', { textContent: 'Choose how long you want to use Instagram and other social apps each day. Paperlight closes them when the time is used up.' }),
      el('div', { className: 'acts' }, button('Set up app limits', askToAgree)));
    const step = (title, note, done, open) => row(title, note, done ? el('b', { textContent: 'Allowed' }) : button('Allow', open));
    return el('div', { className: 'box' },
      el('p', { textContent: 'Allow both in Android’s settings, then come back here.' }),
      step('Usage access', 'To see how long an app was open.', s.usage, () => phone.openUsageAccess()),
      step('Display over other apps', 'To cover an app when its time is used up.', s.overlay, () => phone.openOverlayAccess()),
      el('details', {},
        el('summary', { textContent: 'A switch is greyed out or says “Restricted setting”' }),
        el('p', { textContent: 'Android does this for apps installed outside the Play Store. Open App info, tap the ⋮ menu, choose Allow restricted settings, then try the switch again.' }),
        button('Open App info', () => phone.openAppInfo(), true)));
  }

  function apps(s) {
    if (!s.apps.length) return el('div', { className: 'box' }, el('p', { textContent: 'No social apps found on this phone.' }));
    return el('div', { className: 'box' }, ...s.apps.map(a => {
      const times = TIMES.includes(a.minutes) ? TIMES : [...TIMES, a.minutes].sort((x, y) => x - y);
      const pick = el('select', { className: 'sel', ariaLabel: `Daily time for ${a.name}` },
        ...times.map(m => el('option', { value: m, textContent: time(m), selected: m === a.minutes })));
      pick.onchange = () => { phone.setMinutes(a.app, Number(pick.value)); paint(); };
      return row(a.name, `${a.usedMinutes ? time(a.usedMinutes) : '0 min'} today`, pick);
    }), el('details', {},
      el('summary', { textContent: 'A limit didn’t work' }),
      el('p', { textContent: 'Some phones stop apps in the background to save battery. Open App info, then Battery, and choose Unrestricted or allow background activity.' }),
      button('Open App info', () => phone.openAppInfo(), true)));
  }

  function paint() {
    const s = JSON.parse(phone.state());
    slot.replaceChildren(el('h2', { className: 'sec', textContent: 'Daily app limits' }),
      s.agreed && s.usage && s.overlay ? apps(s) : setup(s));
  }

  const back = window.plBack;
  window.plBack = () => {
    const modal = document.getElementById('limitsAgree');
    if (!modal) return back();
    modal.remove();
    return true;
  };
  window.plLimitsChanged = () => { if (!slot.contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') paint(); };
  document.getElementById('nav').addEventListener('click', e => { if (e.target.closest('[data-view=more]')) paint(); });
  paint();
})();
