/* Online reader URLs preserve document links and never accept executable schemes. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function sourceHelpers() {
  const context = vm.createContext({
    URL, URLSearchParams,
    chrome: { runtime: { getURL: file => 'chrome-extension://test-reader/' + file } }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pdf-source.js'), 'utf8'), context);
  return context.QTPDF;
}

test('remote PDF URL keeps signed query data and parses its initial page and zoom', () => {
  const pdf = sourceHelpers();
  const url = 'https://papers.example.org/download?id=7&signature=a%2Fb%2Bc#page=12&zoom=135';
  const source = pdf.parseUrl(url);
  assert.equal(source.url, url);
  assert.equal(source.fetchUrl, url.split('#')[0]);
  assert.equal(source.page, 12);
  assert.equal(source.zoom, 1.35);
  assert.equal(new URL(source.fetchUrl).searchParams.get('signature'), 'a/b+c');
});

test('PDF links need no .pdf suffix and support readable encoded filenames', () => {
  const pdf = sourceHelpers();
  const extensionless = pdf.parseUrl('https://example.org/pdf/paper');
  assert.equal(extensionless.fetchUrl, 'https://example.org/pdf/paper');
  assert.equal(extensionless.page, 1);
  const named = pdf.parseUrl('https://example.org/papers/Deep%20Learning.pdf#zoom=page-width');
  assert.ok(named.name.includes('Deep Learning'));
  assert.equal(named.zoom, 'fit');
});

test('opening an online document rejects local paths, executable URLs and embedded credentials', () => {
  const pdf = sourceHelpers();
  for (const url of [
    'javascript:alert(1)', 'data:application/pdf;base64,abc', 'file:///mock/private.pdf',
    'chrome://settings', 'blob:https://example.org/id', 'https://dummy@example.org/private.pdf',
    'not a URL'
  ]) assert.throws(() => pdf.parseUrl(url), undefined, url);
});

test('reader links are portable across reload and keep nested document fragments intact', () => {
  const pdf = sourceHelpers();
  const documentUrl = 'https://example.org/Book%20One.pdf?token=sample%2Bvalue#page=2&zoom=150';
  const reader = pdf.readerUrl(documentUrl);
  assert.ok(reader.startsWith('chrome-extension://test-reader/reader.html#url='));
  const source = pdf.readReaderSource(reader);
  assert.equal(source.url, documentUrl);
  assert.equal(source.page, 2);
  assert.equal(source.zoom, 1.5);
  assert.equal(pdf.readReaderSource('chrome-extension://test-reader/reader.html'), null);
});

test('current PDF extraction unwraps other extension viewers without executing their pages', () => {
  const pdf = sourceHelpers();
  const target = 'https://papers.example.org/article.pdf?download=0#page=3';
  const wrapper = 'chrome-extension://scholar-viewer/viewer.html?file=' + encodeURIComponent(target);
  assert.equal(pdf.extractUrl(wrapper).url, target);
  const nested = 'chrome-extension://outer-viewer/index.html?url=' + encodeURIComponent(wrapper);
  assert.equal(pdf.extractUrl(nested).url, target);
  assert.equal(pdf.extractUrl(target).url, target);
  assert.equal(pdf.extractUrl('chrome://settings'), null);
  assert.equal(pdf.extractUrl('chrome-extension://other/options.html'), null);
  assert.equal(pdf.extractUrl('chrome-extension://other/viewer.html?file=javascript%3Aalert(1)'), null);
});
