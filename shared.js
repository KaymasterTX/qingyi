/* Shared by isolated content scripts and extension pages. No page globals are read. */
(() => {
  'use strict';
  const DEFAULTS = Object.freeze({ enabled: true, fontSize: 15, panelWidth: 360, targetLang: 'zh-CN', provider: 'youdao', warmupMs: 450 });
  const normalizeText = value => String(value ?? '').replace(/([A-Za-z])-\s*\n\s*([a-z])/g, '$1$2').replace(/\s+/gu, ' ').trim();
  function sanitizeSettings(value = {}) {
    if (!value || typeof value !== 'object') value = {};
    const number = (key, min, max) => Number.isFinite(Number(value[key])) ? Math.min(max, Math.max(min, Math.round(Number(value[key])))) : DEFAULTS[key];
    return {
      enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULTS.enabled,
      fontSize: number('fontSize', 12, 24), panelWidth: number('panelWidth', 300, 480),
      warmupMs: [0, 450, 850, 1300].includes(value.warmupMs) ? value.warmupMs : DEFAULTS.warmupMs,
      targetLang: ['zh-CN', 'en', 'ja'].includes(value.targetLang) ? value.targetLang : DEFAULTS.targetLang,
      provider: ['youdao', 'google', 'google-web'].includes(value.provider) ? value.provider : DEFAULTS.provider
    };
  }
  async function getSettings() {
    const value = await chrome.storage.local.get('settings');
    return sanitizeSettings(value.settings);
  }
  async function updateSettings(patch) {
    // Serialize settings writes in the worker so sliders and the shortcut cannot overwrite each other.
    return request('update-settings', { patch });
  }
  async function request(type, payload = {}) {
    let response;
    try { response = await chrome.runtime.sendMessage({ ...payload, qt: true, type }); }
    catch (_) { throw new Error('插件已更新或连接中断，请刷新页面后重试。'); }
    if (!response?.ok) throw new Error(response?.error || '暂时无法完成，请重试。');
    return response.data;
  }
  function googleUrl(text, target = 'zh-CN') {
    const url = new URL('https://translate.google.com/');
    url.search = new URLSearchParams({ sl: 'auto', tl: target, text: normalizeText(text), op: 'translate' });
    return url.href;
  }
  function youdaoUrl(text, target = 'zh-CN') {
    const url = new URL('https://dict.youdao.com/result');
    url.search = new URLSearchParams({ word: normalizeText(text), lang: target === 'ja' ? 'ja' : 'en' });
    return url.href;
  }
  function translationUrl(text, target = 'zh-CN', provider = DEFAULTS.provider) {
    return provider === 'youdao' ? youdaoUrl(text, target) : googleUrl(text, target);
  }
  function pronunciationText(text, lang) {
    if (!/^en(?:-|$)/i.test(lang)) return '';
    // Only a short English lookup, never a paragraph or URL. Keep the selection intact.
    const word = normalizeText(text).replace(/[.,!?;:，。！？；：]+$/u, '').trim().replace(/’/g, "'");
    return word.length <= 100 && /^[a-z]+(?:[-' ][a-z]+)*$/i.test(word) && word.split(' ').length <= 10 ? word : '';
  }
  globalThis.QT = Object.freeze({ DEFAULTS, normalizeText, sanitizeSettings, getSettings, updateSettings, request, googleUrl, youdaoUrl, translationUrl, pronunciationText });
})();
