/* PDF source links stay in the local reader URL fragment; no relay service. */
(() => {
  'use strict';
  function parseUrl(raw) {
    if (typeof raw !== 'string' || !raw.trim() || raw.length > 16384) throw new Error('请粘贴完整的 HTTP 或 HTTPS PDF 链接。');
    let source;
    try { source = new URL(raw.trim()); } catch (_) { throw new Error('链接格式不正确，请粘贴以 https:// 或 http:// 开头的 PDF 链接。'); }
    if (!['http:', 'https:'].includes(source.protocol)) throw new Error('在线打开支持 HTTP / HTTPS 链接。本地 PDF 请使用「选择本地 PDF」。');
    if (source.username || source.password) throw new Error('请使用不包含用户名和密码的 PDF 链接，并先在原网站登录。');
    const view = new URLSearchParams(source.hash.slice(1));
    const pageValue = view.get('page');
    const page = /^\d+$/.test(pageValue || '') ? Math.max(1, Math.min(1000000, Number(pageValue))) : 1;
    const zoomValue = view.get('zoom')?.split(',')[0];
    let zoom = null;
    if (['page-width', 'page-fit', 'auto', 'fit'].includes(zoomValue)) zoom = 'fit';
    else if (/^\d+(?:\.\d+)?$/.test(zoomValue || '')) zoom = Math.max(0.25, Math.min(4, Number(zoomValue) / 100));
    const fetchURL = new URL(source.href); fetchURL.hash = '';
    let name = source.pathname.split('/').filter(Boolean).pop() || '在线文档';
    try { name = decodeURIComponent(name); } catch (_) { /* Keep malformed percent escapes readable. */ }
    name = name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 160) || '在线文档';
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    return { url: source.href, fetchUrl: fetchURL.href, name, page, zoom };
  }
  function extractUrl(raw) {
    if (typeof raw !== 'string') return null;
    let current = raw;
    const seen = new Set();
    const keys = ['url', 'file', 'src', 'pdf', 'pdfUrl', 'pdf_url', 'document', 'documentUrl', 'source'];
    for (let depth = 0; depth < 5; depth++) {
      let wrapper;
      try { wrapper = new URL(current); } catch (_) { return null; }
      if (seen.has(wrapper.href)) return null;
      seen.add(wrapper.href);
      if (!['http:', 'https:', 'chrome-extension:'].includes(wrapper.protocol)) return null;
      let nested = null;
      const viewer = wrapper.protocol === 'chrome-extension:' || /(?:^|\/)(?:viewer|reader|gview|view|index)(?:\.html?)?$/i.test(wrapper.pathname);
      for (const params of viewer ? [wrapper.searchParams, new URLSearchParams(wrapper.hash.slice(1))] : []) {
        for (const key of keys) {
          let candidate = params.get(key);
          if (!candidate) continue;
          // A few viewers encode their file parameter twice. Only decode an
          // encoded scheme, preserving signed query strings in normal URLs.
          for (let n = 0; n < 2 && /^(?:https?|chrome-extension)%3a/i.test(candidate); n++) {
            try { candidate = decodeURIComponent(candidate); } catch (_) { break; }
          }
          if (/^(?:https?|chrome-extension):\/\//i.test(candidate)) { nested = candidate; break; }
        }
        if (nested) break;
      }
      if (nested) {
        const documentURL = new URL(nested);
        if (!documentURL.hash && /^#(?:page|zoom)=/i.test(wrapper.hash)) documentURL.hash = wrapper.hash;
        current = documentURL.href;
        continue;
      }
      try { return parseUrl(wrapper.href); } catch (_) { return null; }
    }
    return null;
  }
  function readerUrl(raw) {
    const source = parseUrl(raw);
    return chrome.runtime.getURL('reader.html') + '#url=' + encodeURIComponent(source.url);
  }
  function readReaderSource(href) {
    let reader;
    try { reader = new URL(href); } catch (_) { return null; }
    const raw = new URLSearchParams(reader.hash.slice(1)).get('url') || reader.searchParams.get('url');
    return raw ? parseUrl(raw) : null;
  }
  globalThis.QTPDF = Object.freeze({ parseUrl, extractUrl, readerUrl, readReaderSource });
})();
