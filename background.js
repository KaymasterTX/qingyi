importScripts('shared.js', 'pdf-source.js', 'collocations.js', 'translator.js');

const MENU = 'qt-translate-selection';
const PDF_LINK_MENU = 'qt-open-pdf-link';
let writeQueue = Promise.resolve();
let lookupQueue = Promise.resolve();
let waitingForSpeech = null;
let currentSpeech = null;

function stopOwnedSpeech(owner) {
  if (waitingForSpeech && (owner == null || owner === waitingForSpeech.owner)) waitingForSpeech.cancel();
  if (currentSpeech && (owner == null || owner === currentSpeech.owner)) {
    currentSpeech = null;
    chrome.tts.stop();
  }
}

async function updateChromeUI(settings) {
  await Promise.all([
    chrome.action.setBadgeText({ text: settings.enabled ? '' : 'OFF' }),
    chrome.action.setBadgeBackgroundColor({ color: '#64746e' }),
    chrome.action.setTitle({ title: settings.enabled ? '轻译 · 已开启，点击设置' : '轻译 · 已关闭，点击开启' })
  ]);
  await chrome.contextMenus.removeAll();
  if (settings.enabled) {
    chrome.contextMenus.create({ id: MENU, title: '用轻译翻译「%s」', contexts: ['selection'] }, () => void chrome.runtime.lastError);
    chrome.contextMenus.create({ id: PDF_LINK_MENU, title: '用轻译阅读此链接（PDF）', contexts: ['link'], targetUrlPatterns: ['http://*/*', 'https://*/*'] }, () => void chrome.runtime.lastError);
  } else {
    stopOwnedSpeech();
  }
}
function saveSettings(patch) {
  const job = writeQueue.catch(() => {}).then(async () => {
    const settings = QT.sanitizeSettings({ ...await QT.getSettings(), ...patch });
    await chrome.storage.local.set({ settings });
    await updateChromeUI(settings);
    return settings;
  });
  writeQueue = job;
  return job;
}
async function initialize(details) {
  await chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  const previous = /^1\.0\.(\d+)$/.exec(details?.previousVersion || '');
  const migrateProvider = details?.reason === 'update' && previous && Number(previous[1]) < 3;
  // Apply the requested new primary source once, while keeping appearance and
  // power settings. Later restarts/updates preserve explicit provider choices.
  await saveSettings(migrateProvider ? { provider: 'youdao' } : {});
}
chrome.runtime.onInstalled.addListener(details => initialize(details));
chrome.runtime.onStartup.addListener(() => initialize());

async function openLookup(text) {
  text = QT.normalizeText(text);
  if (!text || text.length > 2000) throw new Error('请选择 1–2000 个字符。');
  const id = crypto.randomUUID();
  // Payload stays in session storage, never in a URL or persistent browsing history.
  await chrome.storage.session.set({ ['lookup:' + id]: { text, createdAt: Date.now() } });
  const old = await chrome.storage.session.get(null);
  const expired = Object.entries(old).filter(([key, value]) => key.startsWith('lookup:') && value.createdAt < Date.now() - 3600000).map(([key]) => key);
  if (expired.length) await chrome.storage.session.remove(expired);
  await chrome.windows.create({ url: chrome.runtime.getURL('lookup.html?id=' + id), type: 'popup', width: 440, height: 630 });
}

async function openPDF(raw) {
  const source = QTPDF.extractUrl(raw);
  if (!source) throw new Error('未找到可打开的在线 PDF 链接，请粘贴原始 HTTP / HTTPS 链接。');
  const url = QTPDF.readerUrl(source.url);
  const tab = await chrome.tabs.create({ url });
  return { tabId: tab.id, url };
}

function chooseVoice(voices, lang) {
  const locale = lang.toLowerCase();
  const base = locale.split('-')[0];
  const score = voice => (voice.remote ? 0 : 8)
    + (voice.lang.toLowerCase() === locale ? 4 : 0)
    + (voice.eventTypes?.includes('start') ? 2 : 0)
    + (voice.eventTypes?.includes('end') ? 1 : 0);
  return voices.filter(v => v.lang?.toLowerCase().split('-')[0] === base)
    .sort((a, b) => score(b) - score(a))[0];
}

function speak(text, language, owner) {
  text = QT.normalizeText(text);
  if (!text || text.length > 2000) return Promise.reject(new Error('朗读内容太长，请缩短选区。'));
  const lang = /^[a-z]{2,3}(?:-[a-zA-Z]{2,4})?$/.test(language || '') ? language : 'en-US';
  waitingForSpeech?.cancel();
  return new Promise((resolve, reject) => {
    const request = { owner, cancel: () => finish('朗读已取消。') };
    waitingForSpeech = request;
    let timer;
    function finish(error, voice) {
      if (waitingForSpeech !== request) return;
      waitingForSpeech = null;
      clearTimeout(timer);
      if (error) reject(new Error(error));
      else resolve({ speaking: true, remote: !!voice.remote });
    }
    function play(voice) {
      currentSpeech = request;
      const options = { lang: voice.lang || lang, rate: 0.92, enqueue: false };
      if (voice.voiceName) options.voiceName = voice.voiceName;
      if (voice.extensionId) options.extensionId = voice.extensionId;
      options.onEvent = ({ type, errorMessage }) => {
        if (currentSpeech !== request) return;
        if (['end', 'interrupted', 'cancelled', 'error'].includes(type)) currentSpeech = null;
        // Some engines report progress or completion without a start event.
        if (['start', 'word', 'sentence', 'marker', 'resume', 'end'].includes(type)) finish(null, voice);
        if (type === 'error') finish(errorMessage || '语音不可用，请重试。');
        if (type === 'interrupted' || type === 'cancelled') finish('朗读已停止。');
      };
      timer = setTimeout(() => {
        finish(voice.remote ? '未收到网络语音的播放确认，没听到请重试。' : '未收到本地语音的播放确认，没听到请重试。');
        // Cancel an overdue network start so it can't play over a later retry.
        if (currentSpeech === request && voice.remote && voice.eventTypes?.includes('start')) {
          currentSpeech = null;
          chrome.tts.stop();
        }
      }, voice.remote ? 9000 : 5000);
      const failed = () => {
        if (currentSpeech === request) currentSpeech = null;
        finish('无法启动朗读，请重试。');
      };
      try {
        // A successful callback only acknowledges that Chrome accepted the request.
        chrome.tts.speak(text, options, () => { if (chrome.runtime.lastError) failed(); });
      } catch { failed(); }
    }
    function discover(retry) {
      const failure = '暂时无法读取语音列表，请重试。';
      timer = setTimeout(() => finish(failure), 2500);
      try {
        chrome.tts.getVoices(voices => {
          const error = chrome.runtime.lastError;
          if (waitingForSpeech !== request) return;
          clearTimeout(timer);
          if (error || !Array.isArray(voices)) return finish(failure);
          const voice = chooseVoice(voices, lang);
          // During a cold start, Chrome may expose network voices before Windows voices.
          if (!retry && (!voice || (voice.remote && !voices.some(v => !v.remote)))) {
            timer = setTimeout(() => discover(true), 350);
            return;
          }
          if (!voice) return finish('Chrome 没有可用的对应语音，可在 Windows 设置中添加。');
          play(voice);
        });
      } catch { finish(failure); }
    }
    discover(false);
  });
}

// Only requested through the explicit dictionary audio button. Do not forward
// arbitrary URLs, cookies, or the page address. Bound the body even without a length.
async function dictionaryAudio(text, lang, owner) {
  const word = QT.pronunciationText(text, lang);
  if (!word) throw new Error('有道发音仅支持英文单词和短语。');
  stopOwnedSpeech(owner);
  const url = new URL('https://dict.youdao.com/dictvoice');
  url.search = new URLSearchParams({ audio: word, type: '2' });
  const limit = 256 * 1024;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(url.href, {
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      redirect: 'error', signal: controller.signal
    });
    if (!response.ok || !/^audio\/(?:mpeg|mp3|wav)(?:;|$)/i.test(response.headers.get('content-type') || '')
        || Number(response.headers.get('content-length')) > limit) throw new Error();
    const reader = response.body.getReader();
    let binary = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (binary.length + value.length > limit) throw new Error();
      for (let i = 0; i < value.length; i += 8192) {
        binary += String.fromCharCode(...value.subarray(i, i + 8192));
      }
    }
    if (!binary) throw new Error();
    return btoa(binary);
  } catch {
    controller.abort();
    throw new Error('有道发音暂时不可用，请稍后重试。');
  } finally { clearTimeout(timer); }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !message?.qt) return;
  (async () => {
    switch (message.type) {
      case 'translate': {
        const settings = await QT.getSettings();
        if (sender.tab && !sender.url?.startsWith(chrome.runtime.getURL('')) && !settings.enabled) throw new Error('划词翻译已关闭。');
        return QTTranslator.lookup(message.text, settings);
      }
      case 'update-settings': {
        const allowed = Object.fromEntries(Object.entries(message.patch || {}).filter(([key]) => Object.hasOwn(QT.DEFAULTS, key)));
        return saveSettings(allowed);
      }
      case 'open-lookup': return openLookup(message.text);
      case 'open-pdf': {
        if (!sender.url?.startsWith(chrome.runtime.getURL(''))) throw new Error('请从轻译弹窗或阅读器打开 PDF。');
        return openPDF(message.url);
      }
      case 'speak': return speak(message.text, message.lang, message.owner);
      case 'dictionary-audio': return dictionaryAudio(message.text, message.lang, message.owner);
      case 'stop-speech': stopOwnedSpeech(message.owner); return true;
      default: throw new Error('未知操作。');
    }
  })().then(data => sendResponse({ ok: true, data }), error => sendResponse({ ok: false, error: error.message || '操作失败，请重试。' }));
  return true;
});
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'open-current-pdf') {
    (async () => {
      const current = tab?.url ? tab : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
      let sourceURL = current?.url;
      if (current?.id != null) {
        try {
          const embedded = await chrome.tabs.sendMessage(current.id, { qt: true, type: 'get-pdf-source' }, { frameId: 0 });
          sourceURL = embedded?.url || sourceURL;
        } catch (_) { /* Protected/native viewers expose their source in the tab URL. */ }
      }
      const source = QTPDF.extractUrl(sourceURL);
      await chrome.tabs.create({ url: source ? QTPDF.readerUrl(source.url) : chrome.runtime.getURL('reader.html') });
    })().catch(() => {});
    return;
  }
  if (command === 'toggle-enabled') {
    const job = writeQueue.catch(() => {}).then(async () => {
      const current = await QT.getSettings();
      const next = { ...current, enabled: !current.enabled };
      await chrome.storage.local.set({ settings: next });
      await updateChromeUI(next);
    });
    writeQueue = job;
  }
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === PDF_LINK_MENU && info.linkUrl) {
    (async () => { if ((await QT.getSettings()).enabled) await openPDF(info.linkUrl); })().catch(() => {});
    return;
  }
  if (info.menuItemId !== MENU || !info.selectionText) return;
  lookupQueue = lookupQueue.catch(() => {}).then(async () => {
    if (!(await QT.getSettings()).enabled) return;
    try {
      const result = await chrome.tabs.sendMessage(tab.id, { qt: true, type: 'show-translation', text: info.selectionText }, { frameId: info.frameId ?? 0 });
      if (result?.shown) return;
    } catch (_) { /* Chrome's built-in PDF viewer and protected pages use a small separate window. */ }
    await openLookup(info.selectionText);
  });
});
