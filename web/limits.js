/* Settings for app time limits and the reel counter. Works only inside the Android app, which provides window.PLLimits. */
(() => {
  const phone = window.PLLimits;
  const slot = document.getElementById('limitsSlot');
  if (!phone || !slot) return;

  const TIMES = [0, 15, 30, 45, 60, 90, 120, 180, 240];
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
#limitsSlot .count{font:600 44px/1 Literata,Georgia,serif;margin:0 0 4px}
#limitsSlot .bar{margin:10px 0 4px}
#limitsSlot input[type=number]{width:84px;height:44px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg);padding:0 10px;font-size:16px;text-align:right;flex:none}
#limitsSlot .sel{height:44px;flex:none}
#limitsSlot details{margin-top:12px;font-size:14px;color:var(--mute)}
#limitsSlot summary{cursor:pointer;min-height:32px}` }));

  /* Google Play requires this explanation, on its own, before the accessibility permission is requested. */
  function askToAgree() {
    const close = () => modal.remove();
    const modal = el('div', { className: 'modal' },
      el('div', { className: 'mb', role: 'dialog', ariaModal: 'true', ariaLabel: 'Allow Paperlight to limit apps' },
        el('p', {}, el('b', { textContent: 'Allow Paperlight to limit apps?' })),
        el('p', { textContent: 'Paperlight uses Android’s accessibility permission to see when a social app you limit is open, notice when you scroll to a new reel in Instagram, show the reel counter, and close reels or the app at your limit.' }),
        el('p', { textContent: 'It saves only your limits, today’s numbers and the names of the lists you scroll in Instagram. They stay on this phone. It never saves messages, videos or anything else on your screen.' }),
        el('div', { className: 'ma' },
          button('Not now', close, true),
          button('Agree', () => { phone.agree(true); close(); paint(); phone.openPermission(); }))));
    modal.id = 'limitsAgree';
    document.body.append(modal);
    modal.querySelector('.btn:last-child').focus();
  }

  function setup(s) {
    const box = el('div', { className: 'box' },
      el('p', { textContent: s.agreed
        ? 'One step left: in Accessibility, open Paperlight app limits and switch it on.'
        : 'Set a daily time for Instagram and other social apps, and a number of reels. Paperlight counts them and stops you there.' }),
      el('div', { className: 'acts' }, button(s.agreed ? 'Open Accessibility' : 'Set up app limits', s.agreed ? () => phone.openPermission() : askToAgree)));
    if (s.agreed) box.append(el('details', {},
      el('summary', { textContent: 'The switch is greyed out' }),
      el('p', { textContent: 'Android does this for apps installed outside the Play Store. Open App info, tap the ⋮ menu, choose Allow restricted settings, then come back and try the switch again.' }),
      button('Open App info', () => phone.openAppInfo(), true)));
    return [box];
  }

  function reels(s) {
    const box = el('div', { className: 'box' });
    if (s.countReels) {
      box.append(el('p', { className: 'count', textContent: s.reels }),
        el('div', { className: 'note', textContent: s.reelLimit ? `reels today, of ${s.reelLimit}` : 'reels today' }));
      if (s.reelLimit) {
        const fill = el('i');
        fill.style.width = Math.min(100, s.reels / s.reelLimit * 100) + '%';
        box.append(el('div', { className: 'bar' }, fill));
      }
      if (s.reelsStopped) box.append(row('Stopped for today', 'You chose no more reels today.',
        button('Undo', () => { phone.allowReelsToday(); paint(); }, true)));
      const limit = el('input', { type: 'number', min: 0, max: 9999, inputMode: 'numeric', value: s.reelLimit || '', placeholder: 'None', ariaLabel: 'Reels a day' });
      limit.onchange = () => { phone.setReelLimit(Math.max(0, Math.min(9999, parseInt(limit.value, 10) || 0))); paint(); };
      box.append(row('Reels a day', 'Reels close when you reach this number.', limit));
    }
    box.append(row('Count Instagram reels', 'Shows a small counter while you scroll reels.',
      el('button', { className: 'tg', role: 'switch', ariaChecked: String(s.countReels), ariaLabel: 'Count Instagram reels',
        onclick: () => { phone.setCountReels(!s.countReels); paint(); } })));
    if (s.countReels) box.append(el('details', {},
      el('summary', { textContent: s.lastReelAt ? `Last reel counted ${new Date(s.lastReelAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : 'No reels counted yet' }),
      el('p', { textContent: 'If the counter doesn’t appear while you scroll reels, Instagram has probably changed its screens. Scroll a few reels, then share this report so it can be fixed. It has your phone model and the names of Instagram’s lists, not what you watched.' }),
      button('Share report', () => phone.shareReport(), true)));
    return box;
  }

  function apps(s) {
    if (!s.apps.length) return el('div', { className: 'box' }, el('p', { textContent: 'No social apps found on this phone.' }));
    return el('div', { className: 'box' }, ...s.apps.map(a => {
      const times = TIMES.includes(a.minutes) ? TIMES : [...TIMES, a.minutes].sort((x, y) => x - y);
      const pick = el('select', { className: 'sel', ariaLabel: `Daily time for ${a.name}` },
        ...times.map(m => el('option', { value: m, textContent: time(m), selected: m === a.minutes })));
      pick.onchange = () => { phone.setMinutes(a.app, Number(pick.value)); paint(); };
      return row(a.name, a.minutes ? `${a.usedMinutes} min used today` : '', pick);
    }));
  }

  function paint() {
    const s = JSON.parse(phone.state());
    const title = text => el('h2', { className: 'sec', textContent: text });
    slot.replaceChildren(...(s.agreed && s.on
      ? [title('Reels'), reels(s), title('Time a day'), apps(s),
        el('p', { className: 'note' }, 'To switch all of this off, turn off Paperlight app limits in Accessibility. ',
          el('button', { textContent: 'Open Accessibility', onclick: () => phone.openPermission(), style: 'color:var(--acc);font-weight:600' }))]
      : [title('App limits'), ...setup(s)]));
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
