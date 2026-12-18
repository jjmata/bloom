// Bloom's sound field is synthesized locally, only after the listener opts in.
(() => {
  'use strict';
  const hz = 22050, tau = Math.PI * 2;
  const rand = () => Math.random() * 2 - 1;
  let ac, out, room, on = false, suspendTimer, previous = -1, foot = 0;
  const soles = [];

  // A narrow band of overlapping voices. Normalize each filter to keep its
  // energy consistent across the different vowel centres and bandwidths.
  function band(samples, at, width, amount, period, drift) {
    const r = Math.exp(-Math.PI * width / hz), r2 = r * r;
    const a = 2 * r * Math.cos(tau * at / hz);
    const level = Math.sqrt(1 - r2) * amount;
    const block = Math.round(hz * .018);
    let u = 0, v = 0, n = 0, env = 0;
    for (let i = 0; i < samples.length; i += block) {
      const target = level * (1.22 + drift * Math.sin(tau * i / hz / period) + .27 * rand());
      const delta = (target - env) / block;
      const end = Math.min(i + block, samples.length);
      for (let j = i; j < end; ++j) {
        const x = rand();
        const y = x - n + a * u - r2 * v;
        n = x;
        v = u;
        u = y;
        env += delta;
        samples[j] += y * env;
      }
    }
  }

  function crowd(seconds, pitch) {
    const b = ac.createBuffer(1, Math.floor(seconds * hz), hz);
    const data = b.getChannelData(0);
    band(data, 198, 160, .010, 6.3, .22);
    band(data, 470 * pitch, 185, .012, 4.9, .37);
    band(data, 735 * pitch, 215, .011, 7.6, .54);
    band(data, 1100, 310, .007, 3.4, .38);
    band(data, 1660 * pitch, 460, .004, 8.1, .5);
    band(data, 2560, 790, .003, 5.3, .46);
    // Crossfade a spare 150 ms into the loop point.
    const tail = Math.round(.15 * hz), length = data.length - tail;
    for (let i = 0; i < tail; ++i) {
      const a = i / tail * Math.PI / 2;
      data[i] = data[i] * Math.sin(a) + data[i + length] * Math.cos(a);
    }
    return b;
  }

  // Brief pockets of applause, with different tempos, and an occasional
  // distant whistle. These run on longer independent loops in each stand.
  function reactions(seconds) {
    const b = ac.createBuffer(1, Math.floor(seconds * hz), hz);
    const data = b.getChannelData(0);
    for (let wave = 0; wave < 4; ++wave) {
      const start = .3 + (seconds - 5) * wave / 4 + Math.random() * 2;
      for (let person = 0; person < 16; ++person) {
        const pace = .235 + rand() * .072;
        const phase = start + Math.random() * 1.35;
        const gain = .011 + .026 * Math.random();
        const count = 4 + Math.floor(Math.random() * 7);
        for (let j = 0; j < count; ++j) {
          const offset = Math.floor((phase + j * pace + .015 * rand()) * hz);
          let env = gain * (1 + .3 * rand()), lo = 0, hi = 0;
          for (let i = 0; i < 1100; ++i) {
            lo += .52 * (rand() - lo);
            hi += .15 * (lo - hi);
            data[offset + i] += env * (lo - hi) * Math.min(1, i / 22);
            env *= .9954;
          }
        }
      }
    }
    const offset = Math.floor(hz * (4 + Math.random() * (seconds - 7)));
    const duration = Math.floor((.61 + .16 * rand()) * hz);
    let phase = 0, flutter = 0;
    const pitch = 1830 + 205 * rand();
    for (let i = 0; i < duration; ++i) {
      const t = i / duration;
      flutter = .96 * flutter + 3.1 * rand();
      const f = pitch + 245 * Math.sin(t * 3.9) + 24 * Math.sin(41 * t) + flutter;
      phase += tau * f / hz;
      data[offset + i] += .011 * Math.sin(phase) * Math.sin(Math.PI * t) ** 2;
    }
    return b;
  }

  function stepSound() {
    const b = ac.createBuffer(1, Math.floor(hz * .34), hz);
    const data = b.getChannelData(0), base = 88 + 6 * rand();
    let wood = 0, rubber = 0;
    for (let i = 0; i < data.length; ++i) {
      const t = i / hz, toe = Math.max(t - .066, 0);
      wood += .09 * (rand() - wood);
      rubber += .53 * (wood - rubber);
      const deck = .155 * Math.sin(tau * base * t) * Math.exp(-23 * t)
        + .069 * Math.sin(tau * base * 1.74 * t) * Math.exp(-39 * t);
      const scuff = .42 * (wood - rubber) * Math.exp(-16 * toe)
        + .034 * Math.sin(tau * base * 2.5 * toe) * Math.exp(-35 * toe);
      data[i] = Math.min(1, t / .004) * (deck + .26 * wood * Math.exp(-55 * t))
        + Math.min(1, toe / .008) * scuff;
    }
    return b;
  }

  function reflections() {
    const rate = ac.sampleRate;
    const b = ac.createBuffer(2, Math.round(1.95 * rate), rate);
    for (let ch = 0; ch < 2; ++ch) {
      const d = b.getChannelData(ch);
      let low = 0, env = .019 * Math.sqrt(44100 / rate);
      const decay = Math.exp(-3.08 / rate);
      for (let i = Math.floor(.042 * rate); i < d.length; ++i) {
        low += .41 * (rand() - low);
        d[i] = env * low;
        env *= decay;
      }
      for (const t of [.027,.055,.081,.13,.174]) {
        d[Math.floor((t + rand() * .007) * rate)] += .16 * Math.exp(-6 * t);
      }
    }
    return b;
  }

  function launch(b, pan, tail = 0) {
    const source = ac.createBufferSource(), pos = ac.createStereoPanner();
    source.buffer = b;
    source.loop = true;
    source.loopEnd = b.duration - tail;
    pos.pan.value = pan;
    source.connect(pos);
    pos.connect(out);
    pos.connect(room);
    source.start();
  }

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = 0;
    out.connect(ac.destination);
    room = ac.createConvolver();
    room.normalize = false;
    room.buffer = reflections();
    room.connect(out);
    for (let i = 0; i < 5; ++i) soles.push(stepSound());
    launch(crowd(10.41, .969), -.73, Math.round(.15 * hz) / hz);
    launch(crowd(13.78, 1.027), .73, Math.round(.15 * hz) / hz);
    launch(reactions(23.5), -.46);
    launch(reactions(31.8), .49);
  }

  window.hall = {
    set(value) {
      if (!ac && !value) return false;
      try {
        if (!ac) init();
        if (!ac || !out) return false;
        on = !!value;
        clearTimeout(suspendTimer);
        if (on) ac.resume().catch(() => {});
        const time = ac.currentTime;
        out.gain.cancelScheduledValues(time);
        out.gain.setTargetAtTime(on ? .86 : 0, time, on ? .135 : .038);
        if (!on) suspendTimer = setTimeout(() => {
          if (!on) ac.suspend().catch(() => {});
        }, 255);
        return on;
      } catch (_) {
        on = false;
        return false;
      }
    },
    step() {
      if (!on || !ac || !soles.length || ac.currentTime < previous + .145) return;
      previous = ac.currentTime;
      const s = ac.createBufferSource();
      s.buffer = soles[foot++ % soles.length];
      s.playbackRate.value = 1 + rand() * .046;
      s.connect(out);
      s.connect(room);
      s.start();
    }
  };
})();
