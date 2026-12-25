const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const localUS = { voiceName: 'Local English', lang: 'en-US', remote: false };
const localUK = { voiceName: 'UK English', lang: 'en-GB', remote: false };
const remoteUS = { voiceName: 'Network English', lang: 'en-US', remote: true };
const localCN = { voiceName: 'Local Chinese', lang: 'zh-CN', remote: false };
const sample = { text: 'dexterous hand,', lang: 'en-US' };
// A fake clock must never hide a pending message behind a real-time sleep.
const settled = promise => Promise.race([promise, new Promise(resolve => setImmediate(resolve))]);

function background({ delayVoices = false, initialSettings, voices = [localUS] } = {}) {
  const listeners = {};
  const event = name => ({ addListener: listener => { listeners[name] = listener; } });
  const state = { settings: structuredClone(initialSettings), menu: [], stops: 0, utterances: [], voiceRequests: [], timers: new Map(), badge: '' };
  state.voices = voices;
  state.discoveryCount = 0;
  let timerId = 0, now = 0;
  function tick(ms) {
    const end = now + ms;
    // Process nested timeouts in order, observing clearTimeout between callbacks.
    for (let n = 0; n < 50; n++) {
      const next = [...state.timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) { now = end; return; }
      const [id, { callback, at }] = next;
      now = at;
      state.timers.delete(id);
      callback();
    }
    assert.fail('Unexpected timer loop');
  }
  const chrome = {
    runtime: {
      id: 'test-extension', lastError: undefined,
      getURL: file => `chrome-extension://test-extension/${file}`,
      onMessage: event('message'), onInstalled: event('installed'), onStartup: event('startup')
    },
    storage: {
      local: {
        get: async () => ({ settings: structuredClone(state.settings) }),
        set: async value => { state.settings = structuredClone(value.settings); }
      },
      session: { setAccessLevel: async () => {} }
    },
    action: {
      setBadgeText: async ({ text }) => { state.badge = text; },
      setBadgeBackgroundColor: async () => {}, setTitle: async () => {}
    },
    contextMenus: {
      removeAll: async () => { state.menu = []; },
      create: (item, callback) => { state.menu.push(structuredClone(item)); callback?.(); },
      onClicked: event('contextmenu')
    },
    commands: { onCommand: event('command') },
    tts: {
      getVoices: callback => {
        state.discoveryCount++;
        if (delayVoices) state.voiceRequests.push(callback);
        else callback(state.voices);
      },
      speak: (text, options, callback) => { state.utterances.push({ text, options }); callback?.(); },
      stop: () => { state.stops++; }
    }
  };
  const context = vm.createContext({
    chrome, URL, URLSearchParams, AbortSignal, structuredClone,
    setTimeout: (callback, ms) => { const id = ++timerId; state.timers.set(id, { callback, at: now + ms }); return id; },
    clearTimeout: id => state.timers.delete(id),
    fetch: () => { throw new Error('Unexpected network request in background behavior test'); }
  });
  const root = path.resolve(__dirname, '..');
  context.importScripts = (...files) => files.forEach(file => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file }));
  vm.runInContext(fs.readFileSync(path.join(root, 'background.js'), 'utf8'), context, { filename: 'background.js' });
  const request = (type, payload = {}) => new Promise(resolve => {
    const keepAlive = listeners.message({ qt: true, type, ...payload }, { id: chrome.runtime.id }, resolve);
    assert.equal(keepAlive, true);
  });
  const emit = (index, type, extra = {}) => state.utterances[index].options.onEvent({ type, ...extra });
  return {
    state, request, emit, tick,
    installed: details => listeners.installed(details),
    startup: () => listeners.startup(),
    command: () => listeners.command('toggle-enabled'),
    releaseVoices: () => state.voiceRequests.shift()(state.voices)
  };
}

test('closing an idle card does not stop speech owned by another reader', async () => {
  const app = background();
  assert.equal((await app.request('stop-speech')).ok, true);
  assert.equal((await app.request('stop-speech')).ok, true);
  assert.equal(app.state.stops, 0);
});

test('closing after our speech starts stops it once', async () => {
  const app = background();
  const speaking = app.request('speak', { text: 'research', lang: 'en-US' });
  assert.equal(app.state.utterances.length, 1);
  app.emit(0, 'start');
  assert.equal((await speaking).ok, true);
  await app.request('stop-speech');
  await app.request('stop-speech');
  assert.equal(app.state.stops, 1);
  assert.equal(app.state.timers.size, 0);
});

test('closing another card cannot cancel this card while waiting or playing', async () => {
  const app = background();
  const speaking = app.request('speak', { ...sample, owner: 'b' });
  await app.request('stop-speech', { owner: 'a' });
  assert.equal(await settled(speaking), undefined);
  app.emit(0, 'word');
  assert.equal((await speaking).ok, true);
  await app.request('stop-speech', { owner: 'a' });
  assert.equal(app.state.stops, 0);
  await app.request('stop-speech', { owner: 'b' });
  assert.equal(app.state.stops, 1);
});

test('a network voice advertising start is stopped after a missing confirmation', async () => {
  const app = background({ voices: [localCN, { ...remoteUS, eventTypes: ['start', 'end'] }] });
  const speaking = app.request('speak', sample);
  app.tick(9000);
  assert.match((await speaking).error, /未收到网络语音/);
  assert.equal(app.state.stops, 1);
  app.emit(0, 'start');
  await app.request('stop-speech');
  assert.equal(app.state.stops, 1);
});

for (const terminal of ['end', 'interrupted', 'cancelled', 'error']) {
  test(`the ${terminal} event releases speech ownership`, async () => {
    const app = background();
    const speaking = app.request('speak', { text: 'research', lang: 'en-US' });
    app.emit(0, 'start');
    await speaking;
    app.emit(0, terminal, { errorMessage: 'test engine error' });
    await app.request('stop-speech');
    assert.equal(app.state.stops, 0);
    assert.equal(app.state.timers.size, 0);
  });
}

test('closing while voice discovery is pending prevents late speech', async () => {
  const app = background({ delayVoices: true });
  const speaking = app.request('speak', { text: 'research', lang: 'en-US' });
  assert.equal(app.state.voiceRequests.length, 1);
  await app.request('stop-speech');
  const response = await settled(speaking);
  assert.equal(response?.ok, false);
  assert.equal(app.state.timers.size, 0);
  app.releaseVoices();
  assert.match(response.error, /已取消/);
  assert.equal(app.state.utterances.length, 0);
  assert.equal(app.state.stops, 0);
});

test('a replaced utterance cannot release ownership of the latest utterance', async () => {
  const app = background();
  const first = app.request('speak', { text: 'first', lang: 'en-US' });
  app.emit(0, 'start'); await first;
  const second = app.request('speak', { text: 'second', lang: 'en-US' });
  app.emit(1, 'start'); await second;
  app.emit(0, 'interrupted');
  await app.request('stop-speech');
  assert.equal(app.state.stops, 1);
});

for (const type of ['cancelled', 'interrupted']) {
  test(type + ' before start immediately stops waiting without replay', async () => {
    const app = background({ voices: [localUS, localUK] });
    const speaking = app.request('speak', sample);
    app.emit(0, type);
    const response = await settled(speaking);
    assert.equal(response?.ok, false);
    assert.match(response.error, /已停止/);
    assert.equal(app.state.timers.size, 0);
    assert.equal(app.state.utterances.length, 1);
  });
}

for (const type of ['start', 'word', 'sentence', 'marker', 'resume', 'end']) {
  test('the first ' + type + ' event confirms playback even without a distinct start', async () => {
    const app = background();
    const speaking = app.request('speak', sample);
    assert.equal(await settled(speaking), undefined, 'speak() acceptance does not confirm audio');
    app.emit(0, type);
    const response = await settled(speaking);
    assert.equal(response?.data?.speaking, true);
    assert.equal(app.state.timers.size, 0);
    if (type !== 'end') app.emit(0, 'end');
    await app.request('stop-speech');
    assert.equal(app.state.stops, 0);
  });
}

test('local voices are used immediately, with exact locale preferred within local voices', async () => {
  for (const voices of [[remoteUS, localCN, localUK], [remoteUS, localCN, localUK, localUS]]) {
    const app = background({ voices });
    const speaking = app.request('speak', sample);
    assert.equal(app.state.utterances.length, 1);
    assert.equal(app.state.utterances[0].options.voiceName, voices.at(-1).voiceName);
    assert.equal(app.state.utterances[0].text, sample.text);
    app.emit(0, 'start');
    assert.equal((await speaking).data.remote, false);
    app.emit(0, 'end');
    assert.equal(app.state.discoveryCount, 1);
  }
});

for (const voices of [[], [localCN], [remoteUS]]) {
  test('voice list initially contains ' + (voices[0]?.voiceName || 'nothing') + ' and a local voice appears on refresh', async () => {
    const app = background({ voices });
    const speaking = app.request('speak', sample);
    app.tick(349);
    assert.equal(app.state.utterances.length, 0);
    assert.equal(app.state.discoveryCount, 1);
    app.state.voices = [remoteUS, localUS];
    app.tick(1);
    assert.equal(app.state.discoveryCount, 2);
    assert.equal(app.state.utterances[0].options.voiceName, localUS.voiceName);
    app.emit(0, 'end');
    assert.equal((await speaking).data.remote, false);
    assert.equal(app.state.timers.size, 0);
  });
}

test('a missing language is reported only after a second check', async () => {
  const app = background({ voices: [localCN] });
  const speaking = app.request('speak', sample);
  app.tick(350);
  assert.equal(app.state.discoveryCount, 2);
  assert.equal((await settled(speaking))?.ok, false);
  assert.equal(app.state.utterances.length, 0);
  assert.equal(app.state.timers.size, 0);
});

test('replacing speech during a cold start cancels the deferred voice check', async () => {
  const app = background({ voices: [remoteUS] });
  const first = app.request('speak', sample);
  app.state.voices = [localCN];
  const second = app.request('speak', { text: '灵巧的手', lang: 'zh-CN' });
  assert.equal((await settled(first))?.ok, false);
  app.emit(0, 'start');
  assert.equal((await settled(second))?.data?.speaking, true);
  assert.equal(app.state.timers.size, 0);
  app.tick(350);
  assert.equal(app.state.discoveryCount, 2);
  assert.deepEqual(app.state.utterances.map(item => item.text), ['灵巧的手']);
  app.emit(0, 'end');
});

test('stalled voice discovery times out and discards a late callback', async () => {
  const app = background({ delayVoices: true });
  const speaking = app.request('speak', sample);
  app.tick(30000);
  assert.equal((await settled(speaking))?.ok, false);
  app.releaseVoices();
  assert.equal(app.state.utterances.length, 0);
  assert.equal(app.state.timers.size, 0);
});

test('a remote voice can start after the old 4.5-second cutoff', async () => {
  const app = background({ voices: [remoteUS] });
  const speaking = app.request('speak', sample);
  app.tick(350);
  assert.equal(app.state.utterances.length, 1);
  app.tick(4501);
  assert.equal(await settled(speaking), undefined);
  app.emit(0, 'start');
  assert.equal((await speaking).data.remote, true);
  app.emit(0, 'end');
  assert.equal(app.state.utterances.length, 1);
  assert.equal(app.state.timers.size, 0);
});

test('an accepted request with no playback events reports uncertainty, with no automatic replay', async () => {
  const app = background({ voices: [remoteUS] });
  const speaking = app.request('speak', sample);
  app.tick(30000);
  const response = await settled(speaking);
  assert.equal(response?.ok, false);
  assert.match(response.error, /未.*确认|无法.*确认/);
  assert.equal(app.state.utterances.length, 1);
  assert.equal(app.state.timers.size, 0);
});

test('stop-speech settles an outstanding request without an engine event', async () => {
  const app = background();
  const speaking = app.request('speak', sample);
  await app.request('stop-speech');
  assert.equal((await settled(speaking))?.ok, false);
  assert.equal(app.state.stops, 1);
  assert.equal(app.state.timers.size, 0);
});

test('changing the requested speech clears the old confirmation timeout and ignores its late error', async () => {
  const app = background({ voices: [localUS, localCN] });
  const first = app.request('speak', sample);
  const second = app.request('speak', { text: '灵巧的手', lang: 'zh-CN' });
  assert.equal((await settled(first))?.ok, false);
  assert.equal(app.state.utterances.length, 2);
  app.emit(0, 'error', { errorMessage: 'stale' });
  assert.equal(await settled(second), undefined);
  app.emit(1, 'word');
  assert.equal((await settled(second))?.data?.speaking, true);
  app.emit(1, 'end');
  assert.equal(app.state.utterances.length, 2);
  assert.equal(app.state.timers.size, 0);
});

test('parallel font and width changes preserve both settings', async () => {
  const app = background();
  const responses = await Promise.all([
    app.request('update-settings', { patch: { fontSize: 21 } }),
    app.request('update-settings', { patch: { panelWidth: 420 } })
  ]);
  assert.ok(responses.every(response => response.ok));
  assert.equal(app.state.settings.fontSize, 21);
  assert.equal(app.state.settings.panelWidth, 420);
  assert.equal(app.state.settings.enabled, true);
  assert.equal(app.state.menu.length, 2);
  assert.equal(app.state.menu[0].id, 'qt-translate-selection');
  assert.equal(app.state.menu[1].id, 'qt-open-pdf-link');
});

test('shortcut toggles interleaved with settings writes keep settings and context menu in sync', async () => {
  const app = background();
  const font = app.request('update-settings', { patch: { fontSize: 19 } });
  app.command();
  const width = app.request('update-settings', { patch: { panelWidth: 390 } });
  await Promise.all([font, width]);
  assert.equal(app.state.settings.enabled, false);
  assert.equal(app.state.settings.fontSize, 19);
  assert.equal(app.state.settings.panelWidth, 390);
  assert.equal(app.state.menu.length, 0);
  assert.equal(app.state.badge, 'OFF');
  assert.equal(app.state.stops, 0);
  app.command();
  await app.request('update-settings', { patch: {} });
  assert.equal(app.state.settings.enabled, true);
  assert.equal(app.state.settings.fontSize, 19);
  assert.equal(app.state.settings.panelWidth, 390);
  assert.equal(app.state.menu.length, 2);
  assert.equal(app.state.badge, '');
});

test('a fresh install selects Youdao and initializes the enabled browser UI', async () => {
  const app = background();
  await app.installed({ reason: 'install' });
  assert.equal(app.state.settings.provider, 'youdao');
  assert.equal(app.state.settings.enabled, true);
  assert.equal(app.state.settings.fontSize, 15);
  assert.equal(app.state.settings.warmupMs, 450);
  assert.equal(app.state.settings.panelWidth, 360);
  assert.equal(app.state.menu.length, 2);
  assert.equal(app.state.badge, '');
});

test('the audio update preserves existing settings and an explicit choice of no warm-up survives startup', async () => {
  const prior = { provider: 'google-web', fontSize: 17, targetLang: 'ja', panelWidth: 380, enabled: false };
  const app = background({initialSettings: prior});
  await app.installed({reason:'update', previousVersion:'1.1.1'});
  assert.deepEqual(app.state.settings, { ...prior, warmupMs: 450 });
  await app.request('update-settings', { patch: {warmupMs: 0} });
  await app.startup();
  assert.deepEqual(app.state.settings, { ...prior, warmupMs: 0 });
});

for (const previousVersion of ['1.0.0', '1.0.1', '1.0.2']) {
  test(`updating from ${previousVersion} selects Youdao without resetting appearance or power`, async () => {
    const app = background({ initialSettings: { provider: 'google-web', enabled: false, fontSize: 21, panelWidth: 420, targetLang: 'ja' } });
    await app.installed({ reason: 'update', previousVersion });
    assert.equal(app.state.settings.provider, 'youdao');
    assert.equal(app.state.settings.enabled, false);
    assert.equal(app.state.settings.fontSize, 21);
    assert.equal(app.state.settings.panelWidth, 420);
    assert.equal(app.state.settings.targetLang, 'ja');
    assert.equal(app.state.menu.length, 0);
    assert.equal(app.state.badge, 'OFF');
  });
}

test('browser startup preserves an explicit Google selection after migration', async () => {
  const app = background({ initialSettings: { provider: 'google', enabled: true, fontSize: 18, panelWidth: 400 } });
  await app.startup();
  assert.equal(app.state.settings.provider, 'google');
  assert.equal(app.state.settings.fontSize, 18);
  assert.equal(app.state.settings.panelWidth, 400);
  assert.equal(app.state.menu.length, 2);
});

for (const previousVersion of ['1.0.3', '1.0.4']) {
  test(`later updates from ${previousVersion} preserve a chosen Google fallback`, async () => {
    const app = background({ initialSettings: { provider: 'google-web', enabled: false, fontSize: 19, panelWidth: 380 } });
    await app.installed({ reason: 'update', previousVersion });
    assert.equal(app.state.settings.provider, 'google-web');
    assert.equal(app.state.settings.enabled, false);
    assert.equal(app.state.settings.fontSize, 19);
    assert.equal(app.state.settings.panelWidth, 380);
    assert.equal(app.state.menu.length, 0);
    assert.equal(app.state.badge, 'OFF');
  });
}
