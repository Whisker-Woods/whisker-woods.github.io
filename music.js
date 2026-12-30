// The music box: an original little forest waltz, played live by the game, so there are no sound files to load.
// Each place has its own band. The tune rests now and then, and every time round is played a little differently.
const hz = n => 440 * 2 ** ((n - 69) / 12), BEAT = .56;
const CH = { C: [48, 60, 64, 67], Am: [45, 57, 60, 64], F: [41, 57, 60, 65], G: [43, 55, 59, 62], Em: [40, 55, 59, 64], Dm: [38, 57, 62, 65] };
const A = [['C', 0, 76, 2, 79], ['Am', 0, 81, 1.5, 79, 2, 76], ['F', 0, 72, 1, 77, 2, 81], ['G', 0, 79, 2, 74], ['C', 0, 76, 1, 79, 2, 84], ['Em', 0, 83, 1.5, 79, 2, 76]];
const A1 = [...A, ['F', 0, 77, 1, 76, 2, 72], ['G', 0, 74, 1, 71, 2, 74]], A2 = [...A, ['G', 0, 77, 1, 74, 2, 71], ['C', 0, 72]];
const B = [['F', 0, 81, 1, 81, 2, 84], ['C', 0, 79, 2, 76], ['F', 0, 77, 1, 81, 2, 77], ['C', 0, 76, 2, 72], ['Am', 0, 76, 1, 72, 2, 76], ['Em', 0, 79, 2, 71], ['Dm', 0, 74, 1, 77, 2, 81], ['G', 0, 79, 1, 77, 2, 74]];
const REST = [['C'], ['F'], ['Am'], ['G'], ['C'], ['F'], ['Dm'], ['G']], SONG = [...REST.slice(4), ...A1, ...A2, ...B, ...A2, ...REST];
// lead voice, octave shift, loudness, birds, waves or wind
const MOOD = { wood: ['kalimba', 0, 1, .5, 0], tree: ['box', 0, .9, .75, 0], lake: ['flute', 0, .9, .25, .35], beach: ['kalimba', 0, 1, 0, 1], mount: ['box', 12, .75, 0, .7], room: ['box', 0, .62, 0, 0] };

export function band(ac, dest) {
  const out = ac.createGain(), soft = ac.createBiquadFilter(), echo = ac.createDelay(1), back = ac.createGain(), wet = ac.createGain(); soft.type = 'lowpass'; soft.frequency.value = 4200; echo.delayTime.value = BEAT * .75; back.gain.value = .3; wet.gain.value = .24; out.connect(soft).connect(dest); soft.connect(echo); echo.connect(back).connect(echo); echo.connect(wet).connect(dest);
  let hiss; const noise = () => { if (hiss) return hiss; hiss = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = hiss.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) d[i] = (v = v * .96 + (Math.random() * 2 - 1) * .08) * 1.6; return hiss; };
  const tone = (type, f, t, a, hold, end, vol, bend) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); bend?.(o); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); if (hold) g.gain.setValueAtTime(vol, t + a + hold); g.gain.exponentialRampToValueAtTime(.0004, t + a + hold + end); o.connect(g).connect(out); o.start(t); o.stop(t + a + hold + end + .03); };
  const play = {
    kalimba: (n, t, v) => { tone('sine', hz(n), t, .006, 0, 1.15, .15 * v); tone('sine', hz(n) * 3.01, t, .003, 0, .16, .035 * v); tone('triangle', hz(n - 12), t, .006, 0, .5, .035 * v); },
    box: (n, t, v) => { tone('sine', hz(n), t, .004, 0, 1.6, .11 * v); tone('sine', hz(n + 12), t, .004, 0, .8, .04 * v); tone('sine', hz(n) * 5.4, t, .002, 0, .12, .012 * v); },
    flute: (n, t, v, len = 1) => { const L = len * BEAT; tone('triangle', hz(n), t, .07, Math.max(.05, L - .2), .35, .1 * v, o => { const l = ac.createOscillator(), d = ac.createGain(); l.frequency.value = 5; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(hz(n) * .006, t + .4); l.connect(d).connect(o.frequency); l.start(t); l.stop(t + L + .6); }); } };
  const bird = t => { const f = 2100 + Math.random() * 900, k = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < k; i++) { const s = t + i * .13; tone('sine', f, s, .015, .02, .07, .016, o => o.frequency.exponentialRampToValueAtTime(f * (i % 2 ? .8 : 1.28), s + .09)); } };
  const wash = (t, v) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), L = BEAT * 6; s.buffer = noise(); s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(1100, t + L * .4); f.frequency.linearRampToValueAtTime(300, t + L); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.075 * v, t + L * .4); g.gain.linearRampToValueAtTime(0, t + L); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + L); };
  return { length: BEAT * 3, bar(n, t, place) {
    const [lead, up, loud, birds, wind] = MOOD[place] || MOOD.room, i = n % SONG.length, pass = Math.floor(n / SONG.length), [name, ...mel] = SONG[i], [root, ...c] = CH[name], nudge = () => Math.random() * .012;
    tone('triangle', hz(root), t, .012, 0, 1.1, .13 * loud); if (i % 2) tone('triangle', hz(root + 7), t + BEAT * 2, .012, 0, .5, .06 * loud);
    for (const q of c) tone('sine', hz(q), t, .35, BEAT * 1.6, .9, .02 * loud);
    if (mel.length) c.slice(1).forEach((q, k) => { for (const b of [1, 2]) tone('triangle', hz(q), t + BEAT * b + k * .018 + nudge(), .006, 0, .32, .032 * loud); });
    else [c[0], c[1], c[2], c[1] + 12, c[2], c[1]].forEach((q, k) => play.kalimba(q + 12, t + BEAT * k / 2 + nudge(), .33 * loud));
    const band2 = pass % 2 && i >= 20 && i < 28 ? 'flute' : lead; for (let k = 0; k < mel.length; k += 2) { const b = mel[k], len = (mel[k + 2] ?? 3) - b; play[band2](mel[k + 1] + up, t + BEAT * b + nudge(), loud * (b ? .85 : 1), len); if (len >= 1.5 && band2 !== 'flute' && Math.random() < .3) play.box(c[1 + Math.floor(Math.random() * 2)] + 24, t + BEAT * (b + 1), .35 * loud); }
    if (Math.random() < birds * .45) bird(t + Math.random() * BEAT * 2); if (wind && i % 2 === 0) wash(t, wind);
  } };
}
export function music(place) {
  let ac, vol, B2, next = 0, n = 0, on = false, timer;
  const tick = () => { if (!on || ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .12; while (next < ac.currentTime + 1) { B2.bar(n++, next, place()); next += B2.length; } };
  return { set(want, ctx) { if (ctx && !ac) { ac = ctx; vol = ac.createGain(); vol.gain.value = 0; vol.connect(ac.destination); B2 = band(ac, vol); timer = setInterval(tick, 150); } if (!ac) return; on = want; const t = ac.currentTime; vol.gain.cancelScheduledValues(t); vol.gain.setTargetAtTime(want ? .8 : 0, t, want ? .8 : .12); tick(); } };
}
