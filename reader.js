import * as pdfjs from './vendor/pdfjs/build/pdf.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/build/pdf.worker.mjs', import.meta.url).href;
const $ = (id) => document.getElementById(id);
const pagesElement = $('pages');
const records = [];
const wanted = new Set();
let pdf = null;
let loadingTask = null;
let documentGeneration = 0;
let scaleRevision = 0;
let activeRenders = 0;
let baseWidth = 612;
let baseHeight = 792;
let scale = 1;
let currentPage = 1;
let scrollFrame = 0;
let resizeTimer = 0;
let messageTimer = 0;
let passwordCallback = null;
let dragDepth = 0;
let opening = false;
let currentSource = null;

function message(text, error = false, duration = 0) {
  clearTimeout(messageTimer);
  $('reader-message').textContent = text;
  $('reader-message').classList.toggle('error', error);
  $('reader-message').hidden = !text;
  if (duration) messageTimer = setTimeout(() => message(''), duration);
}

function fitScale() {
  return Math.max(0.25, Math.min(2.5, (document.documentElement.clientWidth - 72) / baseWidth));
}

function setPageSize(record, page = record.page) {
  const width = page ? page.getViewport({ scale: 1 }).width : baseWidth;
  const height = page ? page.getViewport({ scale: 1 }).height : baseHeight;
  record.element.style.width = `${Math.floor(width * scale)}px`;
  record.element.style.height = `${Math.floor(height * scale)}px`;
  record.element.style.setProperty('--scale-factor', scale);
  record.element.style.setProperty('--user-unit', page?.userUnit || 1);
}

function releasePage(record) {
  record.revision = -1;
  record.renderTask?.cancel();
  record.textLayer?.cancel();
  record.renderTask = null;
  record.textLayer = null;
  if (record.canvas) {
    record.canvas.width = 0;
    record.canvas.height = 0;
    record.canvas.remove();
    record.canvas = null;
  }
  record.layer?.remove();
  record.layer = null;
  record.element.dataset.rendered = 'false';
  // PDFPageProxy cleanup only after rendering settles; the DOM/canvas memory is freed immediately.
  if (!record.rendering) record.page?.cleanup();
}

async function renderPage(record) {
  const generation = documentGeneration;
  const revision = scaleRevision;
  record.rendering = true;
  record.revision = revision;
  activeRenders += 1;
  try {
    const page = record.page || await pdf.getPage(record.number);
    record.page = page;
    if (generation !== documentGeneration || revision !== scaleRevision || !wanted.has(record)) return;
    setPageSize(record, page);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    // Keep high-DPI rendering sharp while bounding canvas memory on large books.
    const pixelRatio = Math.max(0.5, Math.min(devicePixelRatio || 1, 1.7, Math.sqrt(6_000_000 / (viewport.width * viewport.height))));
    canvas.width = Math.max(1, Math.floor(viewport.width * pixelRatio));
    canvas.height = Math.max(1, Math.floor(viewport.height * pixelRatio));
    canvas.setAttribute('aria-hidden', 'true');
    record.canvas = canvas;
    record.element.append(canvas);
    const context = canvas.getContext('2d', { alpha: false });
    record.renderTask = page.render({
      canvasContext: context,
      viewport,
      transform: pixelRatio === 1 ? null : [pixelRatio, 0, 0, pixelRatio, 0, 0],
      background: 'rgb(255,255,255)',
    });
    await record.renderTask.promise;
    record.renderTask = null;
    if (generation !== documentGeneration || revision !== scaleRevision || record.revision !== revision) return;
    const layer = document.createElement('div');
    layer.className = 'textLayer';
    record.layer = layer;
    record.element.append(layer);
    record.textLayer = new pdfjs.TextLayer({
      textContentSource: page.streamTextContent({ includeMarkedContent: true }),
      container: layer,
      viewport,
    });
    await record.textLayer.render();
    if (generation !== documentGeneration || revision !== scaleRevision || record.revision !== revision) return;
    record.element.dataset.rendered = 'true';
    record.placeholder.textContent = '';
    if (record.number === 1 && !layer.querySelector('span')) {
      message('这一页没有可选择的文字。扫描版 PDF 需要先进行文字识别。', false, 6500);
    }
  } catch (error) {
    if (generation === documentGeneration && revision === scaleRevision && !['RenderingCancelledException', 'AbortException'].includes(error?.name)) {
      record.placeholder.textContent = `第 ${record.number} 页加载失败，滚动后可重试`;
      record.failedRevision = revision;
      console.warn('PDF page render failed:', error);
    }
  } finally {
    record.rendering = false;
    activeRenders = Math.max(0, activeRenders - 1);
    if (record.revision < 0) record.page?.cleanup();
    pumpQueue();
  }
}

function pumpQueue() {
  if (!pdf || activeRenders >= 2) return;
  const candidates = [...wanted].filter((record) => !record.rendering && record.element.dataset.rendered !== 'true' && record.failedRevision !== scaleRevision);
  candidates.sort((a, b) => Math.abs(a.number - currentPage) - Math.abs(b.number - currentPage));
  for (const record of candidates.slice(0, Math.max(0, 2 - activeRenders))) renderPage(record);
}

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const record = records[Number(entry.target.dataset.pageNumber) - 1];
    if (!record || record.element !== entry.target) continue;
    if (entry.isIntersecting) {
      wanted.add(record);
      record.failedRevision = undefined;
    } else {
      wanted.delete(record);
      releasePage(record);
    }
  }
  pumpQueue();
}, { rootMargin: '1200px 200px' });

function updateVisiblePage() {
  scrollFrame = 0;
  if (!pdf) return;
  const top = $('navigation').getBoundingClientRect().bottom + 30;
  // IntersectionObserver updates asynchronously after large page jumps. Derive
  // the visible page directly from ordered placeholders so the page field and
  // previous/next controls never use the old intersection set.
  let lower = 0;
  let upper = records.length - 1;
  while (lower < upper) {
    const middle = Math.floor((lower + upper) / 2);
    if (records[middle].element.getBoundingClientRect().bottom < top) lower = middle + 1;
    else upper = middle;
  }
  if (records[lower]) currentPage = records[lower].number;
  if (document.activeElement !== $('page-number')) $('page-number').value = currentPage;
  $('previous-page').disabled = currentPage <= 1;
  $('next-page').disabled = currentPage >= pdf.numPages;
}

function goToPage(number) {
  if (!pdf) return;
  const parsed = Math.floor(Number(number));
  const safeNumber = Number.isFinite(parsed) ? Math.max(1, Math.min(pdf.numPages, parsed)) : currentPage;
  currentPage = safeNumber;
  $('page-number').value = safeNumber;
  records[safeNumber - 1].element.scrollIntoView({ block: 'start', behavior: 'instant' });
  window.scrollBy(0, -($('navigation').getBoundingClientRect().bottom + 16));
  updateVisiblePage();
}

function applyZoom() {
  if (!pdf) return;
  const anchor = records[currentPage - 1];
  const anchorTop = anchor?.element.getBoundingClientRect().top || 0;
  const previousScale = scale;
  scale = $('zoom').value === 'fit' ? fitScale() : Number($('zoom').value);
  if (!scale || scale === previousScale) return;
  scaleRevision += 1;
  for (const record of records) {
    releasePage(record);
    setPageSize(record);
  }
  if (anchor) window.scrollBy(0, anchor.element.getBoundingClientRect().top - anchorTop);
  // Intersection callbacks reconcile the updated page geometry on the next frame.
  requestAnimationFrame(() => { updateVisiblePage(); pumpQueue(); });
}

function stepZoom(direction) {
  const levels = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5];
  const next = direction > 0 ? levels.find((level) => level > scale + 0.02) : [...levels].reverse().find((level) => level < scale - 0.02);
  if (!next) return;
  if (!$('zoom').querySelector(`option[value="${next}"]`)) {
    $('zoom').add(new Option(`${Math.round(next * 100)}%`, String(next)));
  }
  $('zoom').value = String(next);
  applyZoom();
}

async function openFile(file) {
  if (!file) return;
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    message('请选择 PDF 文件。', true, 5000);
    return;
  }
  await openSource({ file });
}

function setBusy(value) {
  opening = value;
  $('cancel-open').hidden = !value;
  $('load-progress').hidden = !value;
  if (value) $('load-progress').removeAttribute('value');
}

function sizeLabel(bytes) {
  return Number.isFinite(bytes) && bytes > 0 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : '';
}

function setAddress(source) {
  const hash = source ? `#url=${encodeURIComponent(source.url)}` : '';
  history.replaceState(null, '', location.pathname + hash);
}

function applySourceZoom(value) {
  if (value === 'fit') { $('zoom').value = 'fit'; return; }
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < .25 || numeric > 4) return;
  const zoom = String(numeric);
  if (![...$('zoom').options].some(option => option.value === zoom)) $('zoom').add(new Option(`${Math.round(numeric * 100)}%`, zoom));
  $('zoom').value = zoom;
}

function pdfError(error, remote) {
  if (!remote) {
    const labels = {
      InvalidPDFException: 'PDF 文件损坏或格式无效，请尝试其他文件。',
      MissingPDFException: '无法读取这份文件，请重新选择。',
      PasswordException: '未能打开加密 PDF，请重新选择文件并输入正确密码。',
    };
    return labels[error?.name] || `打开 PDF 失败：${error?.message || '请重新选择文件'}`;
  }
  if ([401, 403].includes(error?.status)) return '原网站暂未允许读取这份 PDF。请先点击「原 PDF」登录或确认访问权限，再重试。';
  if (error?.status === 404 || error?.missing) return 'PDF 链接已失效或文件不存在，请点击「原 PDF」检查链接。';
  if (error?.name === 'InvalidPDFException') return '链接返回的不是可阅读的 PDF，可能是网页或登录页面。请点击「原 PDF」检查，或换用 PDF 直链。';
  if (error?.name === 'PasswordException') return '未能打开加密 PDF，请重新打开链接并输入正确密码。';
  return '无法从原网站读取 PDF。请先点击「原 PDF」确认链接可以打开，再重试；也可以选择本地文件。';
}

async function openRemote(value) {
  let source;
  try { source = QTPDF.extractUrl(value) || QTPDF.parseUrl(value); }
  catch (error) { message(error.message || '请输入有效的 PDF 链接。', true, 6500); return false; }
  $('pdf-url').value = source.url;
  await openSource({ remote: source });
  return true;
}

async function openSource(descriptor) {
  const { file, remote } = descriptor;
  const generation = ++documentGeneration;
  observer.disconnect();
  wanted.clear();
  for (const record of records) releasePage(record);
  records.length = 0;
  pagesElement.replaceChildren();
  pagesElement.hidden = true;
  $('navigation').hidden = true;
  if ($('password-dialog').open) $('password-dialog').close();
  passwordCallback = null;
  const previousTask = loadingTask;
  loadingTask = null;
  pdf = null;
  currentSource = descriptor;
  setAddress(remote);
  $('open-original').hidden = !remote;
  if (remote) {
    $('open-original').href = remote.url;
    $('open-original').title = remote.url;
    applySourceZoom(remote.zoom);
  } else {
    $('open-original').removeAttribute('href');
    $('open-original').removeAttribute('title');
  }
  $('file-name').textContent = remote ? remote.name : file.name;
  const locationLabel = remote ? new URL(remote.fetchUrl).hostname : '本地文件';
  let knownSize = file?.size || 0;
  $('document-info').textContent = [sizeLabel(knownSize), locationLabel].filter(Boolean).join(' · ');
  $('welcome').hidden = true;
  setBusy(true);
  message(remote ? '正在从原网站打开 PDF…' : '正在打开 PDF…');
  try {
    await previousTask?.destroy();
    if (generation !== documentGeneration) return;
    const input = remote ? {
      url: remote.fetchUrl,
      withCredentials: true,
      rangeChunkSize: 262144,
      disableAutoFetch: true,
      disableStream: true,
      docBaseUrl: remote.fetchUrl,
    } : { data: new Uint8Array(await file.arrayBuffer()) };
    if (generation !== documentGeneration) return;
    const task = pdfjs.getDocument({
      ...input,
      cMapUrl: new URL('./vendor/pdfjs/cmaps/', import.meta.url).href,
      cMapPacked: true,
      standardFontDataUrl: new URL('./vendor/pdfjs/standard_fonts/', import.meta.url).href,
      wasmUrl: new URL('./vendor/pdfjs/wasm/', import.meta.url).href,
      iccUrl: new URL('./vendor/pdfjs/iccs/', import.meta.url).href,
      isEvalSupported: false,
      enableXfa: false,
    });
    loadingTask = task;
    task.onProgress = ({ loaded, total }) => {
      if (generation !== documentGeneration || !opening) return;
      if (Number.isFinite(total) && total > 0) {
        knownSize = total;
        $('load-progress').value = Math.min(1, loaded / total);
        $('document-info').textContent = `${locationLabel} · 正在读取 ${Math.min(100, Math.round(loaded / total * 100))}%`;
      }
    };
    task.onPassword = (callback, reason) => {
      if (generation !== documentGeneration) return;
      passwordCallback = callback;
      $('password-hint').textContent = reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD ? '密码不正确，请重新输入。' : '请输入文档打开密码。';
      $('pdf-password').value = '';
      if (!$('password-dialog').open) $('password-dialog').showModal();
      $('pdf-password').focus();
    };
    const document = await task.promise;
    if (generation !== documentGeneration) { await document.destroy(); return; }
    pdf = document;
    const firstPage = await pdf.getPage(1);
    if (generation !== documentGeneration) return;
    const firstViewport = firstPage.getViewport({ scale: 1 });
    baseWidth = firstViewport.width;
    baseHeight = firstViewport.height;
    scale = $('zoom').value === 'fit' ? fitScale() : Number($('zoom').value);
    currentPage = 1;
    scaleRevision += 1;
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const element = window.document.createElement('section');
      element.className = 'pdf-page';
      element.dataset.pageNumber = number;
      element.dataset.rendered = 'false';
      element.setAttribute('aria-label', `第 ${number} 页`);
      const placeholder = window.document.createElement('div');
      placeholder.className = 'page-placeholder';
      placeholder.textContent = `第 ${number} 页`;
      element.append(placeholder);
      const record = { number, element, placeholder, page: number === 1 ? firstPage : null, revision: -1, rendering: false };
      records.push(record);
      setPageSize(record);
      pagesElement.append(element);
      observer.observe(element);
    }
    $('welcome').hidden = true;
    pagesElement.hidden = false;
    $('navigation').hidden = false;
    $('page-number').max = pdf.numPages;
    $('page-number').value = 1;
    $('page-count').textContent = pdf.numPages;
    $('document-info').textContent = [pdf.numPages + ' 页', sizeLabel(knownSize), remote ? locationLabel : '文件未上传'].filter(Boolean).join(' · ');
    setBusy(false);
    message('');
    window.scrollTo(0, 0);
    if (remote?.page > 1) goToPage(remote.page);
    else updateVisiblePage();
  } catch (error) {
    if (generation !== documentGeneration) return;
    pdf = null;
    pagesElement.hidden = true;
    $('welcome').hidden = false;
    $('navigation').hidden = true;
    setBusy(false);
    message(pdfError(error, !!remote), true);
    console.warn('PDF open failed:', error);
  }
}

function cancelOpening(text = '已取消打开 PDF。') {
  documentGeneration += 1;
  passwordCallback = null;
  if ($('password-dialog').open) $('password-dialog').close();
  loadingTask?.destroy().catch(() => {});
  loadingTask = null;
  pdf = null;
  setBusy(false);
  $('welcome').hidden = false;
  $('pages').hidden = true;
  $('navigation').hidden = true;
  message(text, false, 4500);
}

$('choose-file').addEventListener('click', () => $('file-input').click());
$('open-file').addEventListener('click', () => $('file-input').click());
$('file-input').addEventListener('change', (event) => { openFile(event.target.files[0]); event.target.value = ''; });
$('pdf-url-form').addEventListener('submit', event => { event.preventDefault(); openRemote($('pdf-url').value); });
$('open-url-dialog').addEventListener('click', () => {
  $('pdf-url-dialog-input').value = currentSource?.remote?.url || $('pdf-url').value;
  $('url-dialog-hint').textContent = '粘贴 PDF 链接，直接在轻译中阅读。';
  $('url-dialog').showModal();
  $('pdf-url-dialog-input').focus();
  $('pdf-url-dialog-input').select();
});
$('pdf-url-dialog-form').addEventListener('submit', event => {
  event.preventDefault();
  try { QTPDF.extractUrl($('pdf-url-dialog-input').value) || QTPDF.parseUrl($('pdf-url-dialog-input').value); }
  catch (error) { $('url-dialog-hint').textContent = error.message || '请输入有效的 PDF 链接。'; return; }
  $('url-dialog').close();
  openRemote($('pdf-url-dialog-input').value);
});
$('cancel-url-dialog').addEventListener('click', () => $('url-dialog').close());
$('cancel-open').addEventListener('click', () => cancelOpening());
$('previous-page').addEventListener('click', () => goToPage(currentPage - 1));
$('next-page').addEventListener('click', () => goToPage(currentPage + 1));
$('page-number').addEventListener('change', (event) => goToPage(event.target.value));
$('page-number').addEventListener('keydown', (event) => { if (event.key === 'Enter') { goToPage(event.target.value); event.target.blur(); } });
$('zoom').addEventListener('change', applyZoom);
$('zoom-in').addEventListener('click', () => stepZoom(1));
$('zoom-out').addEventListener('click', () => stepZoom(-1));
window.addEventListener('scroll', () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateVisiblePage); }, { passive: true });
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if ($('zoom').value === 'fit') applyZoom(); }, 150); });
window.addEventListener('dragenter', (event) => {
  if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); dragDepth += 1; $('drop-overlay').hidden = false; }
});
window.addEventListener('dragover', (event) => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
window.addEventListener('dragleave', (event) => { if (event.dataTransfer.types.includes('Files')) { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('drop-overlay').hidden = true; } });
window.addEventListener('drop', (event) => { event.preventDefault(); dragDepth = 0; $('drop-overlay').hidden = true; openFile(event.dataTransfer.files[0]); });
$('password-form').addEventListener('submit', (event) => { event.preventDefault(); const callback = passwordCallback; passwordCallback = null; $('password-dialog').close(); callback?.($('pdf-password').value); });
function cancelPassword(event) {
  event?.preventDefault();
  cancelOpening('已取消打开加密 PDF。');
}
$('cancel-password').addEventListener('click', cancelPassword);
$('password-dialog').addEventListener('cancel', cancelPassword);
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  documentGeneration += 1;
  loadingTask?.destroy().catch(() => {});
});

try {
  const initial = QTPDF.readReaderSource(location.href);
  if (initial) openRemote(initial.url);
} catch (error) { message(error.message || 'PDF 链接无效，请重新输入。', true); }
