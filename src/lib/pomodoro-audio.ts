"use client";

import { kindOf, TRACKS, trackOf, type Kind, type Music } from "./pomodoro";

/*
 * Musik fokus dibuat langsung oleh aplikasi (Web Audio): tidak ada berkas lagu, tidak ada hak cipta
 * pihak lain, tidak memakai kuota, dan tetap bunyi tanpa internet.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let stopMusic: (() => void) | null = null;
let playing: Music = "none";
let rotate: ReturnType<typeof setInterval> | undefined;
let chimes: OscillatorNode[] = [];

/** Harus dipanggil dari ketukan pengguna (aturan browser). */
export function unlockAudio(volume: number) {
  if (typeof window === "undefined" || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
  }
  setVolume(volume);
  void ctx.resume().catch(() => {});
}
export const audioReady = () => ctx?.state === "running";
export function setVolume(v: number) {
  if (ctx && master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
}

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function tone(out: AudioNode, at: number, midi: number, dur: number, peak: number, type: OscillatorType = "sine", attack = 0.01) {
  const o = ctx!.createOscillator();
  const g = ctx!.createGain();
  o.type = type;
  o.frequency.value = freq(midi);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.05);
  return o;
}

let noise: AudioBuffer | null = null;
function noiseSource(loop = true) {
  if (!noise) {
    noise = ctx!.createBuffer(1, ctx!.sampleRate * 4, ctx!.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx!.createBufferSource();
  s.buffer = noise;
  s.loop = loop;
  return s;
}
function filter(type: BiquadFilterType, f: number, q = 0.7) {
  const n = ctx!.createBiquadFilter();
  n.type = type;
  n.frequency.value = f;
  n.Q.value = q;
  return n;
}
function gain(v: number) {
  const g = ctx!.createGain();
  g.gain.value = v;
  return g;
}
function hit(out: AudioNode, at: number, type: BiquadFilterType, f: number, dur: number, peak: number) {
  const s = noiseSource(false);
  const g = ctx!.createGain();
  g.gain.setValueAtTime(peak, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(filter(type, f)).connect(g).connect(out);
  s.start(at);
  s.stop(at + dur + 0.05);
}
function kick(out: AudioNode, at: number, peak: number) {
  const o = ctx!.createOscillator();
  const g = ctx!.createGain();
  o.frequency.setValueAtTime(120, at);
  o.frequency.exponentialRampToValueAtTime(45, at + 0.15);
  g.gain.setValueAtTime(peak, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + 0.3);
}

/** Penjadwal berulang. Jarak pandang 1,5 detik supaya tidak putus saat layar ditinggal. */
function loop(stepSec: number, play: (step: number, at: number) => void) {
  let step = 0;
  let next = ctx!.currentTime + 0.1;
  const run = () => {
    // Setelah tertidur lama jangan mengejar ketukan yang terlewat.
    if (next < ctx!.currentTime) next = ctx!.currentTime + 0.05;
    while (next < ctx!.currentTime + 1.5) {
      play(step++, next);
      next += stepSec;
    }
  };
  run();
  const id = setInterval(run, 250);
  return () => clearInterval(id);
}

/** Angka acak yang tetap untuk satu lagu, jadi lagunya selalu sama. */
function seeded(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bilah logam (saron, bonang, gong): nada dasar + getaran tidak selaras. */
function metal(out: AudioNode, at: number, midi: number, dur: number, peak: number) {
  tone(out, at, midi, dur, peak, "sine", 0.004);
  tone(out, at, midi + 17.6, dur * 0.45, peak * 0.35, "sine", 0.003);
  tone(out, at, midi + 29.2, dur * 0.2, peak * 0.15, "sine", 0.002);
}

/** Suling: nada lembut bergetar. */
function flute(out: AudioNode, at: number, midi: number, dur: number, peak: number) {
  const o = tone(out, at, midi, dur, peak, "sine", 0.05);
  const v = ctx!.createOscillator();
  v.frequency.value = 5.5;
  v.connect(gain(freq(midi) * 0.012)).connect(o.frequency);
  v.start(at);
  v.stop(at + dur);
}

function build(kind: Kind, track: number, out: GainNode): () => void {
  const c = ctx!;
  const srcs: (AudioBufferSourceNode | OscillatorNode)[] = [];
  const timers: (() => void)[] = [];
  const bed = (type: BiquadFilterType, f: number, v: number) => {
    const s = noiseSource();
    const g = gain(v);
    s.connect(filter(type, f)).connect(g).connect(out);
    s.start();
    srcs.push(s);
    return g;
  };
  const rnd = seeded(track + 1);
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  if (kind === "rain") {
    bed("lowpass", 1400, 0.22);
    bed("highpass", 4000, 0.05);
    timers.push(loop(0.12, (_, at) => Math.random() < 0.6 && hit(out, at + Math.random() * 0.1, "bandpass", 1500 + Math.random() * 4000, 0.03, 0.15)));
  } else if (kind === "waves") {
    const g = bed("lowpass", 600, 0.3);
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.11;
    lfo.connect(gain(0.24)).connect(g.gain);
    lfo.start();
    srcs.push(lfo);
  } else if (kind === "forest") {
    bed("bandpass", 500, 0.12);
    timers.push(
      loop(0.9, (_, at) => {
        if (Math.random() > 0.55) return;
        const base = 92 + Math.floor(Math.random() * 12);
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(out, at + i * 0.13, base + (i % 2) * 3, 0.1, 0.05);
      }),
    );
  } else if (kind === "lofi") {
    // Enam rangkaian akor, dipindah nada dan temponya: tiap lagu beda, dengan melodi sendiri.
    const sets = [
      [[50, 53, 57, 60], [43, 53, 59, 62], [48, 52, 55, 59], [45, 52, 55, 60]],
      [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 53]],
      [[41, 45, 48, 52], [40, 43, 47, 50], [50, 53, 57, 60], [48, 52, 55, 59]],
      [[45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53], [48, 52, 55, 59]],
      [[46, 50, 53, 57], [45, 48, 52, 55], [43, 46, 50, 53], [48, 52, 55, 58]],
      [[48, 52, 55, 59], [40, 43, 47, 50], [41, 45, 48, 52], [41, 44, 48, 51]],
    ];
    const chords = sets[track % 6];
    const key = [0, 3, -2, 5][Math.floor(track / 6) % 4];
    const melody = Array.from({ length: 16 }, () => (rnd() < 0.35 ? pick([0, 1, 2, 3]) : -1));
    const second = pick([3, 5]);
    const soft = filter("lowpass", 1400 + rnd() * 900);
    soft.connect(out);
    bed("highpass", 5000, 0.012);
    const e = 60 / (68 + Math.floor(rnd() * 18)) / 2;
    timers.push(
      loop(e, (n, at) => {
        const chord = chords[Math.floor(n / 8) % 4].map((m) => m + key);
        const s = n % 8;
        const t = at + (n % 2 ? e * 0.16 : 0);
        if (s === 0 || s === second) chord.forEach((m, i) => tone(soft, t + i * 0.025, m + 12, e * (s ? 2.5 : 5), 0.07, "triangle", 0.03));
        if (s === 0 || s === 4) tone(soft, t, chord[0] - 12, e * 3, 0.16);
        if (s === 0 || s === second) kick(soft, t, 0.35);
        if (s === 2 || s === 6) hit(soft, t, "bandpass", 1800, 0.14, 0.16);
        hit(out, t, "highpass", 7000, 0.04, s % 2 ? 0.03 : 0.05);
        if (melody[n % 16] >= 0) tone(soft, t, chord[melody[n % 16]] + 24, e * 1.8, 0.04);
      }),
    );
  } else if (kind === "gamelan") {
    // Laras pelog / slendro (dalam semiton), balungan 16 ketuk, gong di akhir gongan.
    const laras = track % 2 ? [0, 2.4, 4.8, 7.2, 9.6] : [0, 1.2, 2.7, 6.7, 7.85];
    const root = 62 + [0, -2, 1, 3][Math.floor(track / 2) % 4];
    const note = (i: number) => root + laras[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
    let at5 = 0;
    const balungan = Array.from({ length: 16 }, (_, i) => {
      at5 = i % 8 === 7 ? 0 : Math.max(-2, Math.min(6, at5 + pick([-2, -1, -1, 1, 1, 2, 0])));
      return at5;
    });
    const e = 60 / (64 + Math.floor(rnd() * 40)) / 2;
    timers.push(
      loop(e, (n, at) => {
        const b = Math.floor(n / 2) % 16;
        const half = n % 2;
        if (!half) metal(out, at, note(balungan[b]), 1.8, 0.13);
        metal(out, at, note(balungan[half ? (b + 1) % 16 : b]) + 12, 0.5, half ? 0.035 : 0.055);
        if (!half && b % 4 === 3) metal(out, at, note(balungan[b]) - 12, 2.5, 0.1);
        if (!half && b === 15) metal(out, at, root - 24, 6, 0.3);
        if (half) hit(out, at, "bandpass", 900, 0.05, 0.05);
        if (rnd() < 0.08) metal(out, at + e / 2, note(Math.floor(rnd() * 5) + 5), 0.6, 0.03);
      }),
    );
  } else if (kind === "popdut") {
    // Dangdut koplo tanpa vokal: kendang "tak-dung", bas berjalan, cak di sela ketukan, suling.
    const sets = [[0, 5, 7, 0], [0, 10, 8, 7], [0, 5, 10, 7], [0, 8, 5, 7]];
    const roots = sets[track % 4];
    const key = 45 + [0, 2, -2, 3][Math.floor(track / 2) % 4];
    const scale = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
    let step = 4;
    const melody = Array.from({ length: 32 }, () => {
      step = Math.max(0, Math.min(9, step + pick([-2, -1, -1, 1, 1, 2])));
      return rnd() < 0.5 ? scale[step] : -1;
    });
    const e = 60 / (112 + Math.floor(rnd() * 34)) / 4;
    const dung = (at: number, high: boolean) => {
      const o = tone(out, at, high ? 55 : 48, 0.22, high ? 0.2 : 0.3);
      o.frequency.exponentialRampToValueAtTime(freq(high ? 43 : 36), at + 0.18);
    };
    timers.push(
      loop(e, (n, at) => {
        const s = n % 16;
        const r = key + roots[Math.floor(n / 32) % 4];
        if (s === 0 || s === 8) kick(out, at, 0.3);
        if (s === 6 || s === 14 || s === 15) dung(at, s === 15);
        if (s === 3 || s === 4 || s === 11 || s === 12 || (s === 10 && rnd() < 0.5)) hit(out, at, "bandpass", 2600, 0.05, 0.2);
        if (s % 2 === 0) hit(out, at, "highpass", 8000, 0.03, 0.06);
        if (s % 4 === 0) tone(out, at, r + [0, 7, 12, 7][s / 4], e * 3, 0.15, "triangle");
        if (s % 4 === 2) [12, 15, 19].forEach((i) => tone(out, at, r + i, e * 0.9, 0.035, "sawtooth"));
        const m = melody[Math.floor(n / 2) % 32];
        if (n % 2 === 0 && m >= 0) flute(out, at, key + 36 + m, e * 3.5, 0.08);
      }),
    );
  } else if (kind === "upbeat") {
    const sets = [
      [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]],
      [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]],
      [[50, 54, 57], [45, 49, 52], [47, 50, 54], [43, 47, 50]],
    ];
    const chords = sets[track % 3];
    const e = 60 / (106 + Math.floor(rnd() * 24)) / 2;
    const arp = Array.from({ length: 8 }, () => pick([0, 1, 2]));
    timers.push(
      loop(e, (n, at) => {
        const chord = chords[Math.floor(n / 8) % 4];
        const s = n % 8;
        if (s % 2 === 0) kick(out, at, 0.35);
        if (s === 2 || s === 6) hit(out, at, "bandpass", 2200, 0.12, 0.16);
        if (s % 2 === 1) hit(out, at, "highpass", 8000, 0.05, 0.08);
        tone(out, at, chord[0] - (s % 2 ? 0 : 12), e * 0.8, 0.12, "triangle");
        tone(out, at, chord[arp[s]] + 24, e * 0.7, 0.05, "square");
      }),
    );
  }
  return () => {
    timers.forEach((t) => t());
    srcs.forEach((s) => s.stop(c.currentTime + 0.5));
  };
}

/** Satu lagu, dengan suara masuk dan keluar yang halus. */
function start(kind: Kind, track: number) {
  const out = ctx!.createGain();
  out.gain.setValueAtTime(0.0001, ctx!.currentTime);
  out.gain.linearRampToValueAtTime(1, ctx!.currentTime + 2.5);
  out.connect(master!);
  const halt = build(kind, track, out);
  stopMusic = () => {
    out.gain.cancelScheduledValues(ctx!.currentTime);
    out.gain.setTargetAtTime(0.0001, ctx!.currentTime, 0.12);
    halt();
  };
}

export function playMusic(music: Music) {
  if (!ctx || !master || music === playing) return;
  silence();
  playing = music;
  const kind = kindOf(music);
  if (kind === "none" || kind === "youtube") return;
  const track = trackOf(music);
  if (track !== "all") return start(kind, track);
  const count = TRACKS[kind]?.length ?? 1;
  let i = Math.floor(Math.random() * count);
  start(kind, i);
  if (count > 1)
    rotate = setInterval(() => {
      stopMusic?.();
      start(kind, (i = (i + 1) % count));
    }, 180_000);
}
export function silence() {
  clearInterval(rotate);
  stopMusic?.();
  stopMusic = null;
  playing = "none";
}

/** Bunyi penanda. "mulai" naik (ayo kerja), "istirahat" turun (berhenti dulu). */
export function chime(kind: "mulai" | "istirahat", inSeconds = 0) {
  if (!ctx || !master) return;
  const at = ctx.currentTime + Math.max(0, inSeconds) + 0.05;
  const notes = kind === "mulai" ? [67, 72, 76, 79] : [79, 74, 67];
  const gap = kind === "mulai" ? 0.14 : 0.4;
  chimes.push(...notes.map((n, i) => tone(master!, at + i * gap, n, kind === "mulai" ? 0.5 : 1.4, 0.3)));
}
export function cancelChimes() {
  chimes.forEach((o) => {
    try {
      o.stop();
      o.disconnect();
    } catch {}
  });
  chimes = [];
}
