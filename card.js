/* A self-contained, Shadow DOM translation card. All remote text uses textContent. */
(() => {
  'use strict';
  const css = `
    :host{all:initial;color-scheme:light;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;color:#233c33}
    .voice-fallback{border:0;border-radius:6px;background:#ebf3e6;color:#205f42;padding:3px 8px;margin-left:5px;font-weight:600}.voice-fallback:hover{background:#dcebd5}
    *{box-sizing:border-box}button,a{touch-action:manipulation}button{font:inherit;cursor:pointer}button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid #238361;outline-offset:3px}
    .card{width:100%;border:1px solid #dfe5dc;border-radius:17px;background:#fffef9;box-shadow:0 12px 42px #173e2926;overflow:hidden;text-align:left;direction:ltr;font-size:var(--qt-font,15px);line-height:1.6}
    .bar{display:flex;align-items:center;gap:5px;padding:9px 11px;border-bottom:1px solid #e9ede4;background:#f7f8f0;font-size:12px;user-select:none}
    .brand{font-size:13px;font-weight:750;letter-spacing:1px;color:#287354;margin-right:auto}.tool{border:0;background:transparent;color:#63776b;border-radius:7px;min-width:28px;height:28px;padding:2px 6px;display:inline-grid;place-items:center;font-size:13px}.tool:hover{background:#e7eddf;color:#174e36}
    .body{padding:17px 18px;max-height:var(--qt-max-height,420px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;overflow-wrap:anywhere;user-select:text}
    .word-row{display:flex;align-items:flex-start;gap:8px}.word{font-size:1.14em;line-height:1.5;font-weight:650;margin:0;flex:1;white-space:pre-wrap;max-height:5em;overflow:auto}.sound{flex-shrink:0;color:#257150;background:#edf3e8;border:0;border-radius:50%;width:30px;height:30px;display:grid;place-items:center}.sound:hover{background:#dcebd5}.sound svg{width:17px;height:17px}
    .phonetic{font-size:.86em;color:#839084;margin:3px 0 12px}.translation{font-size:1.12em;color:#216443;font-weight:600;margin:12px 0 16px;white-space:pre-wrap}.section{margin-top:17px}.label{font-size:.76em;letter-spacing:.08em;color:#819080;font-weight:650;margin-bottom:7px}.meaning{margin:5px 0;font-size:.91em}.pos{font-size:.78em;color:#4e785f;background:#edf1e6;border-radius:4px;padding:1px 5px;margin-right:7px}.phrase{padding:7px 0;border-top:1px solid #eff0e8;display:flex;gap:9px;align-items:baseline}.phrase strong{font-size:.93em;font-weight:500;flex:1}.phrase span{font-size:.85em;color:#768373;max-width:48%;text-align:right}.phrase button{height:22px;width:22px;min-width:22px;border:0;background:transparent;color:#568163;padding:0}.phrase svg{width:14px;height:14px}
    details{margin-top:13px;font-size:.88em}summary{cursor:pointer;color:#6a7e6d;padding:3px 0}details p{margin:8px 0}.example{color:#829080;font-size:.91em;font-style:italic}.footer{display:flex;align-items:center;gap:9px;margin-top:17px;padding-top:10px;border-top:1px solid #e9ede4;font-size:11px;color:#899384;flex-wrap:wrap}.footer a{color:#71876e;text-decoration:none}.footer a:hover{text-decoration:underline}.google{margin-left:auto}.status{min-height:1em;font-size:12px;color:#8c7051;margin-top:7px}.hint{color:#879481;font-size:.84em;margin:0}.error{color:#9a6045;font-size:.93em;margin:8px 0 13px}.retry{border:1px solid #d6e1ce;background:#f1f5e9;color:#34764e;border-radius:8px;padding:6px 13px;font-size:.87em}.skeleton{height:12px;margin-top:15px;border-radius:5px;background:linear-gradient(90deg,#edf0e6,#f7f8f1,#edf0e6);background-size:200% 100%;animation:qt-pulse 1.2s infinite}.skeleton.short{width:64%}@keyframes qt-pulse{to{background-position:-200% 0}}@media(prefers-reduced-motion:reduce){.skeleton{animation:none}}
  `;
  const speaker = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>';
  const node = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text != null) el.textContent = text; return el; };
  function create(options = {}) {
    const host = document.createElement('div');
    host.style.cssText = 'display:block;max-width:100%;';
    const root = host.attachShadow({ mode: 'open' });
    const style = node('style'); style.textContent = css;
    const card = node('section', 'card'); card.setAttribute('aria-label', '轻译翻译结果');
    const bar = node('header', 'bar');
    bar.append(node('span', 'brand', '轻译'));
    const fontLabel = node('span', '', '15'); fontLabel.title = '字号';
    let fontSize = 15;
    function tool(text, title, action) {
      const b = node('button', 'tool', text); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', action); bar.append(b); return b;
    }
    const changeFont = async amount => {
      const size = Math.max(12, Math.min(24, fontSize + amount));
      setFontSize(size);
      try { await options.onFontChange?.(size); } catch (error) { status.textContent = error.message; }
    };
    tool('A−', '缩小字号', () => changeFont(-1)); bar.append(fontLabel);
    tool('A+', '放大字号', () => changeFont(1));
    if (options.onDisable) {
      const power = tool('', '关闭划词翻译', async () => { try { await options.onDisable(); } catch(error) { status.textContent = error.message; } });
      power.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 3v8m-5-6a8 8 0 1 0 10 0"/></svg>';
    }
    tool('×', '关闭翻译框（Esc）', () => { stop(); options.onClose?.(); });
    const body = node('div', 'body');
    const status = node('div', 'status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    root.append(style, card); card.append(bar, body);
    let currentText = '', currentLang = 'en';
    function setFontSize(size) { fontSize = Math.max(12, Math.min(24, Number(size) || 15)); host.style.setProperty('--qt-font', fontSize + 'px'); fontLabel.textContent = fontSize; }
    function setWidth(width) { host.style.width = Math.max(300, Math.min(480, Number(width) || 360)) + 'px'; }
    // Each card can stop only its own request, even when another tab starts reading.
    const owner = crypto.getRandomValues(new Uint32Array(4)).join('-');
    let speechId = 0, output, offerTimer, audioTimer, requestedSpeech = false;
    const warmupMs = () => options.warmupMs?.() ?? QT.DEFAULTS.warmupMs;
    function clearAudio() {
      clearTimeout(offerTimer);
      clearTimeout(audioTimer);
      output?.close();
      output = null;
    }
    function stop() {
      speechId++;
      clearAudio();
      if (requestedSpeech) QT.request('stop-speech', { owner }).catch(() => {});
      requestedSpeech = false;
      status.textContent = '';
    }
    function offerAudio(text, lang, message) {
      status.textContent = message;
      if (!QT.pronunciationText(text, lang)) return;
      const alternate = node('button', 'voice-fallback', '用有道发音');
      alternate.type = 'button';
      alternate.title = '将这个英文单词或短语发给有道获取发音';
      alternate.addEventListener('click', event => {
        if (event.isTrusted) playDictionaryAudio(text, lang);
      });
      status.append(alternate);
    }
    async function playDictionaryAudio(text, lang) {
      const id = ++speechId;
      clearAudio();
      status.textContent = '正在获取有道发音…';
      try {
        output = QTOutput.open(warmupMs(), true);
        const { context, ready } = output;
        if (!context) throw new Error();
        audioTimer = setTimeout(() => {
          if (speechId !== id) return;
          speechId++; clearAudio();
          offerAudio(text, lang, '无法播放，请重试。');
        }, 7500);
        // Download and decode during the lead-in using the same output stream.
        const base64 = await QT.request('dictionary-audio', { owner, text, lang });
        if (speechId !== id) return;
        const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
        const [buffer] = await Promise.all([context.decodeAudioData(bytes.buffer), ready, context.resume()]);
        if (speechId !== id) return;
        if (!buffer.duration || buffer.duration > 30) throw new Error();
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        source.onended = () => {
          if (speechId !== id) return;
          // Let queued samples drain, especially on higher-latency outputs.
          audioTimer = setTimeout(clearAudio, Math.min(800, (context.outputLatency || 0) * 1000 + 100));
        };
        source.start(0, 0);
        if (warmupMs()) QTOutput.confirmed();
        clearTimeout(audioTimer);
        status.textContent = '';
      } catch {
        if (speechId !== id) return;
        clearAudio();
        offerAudio(text, lang, '有道发音暂时不可用。');
      }
    }
    async function read(text, lang, button) {
      stop();
      const id = speechId;
      button.disabled = true;
      try {
        output = QTOutput.open(warmupMs());
        if (output.preparing) status.textContent = '正在准备音频…';
        await output.ready;
        if (speechId !== id) return;
        status.textContent = '正在启动语音…';
        if (QT.pronunciationText(text, lang)) {
          offerTimer = setTimeout(() => {
            if (speechId === id) offerAudio(text, lang, '还在等待语音…');
          }, 2500);
        }
        requestedSpeech = true;
        await QT.request('speak', { owner, text, lang: lang === 'en' ? 'en-US' : lang });
        if (speechId !== id) return;
        if (warmupMs()) QTOutput.confirmed();
        status.textContent = '';
        // Hold the default output briefly across the separate TTS stream starting.
        if (output.context) audioTimer = setTimeout(clearAudio, 250);
      } catch (error) {
        if (speechId === id) {
          clearAudio();
          if (/^朗读已(停止|取消)/.test(error.message)) status.textContent = '';
          else offerAudio(text, lang, error.message);
        }
      } finally {
        if (speechId === id) clearTimeout(offerTimer);
        button.disabled = false;
      }
    }
    function sound(text, lang, small = false) {
      const b = node('button', small ? '' : 'sound'); b.type = 'button'; b.innerHTML = speaker; b.title = '朗读 ' + text; b.setAttribute('aria-label', '朗读 ' + text); b.addEventListener('click', () => read(text, lang, b)); return b;
    }
    function heading(text) {
      const row = node('div', 'word-row'); row.append(node('h2', 'word', text), sound(text, currentLang)); body.append(row);
    }
    function loading(text) {
      stop();
      currentText = text; currentLang = /[\u3400-\u9fff]/u.test(text) ? 'zh-CN' : 'en'; status.textContent = '';
      body.replaceChildren(); body.setAttribute('aria-busy', 'true'); heading(text);
      const label = node('p', 'hint', '正在翻译…'); label.setAttribute('role', 'status'); body.append(label, node('div', 'skeleton'), node('div', 'skeleton short'), status);
    }
    function section(label) { const s = node('div', 'section'); s.append(node('div', 'label', label)); body.append(s); return s; }
    function link(title, href, parent, className) {
      try { const u = new URL(href); if (u.protocol !== 'https:') return; } catch (_) { return; }
      const a = node('a', className, title); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; parent.append(a);
    }
    function render(result) {
      currentText = result.text; currentLang = result.sourceLang || 'en'; status.textContent = '';
      body.replaceChildren(); body.removeAttribute('aria-busy'); heading(result.text);
      if (result.phonetic) body.append(node('div', 'phonetic', result.phonetic));
      const translated = node('div', 'word-row'); translated.style.marginTop = '10px';
      const value = node('p', 'translation', result.translation); value.style.flex = '1'; value.style.margin = '0 0 4px';
      translated.append(value, sound(result.translation, result.targetLang || 'zh-CN')); body.append(translated);
      if (result.phrases?.length) {
        const s = section('常用搭配');
        result.phrases.slice(0, 2).forEach(phrase => { const p = node('div', 'phrase'); p.append(node('strong', '', phrase.text), node('span', '', phrase.translation), sound(phrase.text, 'en', true)); s.append(p); });
      }
      if (result.dictionary?.length) {
        const s = section('词义');
        result.dictionary.slice(0, 4).forEach(entry => { const p = node('div', 'meaning'); if (entry.partOfSpeech) p.append(node('span', 'pos', entry.partOfSpeech)); p.append(document.createTextNode((entry.terms || []).slice(0, 6).join('；'))); s.append(p); });
      }
      if (result.meanings?.length) {
        const details = node('details'); details.append(node('summary', '', '英文释义与例句'));
        result.meanings.slice(0, 3).forEach(entry => (entry.definitions || []).slice(0, 2).forEach(definition => {
          const p = node('p'); if (entry.partOfSpeech) p.append(node('span', 'pos', entry.partOfSpeech)); p.append(document.createTextNode(definition.definition)); details.append(p);
          if (definition.example) details.append(node('p', 'example', definition.example));
        })); body.append(details);
      }
      if (result.sourceLang === 'en' && result.targetLang === 'zh-CN' && /^[a-z]+(?:['-][a-z]+)?$/i.test(result.text) && !result.phrases?.length) body.append(node('p', 'hint', '暂未查到常用搭配。'));
      if (result.warnings?.length) body.append(node('p', 'hint', result.warnings.join(' ')));
      const footer = node('footer', 'footer');
      const copy = node('button', 'tool', '复制'); copy.style.fontSize = '11px'; copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(result.translation); status.textContent = '已复制译文'; }
        catch (_) { status.textContent = '复制受网页限制，可直接选中译文复制。'; }
      }); footer.append(copy);
      const provider = result.provider === 'youdao' ? 'youdao' : 'google';
      const primaryHost = provider === 'youdao' ? 'dict.youdao.com' : 'translate.google.com';
      (result.sources || []).filter(source => {
        try { return new URL(source.url).hostname !== primaryHost; } catch (_) { return false; }
      }).slice(0, 3).forEach(source => { link(source.name, source.url, footer); if (source.licenseUrl) link(source.license || '许可', source.licenseUrl, footer); });
      link(provider === 'youdao' ? '有道词典 ↗' : 'Google 翻译 ↗', QT.translationUrl(result.text, result.targetLang, provider), footer, 'google'); body.append(footer, status);
    }
    function error(message, retry) {
      body.replaceChildren(); body.removeAttribute('aria-busy'); heading(currentText); body.append(node('p', 'error', message));
      if (retry) { const b = node('button', 'retry', '重试'); b.type = 'button'; b.addEventListener('click', retry); body.append(b); }
      const footer = node('footer', 'footer');
      link('有道词典 ↗', QT.youdaoUrl(currentText), footer);
      link('Google 翻译 ↗', QT.googleUrl(currentText), footer);
      body.append(footer, status);
    }
    setFontSize(15); setWidth(360);
    return { element: host, loading, render, error, setFontSize, setWidth, stop };
  }
  globalThis.QTCard = Object.freeze({ create });
})();
