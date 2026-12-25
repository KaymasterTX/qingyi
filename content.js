/* Passive selection detection. A request is sent only after an explicit click. */
(() => {
  'use strict';
  if (globalThis.__qtSelectionLoaded) return;
  globalThis.__qtSelectionLoaded = true;
  let settings = QT.DEFAULTS, controller, host, shadow, trigger, card, anchor;
  let timer, generation = 0, panelOpen = false, downInside = false, cardObserver;
  let selecting = false;
  let pointer = { x: 0, y: 0 };
  const editable = target => target?.isContentEditable || target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]');
  const within = event => host && event.composedPath().includes(host);
  function ensureHost() {
    if (host?.isConnected) return;
    host = document.createElement('div');
    host.dataset.qtOverlay = '';
    host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;display:block!important;color-scheme:light!important;';
    shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style'); style.textContent = ':host{all:initial}.trigger{all:initial;box-sizing:border-box;position:fixed;width:30px;height:30px;display:grid;place-items:center;border-radius:10px;background:#267455;color:white;border:1px solid #ffffffd9;box-shadow:0 3px 12px #163e3433;font:600 14px/1 "Microsoft YaHei",sans-serif;cursor:pointer;pointer-events:auto;user-select:none}.trigger:hover{background:#185d40;transform:translateY(-1px)}.trigger:focus-visible{outline:2px solid #489c77;outline-offset:3px}';
    trigger = document.createElement('button'); trigger.type = 'button'; trigger.className = 'trigger'; trigger.textContent = '译'; trigger.title = '翻译所选文字'; trigger.setAttribute('aria-label', '翻译所选文字'); trigger.hidden = true;
    trigger.style.display = 'none';
    // Preserve the page's selection when clicking our button. No page event is cancelled.
    trigger.addEventListener('pointerdown', event => event.preventDefault());
    trigger.addEventListener('click', () => {
      clearTimeout(timer);
      // The visible hint may predate the final selectionchange. Always read the
      // live range at activation; never translate an intermediate drag snapshot.
      const current = readSelection();
      if (!current) { hide(); return; }
      anchor = current.anchor;
      showTranslation(current.text);
    });
    shadow.append(style, trigger); document.documentElement.append(host);
  }
  function hide() {
    clearTimeout(timer);
    generation++; panelOpen = false;
    cardObserver?.disconnect(); cardObserver = null;
    if (trigger) trigger.style.display = 'none';
    if (card) { card.stop(); card.element.remove(); card = null; }
    if (host) { host.remove(); host = null; shadow = null; trigger = null; }
  }
  function bounds() { return { width: document.documentElement.clientWidth || innerWidth, height: innerHeight }; }
  function position(element, width, height) {
    const viewport = bounds(), gap = 9, pad = 10;
    const a = anchor || { left: pointer.x, right: pointer.x, top: pointer.y, bottom: pointer.y };
    const left = Math.max(pad, Math.min(a.right + 2, viewport.width - width - pad));
    let top = a.bottom + gap;
    if (top + height > viewport.height - pad) top = Math.max(pad, a.top - height - gap);
    element.style.left = left + 'px'; element.style.top = top + 'px';
  }
  function reposition() {
    if (!card) return;
    const width = Math.min(settings.panelWidth, bounds().width - 20);
    card.setWidth(settings.panelWidth); card.element.style.maxWidth = Math.max(100, bounds().width - 20) + 'px';
    card.element.style.setProperty('--qt-max-height', Math.max(80, Math.min(440, bounds().height - 95)) + 'px');
    position(card.element, width, Math.min(card.element.getBoundingClientRect().height, bounds().height - 20));
  }
  function readSelection() {
    const selected = window.getSelection();
    const text = QT.normalizeText(selected?.toString());
    if (!text || text.length > 2000 || !selected.rangeCount || editable(selected.anchorNode?.parentElement) || editable(document.activeElement)) return null;
    const range = selected.getRangeAt(0), rects = range.getClientRects();
    if (!rects.length) return null;
    const rect = rects[rects.length - 1];
    if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) return null;
    return { text, anchor: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } };
  }
  function inspectSelection() {
    if (!settings.enabled || panelOpen || selecting) return;
    const current = readSelection();
    if (!current) { hide(); return; }
    anchor = current.anchor;
    ensureHost(); trigger.style.display = 'grid'; trigger.hidden = false;
    position(trigger, 30, 30);
  }
  function scheduleSelection(delay = 80) { clearTimeout(timer); timer = setTimeout(inspectSelection, delay); }
  async function showTranslation(text) {
    text = QT.normalizeText(text);
    if (!settings.enabled || !text || text.length > 2000) return;
    const requestGeneration = ++generation; panelOpen = true;
    ensureHost(); trigger.style.display = 'none';
    if (!card) {
      card = QTCard.create({ onClose: hide, onDisable: () => QT.updateSettings({ enabled: false }), onFontChange: size => QT.updateSettings({ fontSize: size }), warmupMs: () => settings.warmupMs });
      card.element.style.cssText += 'position:fixed;pointer-events:auto;';
      shadow.append(card.element);
      cardObserver = new ResizeObserver(reposition);
      cardObserver.observe(card.element);
    }
    card.setFontSize(settings.fontSize); card.loading(text); reposition();
    try { const result = await QT.request('translate', { text }); if (requestGeneration === generation && card) { card.render(result); reposition(); } }
    catch (error) { if (requestGeneration === generation && card) { card.error(error.message, () => showTranslation(text)); reposition(); } }
  }
  function enable() {
    if (controller) return;
    controller = new AbortController(); const signal = controller.signal;
    document.addEventListener('pointerdown', event => {
      downInside = within(event);
      if (downInside) return;
      selecting = event.button === 0;
      pointer = { x: event.clientX, y: event.clientY };
      hide();
    }, { capture: true, passive: true, signal });
    document.addEventListener('pointerup', event => {
      selecting = false;
      if (downInside || within(event) || event.button !== 0 || editable(event.target)) return;
      pointer = { x: event.clientX, y: event.clientY }; scheduleSelection(0);
    }, { capture: true, passive: true, signal });
    document.addEventListener('pointercancel', () => { selecting = false; hide(); }, { capture: true, passive: true, signal });
    document.addEventListener('selectionchange', () => { if (!selecting && !downInside && !panelOpen) scheduleSelection(); }, { passive: true, signal });
    document.addEventListener('keyup', event => { if (event.key === 'Shift' || event.key.startsWith('Arrow')) scheduleSelection(0); }, { passive: true, signal });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); }, { passive: true, signal });
    document.addEventListener('scroll', event => { if (!within(event)) hide(); }, { capture: true, passive: true, signal });
    window.addEventListener('resize', hide, { passive: true, signal });
    window.addEventListener('blur', () => { selecting = false; if (!panelOpen) hide(); }, { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); }, { signal });
    window.addEventListener('pagehide', () => { hide(); QTOutput.reset(); }, { signal });
  }
  function apply(value) {
    const next = QT.sanitizeSettings(value);
    if (settings.warmupMs !== next.warmupMs) QTOutput.reset();
    settings = next;
    if (settings.enabled) enable();
    else { controller?.abort(); controller = null; selecting = false; downInside = false; hide(); QTOutput.reset(); }
    if (card) { card.setFontSize(settings.fontSize); reposition(); }
  }
  chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.settings) apply(changes.settings.newValue); });
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !message?.qt) return;
    if (message.type === 'get-pdf-source') {
      let url = document.contentType === 'application/pdf' ? location.href : null;
      if (!url) {
        for (const element of document.querySelectorAll('embed[type="application/pdf"],object[type="application/pdf"],iframe')) {
          try {
            const raw = element.getAttribute('src') || element.getAttribute('data');
            if (!raw?.trim()) continue;
            const candidate = new URL(raw, location.href);
            if (element.tagName === 'IFRAME' && !/\.pdf$/i.test(candidate.pathname) && !/^\/pdf\//.test(candidate.pathname)) continue;
            if (['http:', 'https:'].includes(candidate.protocol)) { url = candidate.href; break; }
          } catch (_) { /* Ignore missing or opaque embedded-document URLs. */ }
        }
      }
      reply({ url }); return;
    }
    if (message.type !== 'show-translation') return;
    if (!settings.enabled) { reply({ shown: false }); return; }
    // Native Chrome PDF embeds expose no usable DOM selection. Let the worker open its fallback window.
    if (document.contentType === 'application/pdf' || document.querySelector('embed[type="application/pdf"]')) { reply({ shown: false }); return; }
    showTranslation(message.text); reply({ shown: true });
  });
  QT.getSettings().then(apply).catch(() => { /* Extension reload: stay invisible until the page is refreshed. */ });
})();
