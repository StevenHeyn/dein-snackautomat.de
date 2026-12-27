/* Mikro-Animationen: ein Baustein für alle Seiten. Einstellungen je Seite stehen am Dateiende.
   Ohne JavaScript und bei „Bewegung reduzieren“ bleibt jede Seite unverändert bedienbar. */
(() => {
  if (globalThis.mikro) return;
  globalThis.mikro = (o = {}) => {
    if (globalThis.mikro.an || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    globalThis.mikro.an = true;
    const D = document, R = D.documentElement, maus = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const alle = s => s ? [...D.querySelectorAll(s)] : [], nah = (e, s) => s && e.target instanceof Element ? e.target.closest(s) : null;
    const feder = 'cubic-bezier(.34,1.56,.64,1)', weich = 'cubic-bezier(.22,1,.36,1)';

    const css = D.createElement('style');
    css.textContent = `
[data-mk-magnet]{transition:translate .35s ${feder}}
[data-mk-kipp]{transition:rotate .45s ${weich}}
[data-mk-pille]{position:relative;isolation:isolate}
[data-mk-pille]::before{content:"";position:absolute;z-index:0;left:0;top:0;width:var(--mk-w);height:var(--mk-h);translate:var(--mk-x) var(--mk-y);border-radius:var(--mk-r);background:var(--mk-f);pointer-events:none}
[data-mk-pille=an]::before{transition:translate .38s ${weich},width .38s ${weich},height .38s ${weich}}
[data-mk-pille] [data-mk-tab]{position:relative;z-index:1}
[data-mk-pille] [data-mk-tab=an]{background:transparent!important}
[data-mk-lauf]{position:relative;overflow:hidden}
[data-mk-lauf]::after{content:"";position:absolute;left:0;bottom:0;height:4px;width:40%;background:currentColor;opacity:.75;animation:mk-lauf 1.1s ease-in-out infinite}
@keyframes mk-lauf{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
[data-mk-halten]{position:relative;overflow:hidden;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
[data-mk-halten]::after{content:"";position:absolute;inset:0;background:currentColor;opacity:.28;transform:scaleX(0);transform-origin:left;transition:transform .2s;pointer-events:none}
[data-mk-halten=drueckt]::after{transform:scaleX(1);transition:transform .7s linear}
img[data-mk-laden]{background:linear-gradient(100deg,#8882 30%,#8885 50%,#8882 70%) 0 0/250% 100%;animation:mk-laden 1.2s linear infinite}
@keyframes mk-laden{from{background-position:120% 0}to{background-position:-60% 0}}
[data-mk-suche]{max-width:min(100%,19rem);transition:max-width .4s ${weich}}
[data-mk-suche]:focus,[data-mk-suche]:not(:placeholder-shown){max-width:100%}`;
    D.head.append(css);

    /* 1 Schalter: kurzes Stauchen beim Umschalten */
    const stauch = el => el.animate([{ scale: '1' }, { scale: '1.12 .84' }, { scale: '.95 1.07' }, { scale: '1' }], { duration: 300, easing: 'ease-out' });
    D.addEventListener('change', e => { const i = e.target; if (i.matches?.('input[type=checkbox],input[type=radio]')) stauch(i.offsetWidth > 4 && getComputedStyle(i).opacity !== '0' ? i : i.nextElementSibling || i); });

    /* 2 Halten zum Bestätigen, nur für Löschaktionen. Tastatur und Screenreader bekommen eine Rückfrage. */
    let uhr, zeiger = 0; const frei = new WeakSet(), los = () => { clearTimeout(uhr); alle('[data-mk-halten=drueckt]').forEach(b => b.dataset.mkHalten = ''); };
    if (o.halten) {
      D.addEventListener('pointerdown', e => { const b = nah(e, o.halten); if (!b || b.disabled || e.button) return; zeiger = performance.now(); b.dataset.mkHalten = 'drueckt'; uhr = setTimeout(() => { los(); frei.add(b); b.click(); }, 700); });
      for (const t of ['pointerup', 'pointercancel']) D.addEventListener(t, e => { if (nah(e, o.halten)) zeiger = performance.now(); los(); });
      D.addEventListener('pointerout', e => { const b = nah(e, o.halten); if (b && !b.contains(e.relatedTarget)) los(); });
      addEventListener('contextmenu', e => { if (nah(e, o.halten)) e.preventDefault(); });
      addEventListener('click', e => {
        const b = nah(e, o.halten); if (!b) return;
        if (frei.delete(b)) return;
        if (performance.now() - zeiger > 1500 && confirm(o.haltenFrage || 'Wirklich löschen?')) return;
        e.preventDefault(); e.stopImmediatePropagation();
      }, true);
    }

    /* 3 Magnetische Hauptbuttons und 9 Neigung nach Mausgeschwindigkeit, nur mit Maus */
    if (maus) {
      let m, k, x0 = 0, t0 = 0, ruhe;
      const magLos = () => { if (m) m.style.translate = ''; m = null; }, kippLos = () => { if (k) k.style.rotate = ''; k = null; };
      D.addEventListener('pointermove', e => {
        const b = nah(e, o.magnet);
        if (b !== m) magLos();
        if (b && !b.disabled && b.offsetWidth < 380) {
          m = b; b.dataset.mkMagnet = ''; const r = b.getBoundingClientRect(), [tx = 0, ty = 0] = (b.style.translate || '0 0').split(' ').map(parseFloat);
          const g = (v, max) => Math.max(-max, Math.min(max, v * .2)).toFixed(1); b.style.translate = `${g(e.clientX - (r.x - tx + r.width / 2), 8)}px ${g(e.clientY - (r.y - ty + r.height / 2), 5)}px`;
        }
        const c = nah(e, o.kippen), dt = Math.max(1, e.timeStamp - t0), v = (e.clientX - x0) / dt; x0 = e.clientX; t0 = e.timeStamp;
        if (c !== k) kippLos();
        if (c && dt < 100) { k = c; c.dataset.mkKipp = ''; c.style.rotate = `${Math.max(-1.6, Math.min(1.6, v * .9)).toFixed(2)}deg`; clearTimeout(ruhe); ruhe = setTimeout(() => { c.style.rotate = ''; }, 90); }
      }, { passive: true });
      R.addEventListener('pointerleave', () => { magLos(); kippLos(); });
    }

    /* 4 Gleitende Pille unter dem aktiven Reiter */
    const pillen = new WeakSet(), setz = () => {
      for (const p of o.pillen || []) for (const box of alle(p.box)) {
        if (!pillen.has(box)) { pillen.add(box); ro?.observe(box); }
        const tabs = [...box.querySelectorAll(p.tab)], an = tabs.find(t => t.matches(p.an));
        if (!an || !an.offsetWidth) { delete box.dataset.mkPille; tabs.forEach(t => delete t.dataset.mkTab); continue; }
        const s = box.style, neu = !box.dataset.mkPille;
        s.setProperty('--mk-x', an.offsetLeft + 'px'); s.setProperty('--mk-y', an.offsetTop + 'px'); s.setProperty('--mk-w', an.offsetWidth + 'px'); s.setProperty('--mk-h', an.offsetHeight + 'px');
        s.setProperty('--mk-r', getComputedStyle(an).borderRadius); s.setProperty('--mk-f', p.farbe);
        if (neu) { box.dataset.mkPille = 'neu'; requestAnimationFrame(() => { if (box.dataset.mkPille) box.dataset.mkPille = 'an'; }); if (getComputedStyle(box).position === 'static') box.style.position = 'relative'; }
        tabs.forEach(t => t.dataset.mkTab = t === an ? 'an' : '');
      }
    };
    const ro = globalThis.ResizeObserver && new ResizeObserver(() => plan());

    /* 5 Bilder: Platzhalter bis zum Laden, dann weich übergeben */
    const bilder = () => { for (const i of alle('img[loading=lazy]:not([data-mk-bild])')) { i.dataset.mkBild = ''; if (!i.complete) i.dataset.mkLaden = ''; } };
    const fertig = e => { const i = e.target; if (i.tagName !== 'IMG' || !('mkLaden' in i.dataset)) return; delete i.dataset.mkLaden; if (e.type === 'load') i.animate([{ opacity: .15 }, { opacity: getComputedStyle(i).opacity }], { duration: 350, easing: 'ease-out' }); };
    D.addEventListener('load', fertig, true); D.addEventListener('error', fertig, true);

    /* 6 Button wird zur Fortschrittsanzeige, solange die Seite ihn nach dem Absenden sperrt */
    let letzter, wann = 0; const merk = b => { if (b) { letzter = b; wann = performance.now(); } };
    D.addEventListener('click', e => merk(nah(e, o.fortschritt)), true);
    D.addEventListener('submit', e => { const b = e.submitter || e.target.querySelector('[type=submit],button:not([type])'); if (b?.matches(o.fortschritt || '_')) merk(b); }, true);
    const lauf = () => {
      if (letzter?.isConnected && letzter.disabled && performance.now() - wann < 800 && !('mkLauf' in letzter.dataset)) { const b = letzter; b.dataset.mkLauf = ''; b.setAttribute('aria-busy', 'true'); setTimeout(() => stopp(b), 20000); }
      alle('[data-mk-lauf]').forEach(b => { if (!b.disabled) stopp(b); });
    }, stopp = b => { delete b.dataset.mkLauf; b.removeAttribute('aria-busy'); };

    /* 7 Menüs und Fenster wachsen aus dem Knopf, der sie öffnet */
    let von = null; const offen = new WeakMap();
    addEventListener('click', e => { const a = e.target instanceof Element && e.target.closest('button,summary,a'); if (a) { const r = a.getBoundingClientRect(); von = [r.x + r.width / 2, r.y + r.height / 2]; } }, true);
    const menues = still => { for (const m of alle(o.menues)) { const da = m.checkVisibility ? m.checkVisibility() : m.getClientRects().length > 0; if (da && !offen.get(m) && !still && von) { const r = m.getBoundingClientRect(), g = `${Math.round(von[0] - r.x)}px ${Math.round(von[1] - r.y)}px`; m.animate([{ opacity: 0, scale: '.9', transformOrigin: g }, { opacity: 1, scale: '1', transformOrigin: g }], { duration: 240, easing: weich }); } offen.set(m, da); } };

    /* 8 Suchfeld wächst beim Hineintippen */
    const suchen = () => alle(o.suche).forEach(s => { if (!('mkSuche' in s.dataset)) s.dataset.mkSuche = ''; });
    const halter = () => alle(o.halten).forEach(b => { if (!('mkHalten' in b.dataset)) { b.dataset.mkHalten = ''; b.title = 'Zum Bestätigen gedrückt halten'; if (o.haltenText) b.textContent = o.haltenText; } });

    let wartet = false; const plan = () => { if (wartet) return; wartet = true; requestAnimationFrame(() => { wartet = false; setz(); bilder(); lauf(); menues(); suchen(); halter(); }); };
    menues(true); plan();
    new MutationObserver(plan).observe(D.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'open', 'hidden', 'disabled', 'aria-pressed', 'aria-current'] });
    D.fonts?.ready.then(plan);
  };
})();

mikro({
  magnet: '.btn.primary,.hero .btn,.hero .button:not(.alt):not(.secondary),.cta .btn,.nav-cta',
  kippen: '.path-card,.card,.item,.tool-card,.reference',
  pillen: [
    { box: '.tabs:has(>[data-tab])', tab: ':scope > button', an: '.active', farbe: '#efb679' },
    { box: '.filters', tab: ':scope > .filter', an: '.active', farbe: 'linear-gradient(100deg,#deaa77,#a86342)' },
    { box: '.view-switch', tab: ':scope > button', an: '[aria-pressed=true]', farbe: 'var(--gold)' },
    { box: '#groups', tab: ':scope > button', an: '.on', farbe: '#e8ae79' }
  ],
  halten: '#clear', haltenText: 'Warenkorb leeren (gedrückt halten)', haltenFrage: 'Den ganzen Warenkorb leeren?',
  fortschritt: '#checkout,#absenden,#auth-submit,#submit,#save-profile,#newsletter-subscribe,#newsletter-cancel,#project-next,form button[type=submit]',
  menues: '.mobile-menu .links,.snack-privacy section',
  suche: '#spare-search,input[type=search]'
});
