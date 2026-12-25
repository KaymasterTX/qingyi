/* global QT, QTCard */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let settings;
  let card;
  let requestNumber = 0;

  function empty(message = '输入单词或句子，点击翻译即可查看结果。') {
    const box = document.createElement('div');
    box.className = 'lookup-empty';
    const title = document.createElement('strong');
    title.textContent = '随手查一个词';
    const description = document.createElement('span');
    description.textContent = message;
    box.append(title, description);
    $('result').replaceChildren(box);
  }

  async function run(text) {
    text = QT.normalizeText(text);
    if (!text) return;
    const thisRequest = ++requestNumber;
    $('lookup-text').value = text;
    $('notice').textContent = '';
    if (!card) {
      card = QTCard.create({
        onClose: () => window.close(),
        warmupMs: () => settings.warmupMs,
        onDisable: async () => {
          await QT.updateSettings({ enabled: false });
          $('notice').textContent = '划词翻译已关闭。可从工具栏的轻译图标重新开启。';
        },
        onFontChange: async size => {
          settings = await QT.updateSettings({ fontSize: size });
          card.setFontSize(settings.fontSize);
        }
      });
      card.element.classList.add('lookup-card');
      $('result').replaceChildren(card.element);
    }
    card.setFontSize(settings.fontSize);
    card.setWidth(settings.panelWidth);
    card.loading(text);
    try {
      const result = await QT.request('translate', { text });
      if (thisRequest === requestNumber) card.render(result);
    } catch (error) {
      if (thisRequest === requestNumber) card.error(error.message || '翻译暂时不可用，请检查网络后重试。', () => run(text));
    }
  }

  $('close-window').addEventListener('click', () => window.close());
  window.addEventListener('pagehide', () => { card?.stop(); QTOutput.reset(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') window.close();
  });
  $('lookup-form').addEventListener('submit', event => {
    event.preventDefault();
    if (settings) run($('lookup-text').value);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) {
      QT.getSettings().then(current => {
        if (settings?.enabled && !current.enabled) { card?.stop(); QTOutput.reset(); }
        else if (settings?.warmupMs !== current.warmupMs) QTOutput.reset();
        settings = current;
        if (card) { card.setFontSize(current.fontSize); card.setWidth(current.panelWidth); }
      }).catch(error => { $('notice').textContent = error.message; });
    }
  });

  (async () => {
    try {
      settings = await QT.getSettings();
      const id = new URLSearchParams(location.search).get('id');
      if (id) {
        const key = `lookup:${id}`;
        const stored = await chrome.storage.session.get(key);
        const text = stored[key]?.text;
        if (text) { await run(text); return; }
        empty('这次选择已过期，请重新选词，或直接在上方输入。');
      } else {
        empty();
      }
    } catch (error) {
      empty('请重新加载插件后再试。');
      $('notice').textContent = error.message;
    }
  })();
})();
