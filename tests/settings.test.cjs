'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function shared() {
  const context = vm.createContext({ URL, URLSearchParams });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'shared.js'), 'utf8'), context);
  return context.QT;
}

test('output preparation defaults for existing settings and accepts only the four numeric choices', () => {
  const QT = shared();
  assert.equal(QT.sanitizeSettings({fontSize: 17}).warmupMs, 450);
  for (const warmupMs of [0, 450, 850, 1300]) {
    assert.equal(QT.sanitizeSettings({warmupMs}).warmupMs, warmupMs);
  }
  for (const warmupMs of ['0', null, 999999, -5, false]) {
    assert.equal(QT.sanitizeSettings({warmupMs}).warmupMs, 450);
  }
});

test('new and invalid provider settings select Youdao while preserving explicit Google choices', () => {
  const QT = shared();
  assert.equal(QT.DEFAULTS.provider, 'youdao');
  assert.equal(QT.sanitizeSettings().provider, 'youdao');
  assert.equal(QT.sanitizeSettings(null).provider, 'youdao');
  assert.equal(QT.sanitizeSettings({ provider: 'retired-service' }).provider, 'youdao');
  for (const provider of ['youdao', 'google', 'google-web']) {
    const settings = QT.sanitizeSettings({ provider, fontSize: 20, panelWidth: 420, enabled: false });
    assert.equal(settings.provider, provider);
    assert.equal(settings.fontSize, 20);
    assert.equal(settings.panelWidth, 420);
    assert.equal(settings.enabled, false);
  }
});

test('provider links encode selected content as data and follow the actual provider', () => {
  const QT = shared();
  const text = 'hello &word=wrong#fragment <tag>';
  const youdao = new URL(QT.translationUrl(text, 'zh-CN', 'youdao'));
  assert.equal(youdao.hostname, 'dict.youdao.com');
  assert.equal(youdao.searchParams.get('word'), text);
  assert.equal(youdao.hash, '');
  assert.equal(new URL(QT.youdaoUrl(text, 'ja')).searchParams.get('lang'), 'ja');
  const google = new URL(QT.translationUrl(text, 'en', 'google'));
  assert.equal(google.hostname, 'translate.google.com');
  assert.equal(google.searchParams.get('text'), text);
  assert.equal(google.searchParams.get('tl'), 'en');
  assert.equal(new URL(QT.translationUrl(text, 'en', 'google-web')).hostname, 'translate.google.com');
});

test('dictionary pronunciation is limited to short English lookups and strips only end punctuation', () => {
  const QT = shared();
  assert.equal(QT.pronunciationText('dexterous hand,', 'en-US'), 'dexterous hand');
  assert.equal(QT.pronunciationText('don’t', 'en'), "don't");
  assert.equal(QT.pronunciationText('high-dimensional probability.', 'en-GB'), 'high-dimensional probability');
  for (const text of ['https://example.org', 'hello&audio=secret', 'user@example.org', '中文', 'a'.repeat(101), 'word '.repeat(11)]) {
    assert.equal(QT.pronunciationText(text, 'en'), '');
  }
  assert.equal(QT.pronunciationText('study', 'zh-CN'), '');
});
