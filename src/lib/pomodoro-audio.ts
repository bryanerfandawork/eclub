"use client";

import type { Music } from "./pomodoro";

/*
 * Musik fokus dibuat langsung oleh aplikasi (Web Audio): tidak ada berkas lagu, tidak ada hak cipta
 * pihak lain, tidak memakai kuota, dan tetap bunyi tanpa internet.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let stopMusic: (() => void) | null = null;
let playing: Music = "none";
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

function build(kind: Music, out: GainNode): () => void {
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
    // Dm7 – G7 – Cmaj7 – Am7, 75 ketukan per menit, sedikit berayun, dengan desis piringan.
    const chords = [[50, 53, 57, 60], [43, 53, 59, 62], [48, 52, 55, 59], [45, 52, 55, 60]];
    const soft = filter("lowpass", 1800);
    soft.connect(out);
    bed("highpass", 5000, 0.012);
    const e = 60 / 75 / 2;
    timers.push(
      loop(e, (n, at) => {
        const chord = chords[Math.floor(n / 8) % 4];
        const s = n % 8;
        const t = at + (n % 2 ? e * 0.16 : 0);
        if (s === 0 || s === 5) chord.forEach((m, i) => tone(soft, t + i * 0.025, m + 12, e * (s ? 2.5 : 5), 0.07, "triangle", 0.03));
        if (s === 0 || s === 4) tone(soft, t, chord[0] - 12, e * 3, 0.16);
        if (s === 0 || s === 5) kick(soft, t, 0.35);
        if (s === 2 || s === 6) hit(soft, t, "bandpass", 1800, 0.14, 0.16);
        hit(out, t, "highpass", 7000, 0.04, s % 2 ? 0.03 : 0.05);
        if (Math.random() < 0.18) tone(soft, t, chord[Math.floor(Math.random() * 4)] + 24, e * 1.8, 0.04);
      }),
    );
  } else if (kind === "upbeat") {
    // C – G – Am – F, 116 ketukan per menit.
    const chords = [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]];
    const e = 60 / 116 / 2;
    const arp = [0, 1, 2, 1, 2, 0, 1, 2];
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

export function playMusic(kind: Music) {
  if (!ctx || !master || kind === playing) return;
  silence();
  playing = kind;
  if (kind === "none") return;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, ctx.currentTime);
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
  out.connect(master);
  const halt = build(kind, out);
  stopMusic = () => {
    out.gain.cancelScheduledValues(ctx!.currentTime);
    out.gain.setTargetAtTime(0.0001, ctx!.currentTime, 0.12);
    halt();
  };
}
export function silence() {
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
