/* global QT, QTPDF */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let settings;
  let currentPdfSource = null;
  let pendingSaves = 0;
  const settingIds = ['enabled', 'font-size', 'panel-width', 'target-lang', 'provider', 'warmup-ms'];
  settingIds.forEach(id => { $(id).disabled = true; });

  function notify(message = '') { $('notice').textContent = message; }

  function paint(current) {
    settings = current;
    $('enabled').checked = current.enabled;
    $('usage-tip').textContent = current.enabled ? '已开启 · 选中文字后点击「译」查看结果' : '已关闭 · 网页中不显示任何按钮';
    document.querySelector('.power-panel').classList.toggle('is-off', !current.enabled);
    $('font-size').value = current.fontSize;
    $('font-output').textContent = `${current.fontSize} px`;
    $('panel-width').value = current.panelWidth;
    $('width-output').textContent = `${current.panelWidth} px`;
    $('target-lang').value = current.targetLang;
    $('provider').value = current.provider;
    $('warmup-ms').value = String(current.warmupMs);
  }

  async function save(patch) {
    pendingSaves += 1;
    $('enabled').disabled = true;
    try {
      paint(await QT.updateSettings(patch));
      notify();
    } catch (error) {
      if (settings) paint(settings);
      notify(`设置未保存：${error.message || '请重新打开插件后重试'}`);
    } finally {
      pendingSaves -= 1;
      $('enabled').disabled = pendingSaves > 0;
    }
  }

  $('enabled').addEventListener('change', () => save({ enabled: $('enabled').checked }));
  $('font-size').addEventListener('input', () => { $('font-output').textContent = `${$('font-size').value} px`; });
  $('panel-width').addEventListener('input', () => { $('width-output').textContent = `${$('panel-width').value} px`; });
  $('font-size').addEventListener('change', () => save({ fontSize: Number($('font-size').value) }));
  $('panel-width').addEventListener('change', () => save({ panelWidth: Number($('panel-width').value) }));
  $('target-lang').addEventListener('change', () => save({ targetLang: $('target-lang').value }));
  $('provider').addEventListener('change', () => save({ provider: $('provider').value }));
  $('warmup-ms').addEventListener('change', () => save({ warmupMs: Number($('warmup-ms').value) }));

  async function openPdfSource(url, button) {
    button.disabled = true;
    notify();
    try {
      const source = QTPDF.extractUrl(url) || QTPDF.parseUrl(url);
      await QT.request('open-pdf', { url: source.url });
      window.close();
    } catch (error) {
      notify(error.message || '无法打开 PDF，请检查链接后重试。');
    } finally {
      button.disabled = false;
    }
  }

  $('open-current-pdf').addEventListener('click', () => {
    if (currentPdfSource) openPdfSource(currentPdfSource.url, $('open-current-pdf'));
  });
  $('pdf-link-form').addEventListener('submit', event => {
    event.preventDefault();
    openPdfSource($('pdf-link').value.trim(), event.currentTarget.querySelector('button'));
  });

  (async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      let documentUrl = '';
      if (tab?.id != null) {
        try {
          const reply = await chrome.tabs.sendMessage(tab.id, { qt: true, type: 'get-pdf-source' }, { frameId: 0 });
          if (typeof reply?.url === 'string') documentUrl = reply.url;
        } catch (_) { /* Native PDF and protected extension pages use their tab URL. */ }
      }
      const sourceUrl = documentUrl || tab?.url;
      const source = sourceUrl ? QTPDF.extractUrl(sourceUrl) : null;
      currentPdfSource = typeof source === 'string' ? QTPDF.parseUrl(source) : source;
      if (currentPdfSource) {
        $('open-current-pdf').disabled = false;
        const title = tab.title || currentPdfSource.name || new URL(currentPdfSource.url).hostname;
        $('current-pdf-hint').textContent = `当前页面：${title}`;
        $('current-pdf-hint').title = title;
      } else {
        $('current-pdf-hint').textContent = '在在线 PDF 页面使用，或直接粘贴 PDF 链接。';
      }
    } catch (_) {
      $('current-pdf-hint').textContent = '当前页面无法直接读取，请粘贴 PDF 链接。';
    }
  })();

  $('open-pdf').addEventListener('click', async () => {
    try {
      await chrome.tabs.create({ url: chrome.runtime.getURL('reader.html') });
      window.close();
    } catch (error) { notify(`无法打开阅读器：${error.message}`); }
  });

  $('lookup-form').addEventListener('submit', async event => {
    event.preventDefault();
    const text = QT.normalizeText($('lookup-text').value);
    if (!text) return;
    const button = event.currentTarget.querySelector('button');
    button.disabled = true;
    try {
      await QT.request('open-lookup', { text });
      window.close();
    } catch (error) { notify(error.message || '暂时无法打开翻译窗口，请重试。'); }
    finally { button.disabled = false; }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) {
      QT.getSettings().then(paint).catch(error => notify(error.message));
    }
  });

  QT.getSettings().then(current => {
    paint(current);
    settingIds.forEach(id => { $(id).disabled = false; });
  }).catch(error => {
    settingIds.forEach(id => { $(id).disabled = true; });
    notify(`无法读取设置：${error.message || '请重新加载插件'}`);
  });
})();
