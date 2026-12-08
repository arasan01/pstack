(() => {
  'use strict';

  const transcript = Object.freeze({
    lounge: 'The proof is dry. I left it by the press.',
    direct: 'Hi, I can hear you. Ready for the handoff?',
    stage: 'Welcome to the workshop. Let’s start with one question.',
    local: 'This is my outgoing audio check.',
  });

  // This module owns audio nodes, not the conversation. Navigation never selects a source.
  const initial = { session: null, key: '', deafened: false, localMuted: true, outputVolume: 1, inputVolume: 1 };
  let route = initial;
  let graph;
  let unavailable = false;
  let clipsFailed = false;
  let remote;
  let local;
  let remoteRequest = 0;
  let testRequest = 0;
  const buffers = new Map();
  const pauses = { lounge: 3.4, direct: 3.8, stage: 2.8 };
  const sample = new Float32Array(2048);

  function branch(context) {
    const gain = context.createGain();
    const analyser = context.createAnalyser();
    analyser.fftSize = sample.length;
    gain.connect(analyser);
    return { gain, analyser };
  }

  function boot() {
    if (graph || unavailable) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { unavailable = true; return; }
    try {
      const context = new Audio();
      const received = branch(context);
      const outgoing = branch(context);
      const output = branch(context);
      received.analyser.connect(output.gain);
      outgoing.analyser.connect(output.gain);
      output.analyser.connect(context.destination);
      graph = { context, received, outgoing, output };
      gains();
    } catch {
      unavailable = true;
    }
  }

  async function unlock() {
    boot();
    if (!graph) return false;
    const { context } = graph;
    if (context.state !== 'running') {
      try { await context.resume(); } catch { return false; }
    }
    if (context.state !== 'running') return false;
    if (route.session && !remote) startRemote();
    return true;
  }

  const level = value => Math.min(1, Math.max(0, value));
  function gains() {
    if (!graph) return;
    const now = graph.context.currentTime;
    graph.received.gain.gain.setValueAtTime(route.session ? .42 : 0, now);
    graph.outgoing.gain.gain.setValueAtTime(route.session && !route.localMuted ? .39 * level(route.inputVolume) : 0, now);
    graph.output.gain.gain.setValueAtTime(route.session && !route.deafened ? level(route.outputVolume) : 0, now);
  }

  function decode(name) {
    if (!buffers.has(name)) {
      const bytes = Uint8Array.from(atob(clips[name]), ch => ch.charCodeAt(0));
      const { context } = graph;
      buffers.set(name, context.decodeAudioData(bytes.buffer).then(phrase => {
        if (name === 'local') return phrase;
        const length = phrase.length + Math.round(pauses[name] * phrase.sampleRate);
        const withPause = context.createBuffer(1, length, phrase.sampleRate);
        withPause.copyToChannel(phrase.getChannelData(0), 0);
        return withPause;
      }));
    }
    return buffers.get(name);
  }

  function clipSource(buffer, destination) {
    const source = graph.context.createBufferSource();
    source.buffer = buffer;
    source.connect(destination);
    source.addEventListener('ended', () => source.disconnect(), { once: true });
    return source;
  }

  function stopRemote() {
    remoteRequest++;
    if (!remote) return;
    remote.stop();
    remote = undefined;
  }

  function stopLocal() {
    testRequest++;
    if (!local) return;
    local.stop();
    local = undefined;
  }

  async function startRemote() {
    const request = ++remoteRequest;
    const session = route.session;
    if (!session || graph?.context.state !== 'running') return false;
    let buffer;
    try { buffer = await decode(session); }
    catch { clipsFailed = true; return false; }
    if (request !== remoteRequest || graph.context.state !== 'running') return false;
    const source = clipSource(buffer, graph.received.gain);
    source.loop = true;
    remote = source;
    source.start();
    return true;
  }

  function set(next) {
    const previous = route;
    route = { ...initial, ...next };
    const switched = previous.session !== route.session || previous.key !== route.key;
    if (switched) stopRemote();
    if (switched || route.localMuted || route.deafened) stopLocal();
    gains();
    if (switched && route.session && graph?.context.state === 'running') startRemote();
  }

  async function testSend() {
    if (!route.session || route.localMuted || route.deafened) return false;
    stopLocal();
    const request = testRequest;
    if (!await unlock() || request !== testRequest) return false;
    let buffer;
    try { buffer = await decode('local'); }
    catch { clipsFailed = true; return false; }
    if (request !== testRequest || route.localMuted || route.deafened) return false;
    const source = clipSource(buffer, graph.outgoing.gain);
    local = source;
    source.addEventListener('ended', () => { if (local === source) local = undefined; }, { once: true });
    source.start();
    return true;
  }

  async function replayRemote() {
    if (!route.session || route.deafened) return false;
    stopRemote();
    return unlock();
  }

  function measure(tap) {
    if (graph?.context.state !== 'running') return { rms: 0, peak: 0 };
    tap.getFloatTimeDomainData(sample);
    let max = 0;
    let sum = 0;
    for (const value of sample) {
      max = Math.max(max, Math.abs(value));
      sum += value * value;
    }
    return { rms: Math.min(1, Math.sqrt(sum / sample.length)), peak: Math.min(1, max) };
  }

  function snapshot() {
    return {
      state: unavailable ? 'unavailable' : graph?.context.state ?? 'idle',
      session: route.session, key: route.key, clipsFailed,
      // Branch taps are before master deafen; output is after master deafen and volume.
      remote: measure(graph?.received.analyser),
      local: measure(graph?.outgoing.analyser),
      output: measure(graph?.output.analyser),
    };
  }

  function captureStream() {
    if (!graph) return null;
    if (!graph.capture) {
      graph.capture = graph.context.createMediaStreamDestination();
      graph.output.analyser.connect(graph.capture);
    }
    return graph.capture.stream;
  }

  window.ChannelChatLocalAudio = Object.freeze({ set, unlock, testSend, replayRemote, transcript, snapshot, captureStream });

  // Original synthetic speech, encoded as MP3 with pauses after each remote phrase.
  // Inline data keeps the study usable from file:// without fetch, device input or a server.
  const clips = {
    lounge:
      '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' +
      'kXiwUKuCrUiX/7rqbU3tZYz/8RHiTiQTAAmv32cs0C8dkf//8zjEXRSBJspcSMzyEg1MXzTgyIhGMjut0IzIKy0FqTVWuyOoaUco' +
      'R27M1UvMj2Vv7XZDEZL02r//al3NpXXz3VutH32y/9l2VS3kMM8Z2IAEEQABddbpbIyB//2Q5wOASmIr2vbCEISrWiP/8zjEahQ7' +
      'OqJcAMR95C2jLsx/LVem/5+7k/TMDD5qnQwkAUTiUwEwRpJigobEBMAkdXyZYVFZcDwOHhYil4qPOf/qGMJrUIGBBRfl4wedKB9d' +
      'LqQJdPX9SK00G1o/L6nGHEoHPRRRb+ZpHl3/8zjEeBTxOsZfRTACExo//rc6ohDWNA0FyjWYompkr/uuuimYmxOIwyX/rYkkv/yo' +
      'SovkAvHDjzA6bk4FoHcbLXS0uYmo7jH//gTAWf//4/BdlUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVX/8zjEgxpTfnwRgWgAVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVX/8zjEeAAAA0gBwAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8zjEoAAAA0gAAAAAVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVX/8zjEoAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=',
    direct:
      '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' +
      'yrlKGCn/8zjEkhQiopW8EEWIf8uHK95GvsYxyaccZWFIjJDaGW22KvdTOmZmZmZnOpz9OWHR6y2fKDxpdBSNjq/78zO7HSdO25Eg' +
      'unw/HYoZJiU+Q3yosLcBfp99ym32m/vV/M6Gy7XqqgBI94wpHQX/8zjEoCYLQqJeABgIwd/uLSxkyzDHxqOeSieCU4y9+9sQxE2w' +
      'Esqneiyzo7ddImZHQ7TlVysd3UyoNO7lZlFQ6PFA+NoyCTOb//sg9juNEkVBIpXf//0RDqYUGgjAOykHiakqWu+gNQBvv7j/8zjE' +
      'Zhh60q5eAYpcr2Q7P/sqCCC1BAZUng0HFGuURDA+HmYXJRivGMwdXpaYVHq51clBSrMVFUynRyy9l1SaqlRHPIc01P//1c+rqroJ' +
      'qpV35FQFCiRGp8//5dUAACSRy2S3W2W2pxygD///8zjEYxTSQrpdQigADnUpgGTWq/3/Ti5NRRouK8jwYkaz8+sLelMLIe0yoXJu' +
      'EzZaJ9zVzLZfurIuNy0YY27QdQaTxVzTFdUrD17wPM3zTQYTX3OHXDIonzmnfFxePNuLDlrN/85gRYfr////8zjEbiW7Ds5fgngD' +
      '1ZWx9av///W1UwzOX//kpD3eWf5//+JLRosHb7+v3/WAwv2uqVfA94IIEUUGBsIBMOAEIJ+BWTiwj6KTauFtC8gpo+9fiWBfwtQg' +
      'ImClrZXx6mReY2MlPVV+RBlD1Jj/8zjENh5zLmT/hWgAJUE9Dk6tX+QXMSYWmRedX//7nCRTACiwcoT8zLhfer61//80KQ4iTEpB' +
      'JRBBOymPQScpkAc45q9JVFFlo1o//9Ez/65MQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqr/8zjEGwAAA0gBwAAAqqqqqqqqqqqq' +
      'qqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq' +
      'qqqqqqqqqqqqqqr/8zjEegAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq' +
      'qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/8zjEoAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqq' +
      'qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq' +
      'qqo=',
    stage:
      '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' +
      'h878vEITpOQTBhY/Z////+xZdZJBah9y4fFZC1t2wtp5P29z182e2pEd6hP/8zjEbRThFtL008xwY2xTee4ahZY0djKLDl5JVvpt' +
      'lRHUr//L3r+/Mild0kHMUi3VP//qWrIV1GLNKtb//ysRA00qLCWQEQa7dh/JUnIPFVYgMQOM8PYUDvrxYXtOZSHOwophTgKlAFQY' +
      'sTL/8zjEeBSCUuGWeMTuEzfG/X+/6/rTrMdwTA0DoUXtUWWgbRRRIrYWEoCHu5Woq6s6ax27/9TUoNLn1iAnXHNG5Lth8yDSxlsK' +
      'OlBhDrfMI0joc2o7HfyFsqDqhUM4ApNigraYK9x1b+j6No7/8zjEhRT5IrQ+y8ZMsz0HaV9Ouja7J/60y6gxl9v///nohwQMUGmA' +
      'P//0uBo0IQVqjRvalIBhuKLDkXNOkBYKxzcEJjA4SBA6DAyeZOfy/kjHSHTy57hnIv/39UR1YsEOGCoct1Qo5ZAs083/8zjEkBUS' +
      'XtJeecTKK65UssGhGdFw1/8ShkeDYGIhwTGHf/96gzVT8nroENUrlCBJuK1aIocjaxjjzRUEjeJ8kuhnGZZRK6kpNQwsCwzxwMix' +
      'oKkQCFXcNCWs7Co0C864789niISmQkg2LID/8zjEmhUZSqD2wYR2KKoHkXQ7kv9I+70PJV2KAClZNOfgClHgBwWFyLq2rqF2YqLX' +
      '/FhXWKN/UL3fsJamfxVv/4p///1VTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8zjEpBTYnnxWwwZkVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVX/8zjErwpYEiWcMEYCVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8zjEoAAAA0gAAAAAVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVX/8zjEoAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=',
    local:
      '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' +
      'BCACLABgDgiAcNwekAfEjf/////KeaLCUTknRw075F85PkMaVQrf6HsLFeMKwDg4cIOOICif/7pfdM+md++bwIP/8zjEHBxaVoA1' +
      'RXgAFv8yVxq96emo9Prw495E44v2w61HAhv971fP9qv2x5SR5qmvfdKf5xE/vXESBM/bJqbrHp6fLyRvfahKCh7iZjcBOCdgGY41' +
      'WnC2HAXw6EMmu8n/xAoACoBSkVqoAID/8zjECReKap2VjVAA/qqWoawnQxSwkiWR5Ov2nXv5q3c0ofzvzXG82rHayIuIctsWIAvx' +
      'wmkRAROa2pERN0VHJfKkrM/apputwJxFC0K/6sIgQYniKTqrORRkPYB//4qLSNUeP9hr48FfWir/8zjECRQinigBh2gA/6v+ZGSy' +
      'd/6SzhdJIQH/8cJQdRsO1f/+ajuJJMnF4xGMl//+mXRLSoClElGQBNgB6C9h0JL///8zOGLGJIoD6SKBWLCb//jlTEFNRTMuMTAw' +
      'VVVVVVVVVVVVVVVVVVX/8zjEFwAAA0gBwAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8zjEdgAAA0gAAAAAVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVX/8zjEoAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' +
      'VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=',
  };
})();
