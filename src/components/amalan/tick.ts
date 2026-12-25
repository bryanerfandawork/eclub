/** Bunyi ketukan kayu pendek (Ridha, 26 Des 2026), dibuat di HP tanpa berkas suara. full = nada penutup satu bacaan. */
let ctx: AudioContext | null = null;

export function tick(full = false) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const at = ctx.currentTime;
    const note = (f: number, t: number, len: number, vol: number) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(f, at + t);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, at + t + len);
      g.gain.setValueAtTime(vol, at + t);
      g.gain.exponentialRampToValueAtTime(0.001, at + t + len);
      o.connect(g).connect(ctx!.destination);
      o.start(at + t);
      o.stop(at + t + len);
    };
    note(900, 0, 0.07, 0.35);
    if (full) {
      note(660, 0.1, 0.25, 0.25);
      note(880, 0.22, 0.4, 0.25);
    }
  } catch {
    /* Tanpa bunyi pun hitungan tetap jalan. */
  }
}
