/* Open the browser's default output only in response to a pronunciation click.
 * A silent lead-in lets the output stream advance before the first syllable.
 * The output clock cannot tell us whether a physical speaker is already audible.
 */
(() => {
  'use strict';
  const IDLE_MS = 15000;
  const MAX_EXTRA_MS = 350;
  let lastPlayback = null, devices, idleTimer;

  function reset() {
    lastPlayback = null;
    clearTimeout(idleTimer);
    devices?.removeEventListener('devicechange', reset);
    devices = null;
  }

  // Shared across consecutive cards in this document. Never persist device info.
  function confirmed() {
    lastPlayback = Date.now();
    clearTimeout(idleTimer);
    idleTimer = setTimeout(reset, IDLE_MS);
    if (!devices) {
      try {
        devices = navigator.mediaDevices;
        devices?.addEventListener('devicechange', reset);
      } catch { devices = null; } // Media APIs can be restricted in frames.
    }
  }

  function open(ms, dictionary = false) {
    const age = Date.now() - lastPlayback;
    const cold = lastPlayback == null || age < 0 || age >= IDLE_MS;
    const lead = cold ? ms : 0;
    let context, silence, poll, resolveReady, closed = false;
    const ready = new Promise(resolve => { resolveReady = resolve; });

    function release() {
      clearTimeout(poll);
      resolveReady();
    }
    function close() {
      if (closed) return;
      closed = true;
      release();
      if (silence) { silence.stop(); silence.disconnect(); }
      if (context) context.close().catch(() => {});
    }
    function startSilence() {
      // A constant zero carries no beep or sample of the word. Keep this stream
      // open through handoff to Chrome TTS, or reuse it to play the decoded file.
      const source = context.createConstantSource();
      source.offset.value = 0;
      source.connect(context.destination);
      source.start();
      silence = source;
      const start = performance.now();
      function check() {
        const elapsed = performance.now() - start;
        let seconds = context.currentTime;
        try { seconds = context.getOutputTimestamp?.().contextTime ?? seconds; } catch {}
        // A suspended context or unavailable clock must never strand TTS.
        if (context.state === 'closed' || elapsed >= lead + MAX_EXTRA_MS ||
            (elapsed >= lead && seconds * 1000 >= lead)) return release();
        poll = setTimeout(check, 20);
      }
      poll = setTimeout(check, lead);
    }
    if (lead || dictionary) {
      try {
        context = new AudioContext();
        // Call synchronously from the click while we still have user activation.
        context.resume().catch(release);
        if (lead) startSilence();
        else release();
      } catch {
        // Preparation is best effort. Chrome TTS can still work without Web Audio.
        release();
      }
    } else release();
    return { context, ready, close, preparing: !!silence };
  }

  globalThis.QTOutput = Object.freeze({ open, confirmed, reset });
})();
