(() => {
  'use strict';

  // Original formant synthesis of “Harbor radio. You're listening to the night shift.”
  // Each entry is a duration in milliseconds, three formants in Hz, and a source.
  const phones = {
    H: [60, 620, 1150, 2500, 'air'],
    AH: [125, 720, 1160, 2520, 'voice'],
    R: [75, 330, 1240, 1680, 'voice'],
    B: [55, 280, 840, 2400, 'stop'],
    ER: [120, 450, 1330, 1670, 'voice'],
    EY: [130, 500, 1880, 2590, 'voice'],
    D: [55, 300, 1620, 2700, 'stop'],
    IY: [110, 300, 2310, 3040, 'voice'],
    OW: [150, 470, 960, 2540, 'voice'],
    UW: [90, 300, 890, 2350, 'voice'],
    Y: [50, 290, 2100, 2770, 'voice'],
    N: [75, 275, 1700, 2550, 'nasal'],
    DH: [55, 300, 1550, 2950, 'breathy'],
    AX: [95, 510, 1480, 2510, 'voice'],
    IH: [95, 405, 1980, 2550, 'voice'],
    SH: [110, 450, 2270, 3000, 'air'],
    F: [75, 300, 1580, 4080, 'air'],
    T: [70, 290, 1720, 3450, 'stop'],
    L: [50, 360, 1280, 2600, 'voice'],
    S: [70, 350, 2050, 4380, 'air'],
    NG: [65, 280, 2020, 2610, 'nasal'],
  };
  const phrase = [
    ['H AH R B ER', 126, 85],
    ['R EY D IY OW UW', 134, 365],
    ['Y UW R', 130, 18],
    ['L IH S AX N IH NG', 128, 15],
    ['T UW', 124, 12],
    ['DH AX', 124, 50],
    ['N AH IY T', 137, 72],
    ['SH IH F T', 124, 164],
  ];
  const bandwidth = [95, 125, 170];
  const voicing = [1, .64, .42];
  const aspiration = [.03, .36, 1];
  const output = [.075, .14, .18];

  window.monitorMixSpeech = (sampleRate, length) => {
    const pcm = new Float32Array(length);
    let offset = Math.round(sampleRate * .02);
    let random = 0x14031723;
    let phase = 0;
    let peak = 0;
    const radius = bandwidth.map(width => Math.exp(-Math.PI * width / sampleRate));
    const damping = radius.map(value => value ** 2);
    for (const [word, pitch, pause] of phrase) {
      const syllables = word.split(' ');
      let previous = phones[syllables[0]].slice(1, 4);
      let wordTime = 0;
      for (const [j, symbol] of syllables.entries()) {
        const [duration, f1, f2, f3, source] = phones[symbol];
        const next = phones[syllables[j + 1] ?? symbol].slice(1, 4);
        const frequencies = [f1, f2, f3];
        const count = Math.round(duration * sampleRate / 1000);
        const first = [0, 0, 0];
        const second = [0, 0, 0];
        const coefficients = [0, 0, 0];
        let oldNoise = 0;
        for (let i = 0; i < count && offset < length; i++, offset++, wordTime++) {
          const fraction = i / count;
          if (i % 12 === 0) {
            const start = Math.max(0, .32 - fraction) * 1.5;
            const end = Math.max(0, fraction - .68) * 1.5;
            for (let band = 0; band < 3; band++) {
              const frequency = frequencies[band] * (1 - start - end) + previous[band] * start + next[band] * end;
              coefficients[band] = 2 * radius[band] * Math.cos(2 * Math.PI * frequency / sampleRate);
            }
          }
          random = (Math.imul(1664525, random) + 1013904223) >>> 0;
          const noise = random / 2 ** 31 - 1;
          const air = noise - oldNoise;
          oldNoise = noise;
          const rise = Math.sin(Math.min(1, wordTime / (sampleRate * .2)) * Math.PI);
          const hz = pitch + rise * 15 - wordTime * 24 / sampleRate;
          phase = (phase + hz / sampleRate) % 1;
          const glottal = phase < .18 ? Math.sin(Math.PI * phase / .18) : -.14;
          const burst = source === 'stop' ? Math.max(0, 1 - Math.abs(fraction - .66) / .19) : 0;
          const voiced = source === 'voice' || source === 'nasal' ? glottal : source === 'breathy' ? glottal * .4 : 0;
          const breath = source === 'air' ? air * .55 : source === 'breathy' ? air * .28 : burst * air * .7;
          let value = breath * .04;
          for (let band = 0; band < 3; band++) {
            const excitation = voiced * voicing[band] + breath * aspiration[band];
            const formant = excitation + coefficients[band] * first[band] - damping[band] * second[band];
            second[band] = first[band];
            first[band] = formant;
            value += formant * output[band] * (source === 'nasal' && band ? .16 : 1);
          }
          value *= Math.min(1, i / 65, (count - i) / 100) * (.78 + .22 * Math.sin(Math.PI * fraction));
          pcm[offset] = value;
          peak = Math.max(peak, Math.abs(value));
        }
        previous = frequencies;
      }
      offset += Math.round(pause * sampleRate / 1000);
    }
    const gain = .18 / peak;
    for (let i = 0; i < offset && i < pcm.length; i++) pcm[i] *= gain;
    return pcm;
  };
})();
