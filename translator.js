/* Key-free consumer translation endpoints. These are not an official paid API. */
(() => {
  "use strict";
  const LANGUAGES = new Set(["zh-CN", "en", "ja"]);
  const CACHE_LIMIT = 200;
  const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
  const cache = new Map();
  const pending = new Map();
  const clean = (value, max = 2000) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const safeURL = value => {
    try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; } catch { return ""; }
  };
  const strings = value => typeof value === 'string' ? value : Array.isArray(value) ? value.filter(item => typeof item === 'string').join('；') : '';
  const normalized = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  const youdaoURL = text => `https://dict.youdao.com/result?word=${encodeURIComponent(text)}&lang=en`;
  const language = value => ({ eng: 'en', en: 'en', zh: 'zh-CN', 'zh-CHS': 'zh-CN', 'zh-CHT': 'zh-CN', chi: 'zh-CN', jap: 'ja', ja: 'ja' })[value] || '';
  async function fetchJSON(url, timeout) {
    const response = await fetch(url, {
      credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(timeout), cache: "no-store"
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }
  async function translateGoogle(text, options) {
    const hosts = options.provider === "google-web"
      ? ["translate.google.com", "translate.googleapis.com"]
      : ["translate.googleapis.com", "translate.google.com"];
    let lastError;
    for (const host of hosts) {
      const url = new URL(`https://${host}/translate_a/single`);
      url.searchParams.set("client", "gtx");
      url.searchParams.set("sl", options.sourceLang);
      url.searchParams.set("tl", options.targetLang);
      url.searchParams.append("dt", "t");
      url.searchParams.append("dt", "bd");
      url.searchParams.set("dj", "1");
      url.searchParams.set("q", text);
      try {
        const data = await fetchJSON(url.href, 6000);
        const translation = Array.isArray(data.sentences)
          ? data.sentences.map(sentence => typeof sentence?.trans === "string" ? sentence.trans.slice(0, 5000) : "").join("").trim() : "";
        if (!translation) throw new Error("翻译服务没有返回译文");
        return {
          translation,
          sourceLang: clean(data.src, 12) || (options.sourceLang !== "auto" ? options.sourceLang : "en"),
          dictionary: Array.isArray(data.dict) ? data.dict.slice(0, 4).map(item => ({
            partOfSpeech: clean(item.pos, 40),
            terms: Array.isArray(item.terms) ? item.terms.filter(value => typeof value === "string").slice(0, 8).map(value => clean(value, 120)) : []
          })).filter(item => item.terms.length) : [],
          host, provider: 'google', providerName: 'Google 翻译', warnings: []
        };
      } catch (error) { lastError = error; }
    }
    const reason = lastError?.message?.match(/HTTP\s+(\d+)/)?.[0];
    throw new Error(`暂时无法连接谷歌翻译${reason ? `（${reason}）` : ""}。请检查网络，或在设置中切换谷歌备用线路后重试。`);
  }
  function extractPhrases(data) {
    const rows = Array.isArray(data?.phrs?.phrs) ? data.phrs.phrs : [];
    const phrases = [], seen = new Set();
    for (const row of rows.slice(0, 30)) {
      const phrase = clean(strings(row?.headword ?? row?.phr?.headword?.l?.i), 140).replace(/\s+/g, ' ');
      const translations = Array.isArray(row?.phr?.trs) ? row.phr.trs : [];
      const translation = clean(strings(row?.translation) || translations.map(item => strings(item?.tr?.l?.i)).filter(Boolean).join('；'), 240);
      const key = phrase.toLowerCase();
      if (!/\s/.test(phrase) || /[<>]/.test(phrase + translation) || !translation || seen.has(key)) continue;
      seen.add(key); phrases.push({ text: phrase, translation });
      if (phrases.length === 2) break;
    }
    return phrases;
  }
  async function translateYoudao(text, options) {
    const url = new URL('https://dict.youdao.com/jsonapi_s');
    url.search = new URLSearchParams({ q: text, doctype: 'json', jsonversion: '4', dicts: JSON.stringify({ count: 4, dicts: [['ec', 'ce', 'phrs', 'fanyi', 'simple', 'web_trans']] }) });
    const data = await fetchJSON(url.href, 4500);
    // This web endpoint can silently truncate long queries and still return HTTP
    // 200. Never display a translation for an incomplete echoed selection.
    const echoes = [data?.input, data?.meta?.input, data?.fanyi?.input].filter(value => typeof value === 'string');
    if (!echoes.length || echoes.some(echo => normalized(echo) !== text)) throw new Error('有道返回的原文与完整选区不一致');
    const type = typeof data?.fanyi?.type === 'string' ? data.fanyi.type.split('2') : [];
    const detected = language(type[0]) || language(data?.meta?.guessLanguage);
    const ec = Array.isArray(data?.ec?.word) ? data.ec.word[0] : data?.ec?.word;
    const ce = Array.isArray(data?.ce?.word) ? data.ce.word[0] : data?.ce?.word;
    let translation = '', dictionary = [], sourceLang = detected, phonetic = '', lexical = false;
    if (options.targetLang === 'zh-CN' && (detected === 'en' || (!detected && ec)) && ec) {
      sourceLang = 'en';
      dictionary = (Array.isArray(ec.trs) ? ec.trs : []).slice(0, 4).map(row => ({
        partOfSpeech: clean(row?.pos, 40),
        terms: [clean(strings(row?.tran) || (Array.isArray(row?.tr) ? row.tr.map(item => strings(item?.l?.i)).join('；') : ''), 1000)].filter(Boolean)
      })).filter(entry => entry.terms.length);
      const headwordTerms = /^[a-z]+(?:['’-][a-z]+)?$/i.test(text) && Array.isArray(data?.ec?.web_trans)
        ? data.ec.web_trans.filter(item => typeof item === 'string' && item.trim() && item.length <= 80).slice(0, 2) : [];
      // Keep the headline compact; the complete dictionary definition remains
      // in dictionary[] below the two collocations.
      translation = headwordTerms.map(item => clean(item, 80)).join('；') || dictionary[0]?.terms[0] || '';
      phonetic = clean(ec.usphone || ec.ukphone, 160);
      lexical = !!translation;
    } else if (options.targetLang === 'en' && (detected === 'zh-CN' || (!detected && ce)) && ce) {
      sourceLang = 'zh-CN';
      const terms = (Array.isArray(ce.trs) ? ce.trs : []).map(row => clean(strings(row?.['#text']) || strings(row?.tran), 500)).filter(Boolean);
      translation = terms.slice(0, 3).join('; ');
      lexical = !!translation;
    }
    if (!translation && language(type[1]) === options.targetLang && sourceLang && sourceLang !== options.targetLang) {
      translation = clean(data?.fanyi?.tran, 5000);
    }
    if (!translation) throw new Error('有道没有返回所选目标语言的译文');
    if (options.sourceLang !== 'auto' && options.sourceLang !== sourceLang) throw new Error('有道识别的原文语言不一致');
    return { translation, sourceLang, dictionary, phonetic, phrases: options.targetLang === 'zh-CN' && sourceLang === 'en' ? extractPhrases(data) : [], provider: 'youdao', providerName: lexical ? '有道词典' : '有道翻译', warnings: [] };
  }
  async function translate(text, options) {
    if (options.provider !== 'youdao') return translateGoogle(text, options);
    let fallback = options.targetLang === 'ja' ? '有道当前线路未提供日语目标，本次使用 Google 翻译。' : text.length > 500 ? '选区较长，已从有道切换至 Google，以保留完整内容。' : '';
    if (!fallback) {
      try { return await translateYoudao(text, options); }
      catch (_) { fallback = '有道暂未返回完整译文，本次使用 Google 备用翻译。'; }
    }
    try { const result = await translateGoogle(text, options); result.warnings = [fallback]; return result; }
    catch (_) { throw new Error('暂时无法取得有道或 Google 的完整译文，请检查网络后重试。'); }
  }
  async function englishDictionary(text) {
    const data = await fetchJSON(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(text.toLowerCase())}`, 3500);
    if (!Array.isArray(data) || !data.length) return null;
    const meanings = [];
    let phonetic = "";
    const sources = [];
    for (const entry of data.slice(0, 2)) {
      phonetic ||= clean(entry.phonetic, 160) || clean(entry.phonetics?.find(item => item.text)?.text, 160);
      for (const meaning of Array.isArray(entry.meanings) ? entry.meanings : []) {
        const definitions = (Array.isArray(meaning.definitions) ? meaning.definitions : []).slice(0, 2)
          .map(item => ({ definition: clean(item.definition, 700), example: clean(item.example, 700) }))
          .filter(item => item.definition);
        if (definitions.length) meanings.push({ partOfSpeech: clean(meaning.partOfSpeech, 40), definitions });
        if (meanings.length === 3) break;
      }
      const sourceURL = (Array.isArray(entry.sourceUrls) ? entry.sourceUrls : []).map(safeURL).find(Boolean);
      const source = {
        name: "Free Dictionary / Wiktionary", url: sourceURL || `https://en.wiktionary.org/wiki/${encodeURIComponent(text.toLowerCase())}`,
        license: clean(entry.license?.name, 80), licenseUrl: safeURL(entry.license?.url)
      };
      if (!sources.some(item => item.url === source.url)) sources.push(source);
      if (meanings.length >= 3) break;
    }
    return { phonetic, meanings: meanings.slice(0, 3), sources };
  }
  async function onlinePhrases(text) {
    const url = new URL('https://dict.youdao.com/jsonapi');
    url.searchParams.set('q', text.toLowerCase());
    url.searchParams.set('dicts', JSON.stringify({ count: 2, dicts: [['phrs']] }));
    const data = await fetchJSON(url.href, 2500);
    return extractPhrases(data);
  }
  async function lookup(rawText, rawOptions = {}) {
    if (typeof rawText !== "string") throw new Error("请先选中要翻译的文字。");
    const text = rawText.trim().replace(/\s+/g, " ");
    if (!text) throw new Error("请先选中要翻译的文字。");
    if (text.length > 2000) throw new Error("一次最多翻译 2000 个字符，请缩小选中范围。");
    const options = {
      targetLang: LANGUAGES.has(rawOptions.targetLang) ? rawOptions.targetLang : "zh-CN",
      sourceLang: LANGUAGES.has(rawOptions.sourceLang) ? rawOptions.sourceLang : "auto",
      provider: ['youdao', 'google', 'google-web'].includes(rawOptions.provider) ? rawOptions.provider : 'youdao'
    };
    const key = JSON.stringify([text, options.targetLang, options.sourceLang, options.provider]);
    const existing = cache.get(key);
    if (existing && Date.now() - existing.time < existing.ttl) {
      cache.delete(key);
      cache.set(key, existing);
      return structuredClone({ ...existing.result, cached: true });
    }
    if (pending.has(key)) return structuredClone(await pending.get(key));
    const task = (async () => {
      const isEnglishWord = /^[a-z]+(?:['’-][a-z]+)?$/i.test(text) && ["auto", "en"].includes(options.sourceLang);
      const localPhrases = isEnglishWord ? (globalThis.QTCollocations?.get(text, options.targetLang) || []).slice(0, 2) : [];
      // Immediately handle dictionary errors, so a failed optional service never rejects a translation.
      const dictionaryPromise = isEnglishWord ? englishDictionary(text).catch(() => null) : Promise.resolve(null);
      const needsOnlinePhrases = isEnglishWord && options.targetLang === 'zh-CN' && localPhrases.length < 2;
      const phrasesPromise = needsOnlinePhrases && options.provider !== 'youdao' ? onlinePhrases(text).catch(() => []) : Promise.resolve([]);
      const translated = await translate(text, options);
      const dictionary = translated.sourceLang === "en" ? await dictionaryPromise : null;
      const suppliedPhrases = translated.sourceLang === 'en' ? (translated.provider === 'youdao' ? translated.phrases : await phrasesPromise) : [];
      const phrases = [];
      if (translated.sourceLang === 'en') {
        const seen = new Set();
        for (const phrase of translated.provider === 'youdao' ? [...suppliedPhrases, ...localPhrases] : [...localPhrases, ...suppliedPhrases]) {
          const key = phrase.text.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key); phrases.push(phrase);
          if (phrases.length === 2) break;
        }
      }
      const phraseSources = suppliedPhrases.length && translated.provider !== 'youdao' ? [{ name: '有道短语', url: youdaoURL(text) }] : [];
      const mainSource = translated.provider === 'youdao' ? { name: translated.providerName, url: youdaoURL(text) } : { name: 'Google 翻译', url: `https://translate.google.com/?sl=${encodeURIComponent(translated.sourceLang)}&tl=${encodeURIComponent(options.targetLang)}&text=${encodeURIComponent(text)}&op=translate` };
      const result = {
        text, translation: translated.translation, sourceLang: translated.sourceLang, targetLang: options.targetLang,
        phonetic: translated.phonetic || dictionary?.phonetic || "", meanings: dictionary?.meanings || [], dictionary: translated.dictionary,
        phrases,
        provider: translated.provider, providerName: translated.providerName,
        sources: [mainSource, ...(dictionary?.sources || []), ...phraseSources],
        warnings: [...translated.warnings, ...(isEnglishWord && translated.sourceLang === "en" && !dictionary && !(translated.provider === 'youdao' && translated.dictionary.length) ? ["扩展词典暂未收录或未连接；译文仍可正常使用。"] : [])],
        cached: false
      };
      // Retry incomplete enrichment soon, instead of preserving a temporary dictionary outage for a week.
      cache.set(key, { time: Date.now(), ttl: result.warnings.length || (needsOnlinePhrases && !phrases.length) ? 5 * 60 * 1000 : CACHE_TTL, result });
      while (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
      return result;
    })();
    pending.set(key, task);
    try { return structuredClone(await task); } finally { pending.delete(key); }
  }
  globalThis.QTTranslator = Object.freeze({ lookup, clearCache: () => cache.clear() });
  if (typeof module !== "undefined" && module.exports) module.exports = globalThis.QTTranslator;
})();
