const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function engine(fetch) {
  const context = vm.createContext({ fetch, URL, URLSearchParams, AbortSignal, structuredClone });
  for (const file of ['collocations.js', 'translator.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context);
  }
  return { translator: context.QTTranslator, phrases: context.QTCollocations };
}
const response = body => ({ ok: true, status: 200, json: async () => body });
const googleResult = { sentences: [{ trans: '研究' }], src: 'en', dict: [{ pos: 'noun', terms: ['研究', '调查'] }] };

test('single English word combines translation, dictionary, collocations, and attribution', async () => {
  const requests = [];
  const { translator } = engine(async (url, options) => {
    requests.push({ url, options });
    if (url.includes('dictionaryapi.dev')) return response([{
      phonetic: '/rɪˈsɜːtʃ/', sourceUrls: ['https://en.wiktionary.org/wiki/research'],
      license: { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
      meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'An inquiry.', example: 'Research takes time.' }] }]
    }]);
    return response(googleResult);
  });
  const result = await translator.lookup('research', { provider: 'google' });
  assert.equal(result.translation, '研究');
  assert.equal(result.meanings[0].definitions[0].example, 'Research takes time.');
  assert.equal(result.phrases[0].text, 'carry out research');
  assert.equal(result.phrases.length, 2);
  assert.equal(requests.some(item => new URL(item.url).hostname === 'dict.youdao.com'), false);
  assert.equal(result.sources[1].license, 'CC BY-SA 3.0');
  assert.equal(requests.length, 2);
  assert.ok(requests.every(item => item.options.credentials === 'omit'));
});

test('source input is encoded as query data and never interpolated as an endpoint', async () => {
  let actual;
  const { translator } = engine(async url => { actual = new URL(url); return response(googleResult); });
  const text = 'hello &q=evil#fragment <script>alert(1)</script>';
  await translator.lookup(text, { provider: 'google' });
  assert.equal(actual.searchParams.get('q'), text);
  assert.equal(actual.hash, '');
});

test('a failed Google host automatically retries the alternate host', async () => {
  const hosts = [];
  const { translator } = engine(async url => {
    const host = new URL(url).hostname;
    hosts.push(host);
    if (host === 'translate.googleapis.com') throw new Error('network down');
    return response(googleResult);
  });
  const result = await translator.lookup('a research project', { provider: 'google' });
  assert.equal(result.translation, '研究');
  assert.deepEqual(hosts, ['translate.googleapis.com', 'translate.google.com']);
});

test('an unavailable optional dictionary preserves the main translation', async () => {
  const { translator } = engine(async url => {
    if (url.includes('dictionaryapi.dev')) return { ok: false, status: 404 };
    return response(googleResult);
  });
  const result = await translator.lookup('research', { provider: 'google' });
  assert.equal(result.translation, '研究');
  assert.equal(result.meanings.length, 0);
  assert.equal(result.warnings.length, 1);
  assert.equal(result.phrases.length, 2);
});

test('cached results avoid repeated network calls and cannot be mutated by callers', async () => {
  let calls = 0;
  const { translator } = engine(async () => { calls++; return response(googleResult); });
  const first = await translator.lookup('research project', { provider: 'google' });
  first.dictionary[0].terms[0] = 'changed';
  const second = await translator.lookup('research project', { provider: 'google' });
  assert.equal(calls, 1);
  assert.equal(second.cached, true);
  assert.equal(second.dictionary[0].terms[0], '研究');
  await translator.lookup('research project', { targetLang: 'ja', provider: 'google' });
  assert.equal(calls, 2);
});

test('invalid and oversized input is rejected before any network request', async () => {
  let calls = 0;
  const { translator } = engine(async () => { calls++; return response(googleResult); });
  await assert.rejects(translator.lookup('   '), /请先选中/);
  await assert.rejects(translator.lookup(null), /请先选中/);
  await assert.rejects(translator.lookup('a'.repeat(2001)), /2000/);
  assert.equal(calls, 0);
});

test('English output keeps inter-sentence whitespace', async () => {
  const { translator } = engine(async () => response({ sentences: [{ trans: 'Hello. ' }, { trans: 'Good morning.' }], src: 'zh-CN' }));
  const result = await translator.lookup('你好。早上好。', { targetLang: 'en', provider: 'google' });
  assert.equal(result.translation, 'Hello. Good morning.');
  assert.equal(result.phrases.length, 0);
});

test('curated phrases support common inflections and do not mix Chinese into Japanese output', () => {
  const { phrases } = engine(async () => { throw new Error('no request expected'); });
  assert.ok(phrases.size >= 100);
  assert.equal(phrases.get('algorithms')[0].text, 'regression algorithm');
  assert.equal(phrases.get('matrices')[0].text, 'a matrix product');
  assert.equal(phrases.get('research', 'ja').length, 0);
  assert.equal(phrases.get('unknownword').length, 0);
});

test('both translation routes failing yields an actionable Chinese error', async () => {
  const { translator } = engine(async () => { throw new Error('network down'); });
  await assert.rejects(translator.lookup('research project', { provider: 'google' }), /无法连接谷歌翻译.*切换谷歌备用线路/);
});

const phraseRow = (text, translation) => ({ phr: {
  headword: { l: { i: text } }, trs: [{ tr: { l: { i: translation } } }]
} });
const phraseResponse = rows => ({ phrs: { phrs: rows } });
const consequenceResult = { sentences: [{ trans: '结果' }], src: 'en' };

test('a word outside the local phrase library gets two supplied bilingual phrases and attribution', async () => {
  const requests = [];
  const { translator } = engine(async (url, options) => {
    const parsed = new URL(url);
    requests.push({ url: parsed, options });
    if (parsed.hostname === 'api.dictionaryapi.dev') return response([]);
    if (parsed.hostname === 'dict.youdao.com') return response(phraseResponse([
      phraseRow('as a consequence', '因此，结果'),
      phraseRow('in consequence', '因此；结果'),
      phraseRow('of no consequence', '无足轻重')
    ]));
    return response(consequenceResult);
  });
  const result = await translator.lookup('consequence', { provider: 'google' });
  assert.equal(result.translation, '结果');
  assert.deepEqual(JSON.parse(JSON.stringify(result.phrases)), [
    { text: 'as a consequence', translation: '因此，结果' },
    { text: 'in consequence', translation: '因此；结果' }
  ]);
  assert.ok(result.sources.some(source => source.name === '有道短语' && source.url.includes('word=consequence')));
  const request = requests.find(item => item.url.hostname === 'dict.youdao.com');
  assert.equal(request.url.searchParams.get('q'), 'consequence');
  assert.deepEqual(JSON.parse(request.url.searchParams.get('dicts')).dicts, [['phrs']]);
  assert.equal(request.options.credentials, 'omit');
});

for (const [label, onlineResponse] of [
  ['unavailable', () => { throw new Error('phrase service offline'); }],
  ['malformed', () => response({ phrs: { phrs: 'not an array' } })],
  ['empty', () => response({})]
]) {
  test(`${label} online phrases preserve the word translation`, async () => {
    const { translator } = engine(async url => {
      const host = new URL(url).hostname;
      if (host === 'dict.youdao.com') return onlineResponse();
      if (host === 'api.dictionaryapi.dev') return response([]);
      return response(consequenceResult);
    });
    const result = await translator.lookup('consequence', { provider: 'google' });
    assert.equal(result.translation, '结果');
    assert.equal(result.phrases.length, 0);
    assert.equal(result.sources.some(source => source.name === '有道短语'), false);
  });
}

test('duplicate, untranslated, single-word and HTML phrase rows are filtered before selecting two', async () => {
  const { translator } = engine(async url => {
    const host = new URL(url).hostname;
    if (host === 'api.dictionaryapi.dev') return response([]);
    if (host !== 'dict.youdao.com') return response(consequenceResult);
    return response(phraseResponse([
      null,
      phraseRow('as a consequence', '因此'),
      phraseRow(' AS A CONSEQUENCE ', '重复项'),
      phraseRow('consequence', '结果'),
      phraseRow('some consequence', ''),
      phraseRow('<b>bad phrase</b>', '错误项'),
      phraseRow('another phrase', '<b>错误项</b>'),
      phraseRow('in consequence', ['因此', '结果']),
      phraseRow('of no consequence', '无足轻重')
    ]));
  });
  const result = await translator.lookup('consequence', { provider: 'google' });
  assert.deepEqual(JSON.parse(JSON.stringify(result.phrases)), [
    { text: 'as a consequence', translation: '因此' },
    { text: 'in consequence', translation: '因此；结果' }
  ]);
});

test('selected multiword text and non-Chinese targets do not query the bilingual phrase service', async () => {
  const hosts = [];
  const { translator } = engine(async url => {
    const host = new URL(url).hostname;
    hosts.push(host);
    if (host === 'api.dictionaryapi.dev') return response([]);
    return response(consequenceResult);
  });
  const selectedPhrase = await translator.lookup('as a consequence', { provider: 'google' });
  const japanese = await translator.lookup('consequence', { targetLang: 'ja', provider: 'google' });
  const english = await translator.lookup('consequence', { targetLang: 'en', provider: 'google' });
  assert.equal(selectedPhrase.phrases.length, 0);
  assert.equal(japanese.phrases.length, 0);
  assert.equal(english.phrases.length, 0);
  assert.equal(hosts.includes('dict.youdao.com'), false);
});

const youdaoWord = {
  input: 'research', meta: { guessLanguage: 'eng', lang: 'eng', le: 'en' }, lang: 'eng',
  ec: { word: { 'return-phrase': 'research', usphone: 'ˈriːsɜːrtʃ', ukphone: 'rɪˈsɜːtʃ', trs: [
    { pos: 'n.', tran: '研究，探讨；研究工作，调查工作' },
    { pos: 'v.', tran: '研究，探索；为……收集资料，调查' }
  ] } },
  phrs: { word: 'research', phrs: [
    { headword: 'research and development', translation: '研究与开发' },
    { headword: 'scientific research', translation: '科学研究' },
    { headword: 'research project', translation: '研究项目' }
  ] }
};
const youdaoSentence = (input, translation, type = 'en2zh-CHS') => ({
  meta: { guessLanguage: type.startsWith('zh') ? 'zh' : 'eng' },
  fanyi: { input, type, tran: translation }
});
function providerEngine(youdao, google = googleResult) {
  const requests = [];
  const built = engine(async (url, options) => {
    const parsed = new URL(url);
    requests.push({ url: parsed, options });
    if (parsed.hostname === 'api.dictionaryapi.dev') return response([]);
    if (parsed.hostname === 'dict.youdao.com' && parsed.pathname === '/jsonapi_s') {
      return typeof youdao === 'function' ? youdao(parsed) : response(youdao);
    }
    if (parsed.hostname === 'translate.googleapis.com' || parsed.hostname === 'translate.google.com') return response(google);
    throw new Error('Unexpected request: ' + url);
  });
  return { ...built, requests };
}

test('Youdao is the default word source and supplies dictionary, phonetics and two phrases in one request', async () => {
  const { translator, requests } = providerEngine(youdaoWord);
  const result = await translator.lookup('research');
  assert.equal(result.provider, 'youdao');
  assert.ok(result.translation.includes('研究'));
  assert.ok(result.phonetic.includes('riːsɜːrtʃ'));
  assert.ok(result.dictionary.some(entry => entry.terms.some(term => term.includes('研究'))));
  assert.deepEqual(JSON.parse(JSON.stringify(result.phrases)), [
    { text: 'research and development', translation: '研究与开发' },
    { text: 'scientific research', translation: '科学研究' }
  ]);
  assert.ok(result.sources.some(source => source.name.includes('有道') && new URL(source.url).hostname === 'dict.youdao.com'));
  assert.equal(requests.filter(request => request.url.hostname.includes('google')).length, 0);
  assert.equal(requests.filter(request => request.url.hostname === 'dict.youdao.com').length, 1, 'Reuse phrases from the primary word lookup');
  assert.ok(requests.every(request => request.options.credentials === 'omit'));
});

for (const [label, input, translation] of [
  ['phrase', 'make a difference', '产生影响'],
  ['sentence', 'As a consequence, the algorithm converges to a global minimum.', '因此，该算法收敛到全局最小值。']
]) {
  test(`Youdao translates a full selected ${label} without querying Google`, async () => {
    const { translator, requests } = providerEngine(youdaoSentence(input, translation));
    const result = await translator.lookup(input);
    assert.equal(result.provider, 'youdao');
    assert.equal(result.translation, translation);
    assert.equal(result.sourceLang, 'en');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url.searchParams.get('q'), input);
  });
}

test('Youdao can return a Chinese-to-English sentence with the requested target', async () => {
  const { translator, requests } = providerEngine(youdaoSentence('你好世界', 'Hello world', 'zh-CHS2en'));
  const result = await translator.lookup('你好世界', { targetLang: 'en' });
  assert.equal(result.provider, 'youdao');
  assert.equal(result.translation, 'Hello world');
  assert.equal(result.sourceLang, 'zh-CN');
  assert.equal(result.targetLang, 'en');
  assert.equal(requests.length, 1);
});

test('a failed Youdao primary uses Google with truthful provider attribution and a fallback notice', async () => {
  const { translator, requests } = providerEngine(() => { throw new Error('Youdao offline'); });
  const result = await translator.lookup('A research project.');
  assert.equal(result.provider, 'google');
  assert.equal(result.translation, '研究');
  assert.ok(result.sources.some(source => source.name.includes('Google')));
  assert.ok(result.warnings.some(warning => warning.includes('有道') && warning.includes('Google')));
  assert.equal(requests[0].url.hostname, 'dict.youdao.com');
  assert.equal(requests[1].url.hostname, 'translate.googleapis.com');
});

test('a Youdao response for the wrong target is not presented as the requested translation', async () => {
  const text = 'A useful method.';
  const { translator } = providerEngine(youdaoSentence(text, '役に立つ方法。', 'en2ja'));
  const result = await translator.lookup(text, { targetLang: 'zh-CN' });
  assert.equal(result.provider, 'google');
  assert.equal(result.translation, '研究');
  assert.notEqual(result.translation, '役に立つ方法。');
});

test('a lexical response for a different echoed word is rejected instead of showing an unrelated definition', async () => {
  const unrelated = { input: 'bulking', meta: { input: 'bulking', guessLanguage: 'eng' }, ec: { word: { 'return-phrase': 'bulking', trs: [{ pos: 'n.', tran: '膨胀' }] } } };
  const { translator } = providerEngine(unrelated);
  const result = await translator.lookup('RESEARCH');
  assert.equal(result.provider, 'google');
  assert.equal(result.text, 'RESEARCH');
  assert.equal(result.translation, '研究');
  assert.notEqual(result.translation, '膨胀');
});

test('a silently truncated Youdao response cannot replace the full selected paragraph', async () => {
  const text = 'The complete paragraph must be translated. '.repeat(10).trim();
  const { translator, requests } = providerEngine(youdaoSentence(text.slice(0, 200), '这只是开头的一部分。'));
  const result = await translator.lookup(text);
  assert.equal(result.provider, 'google');
  assert.equal(result.text, text);
  assert.equal(result.translation, '研究');
  const googleRequest = requests.find(request => request.url.hostname === 'translate.googleapis.com');
  assert.equal(googleRequest.url.searchParams.get('q'), text);
});

test('long paragraphs bypass the length-limited Youdao route and send the complete text to Google', async () => {
  const text = 'The complete paragraph must be translated. '.repeat(15).trim();
  const { translator, requests } = providerEngine(() => { throw new Error('Long input must bypass Youdao'); });
  const result = await translator.lookup(text);
  assert.equal(result.provider, 'google');
  assert.equal(result.text, text);
  assert.ok(result.warnings.some(warning => warning.includes('有道') && warning.includes('Google')));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.hostname, 'translate.googleapis.com');
  assert.equal(requests[0].url.searchParams.get('q'), text);
});

test('Japanese targets go directly to a supported Google route and label that provider', async () => {
  const { translator, requests } = providerEngine(() => { throw new Error('Youdao should not be queried for this target'); }, { src: 'en', sentences: [{ trans: '役に立つ方法。' }] });
  const result = await translator.lookup('A useful method.', { targetLang: 'ja' });
  assert.equal(result.provider, 'google');
  assert.equal(result.translation, '役に立つ方法。');
  assert.equal(result.targetLang, 'ja');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.hostname, 'translate.googleapis.com');
});
