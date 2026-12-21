/**
 * Mesin mini game Doa & Afirmasi (canvas 2D, requestAnimationFrame).
 * Prinsip: tidak ada "kalah". Dunia berhenti dan menunggu bila member belum berucap.
 * Gambar 2.5D: lapisan langit, bukit jauh, bukit dekat, tanah (parallax), bayangan elips di bawah benda.
 * Ringan untuk HP menengah/bawah: latar digambar sekali ke kanvas cadangan, partikel memakai kolam tetap,
 * DPR maks 2, tidak ada alokasi besar per frame.
 */
import type { GameKey } from "@/lib/amalan";

export type Sky = "pagi" | "siang" | "sore" | "malam";

type Particle = { on: boolean; x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string; g: number };
type Obstacle = { x: number; kind: number; cleared: boolean; t: number };
type Fruit = { on: boolean; x: number; y: number; vx: number; vy: number; r: number; kind: number; cut: boolean; rot: number; vr: number; split: number };
type Target = { on: boolean; x: number; y: number; base: number; phase: number; r: number; pop: number; wait: number; rise: number; c: string };
type Shot = { on: boolean; x: number; y: number; tx: number; ty: number; t: number; target: number };
type Star = { on: boolean; x: number; y: number; vy: number; caught: boolean; rot: number };
type Floater = { on: boolean; x: number; y: number; t: number; text: string };

/** Cara bergerak per tahap tumbuh (lib/growth STAGES 0-11). */
function moveOf(stage: number) {
  if (stage <= 1) return { gait: "merangkak", bob: 2.5, freq: 9, lean: 0.32, low: 14, jump: 260, tilt: 0.05 };
  if (stage <= 3) return { gait: "jalan", bob: 4, freq: 7, lean: 0.06, low: 0, jump: 330, tilt: 0.12 };
  if (stage <= 7) return { gait: "lari", bob: 6, freq: 11, lean: 0.12, low: 0, jump: 430, tilt: 0.04 };
  if (stage <= 10) return { gait: "lari", bob: 4.5, freq: 9, lean: 0.08, low: 0, jump: 400, tilt: 0.03 };
  return { gait: "jalan", bob: 2.5, freq: 5, lean: 0.03, low: 0, jump: 300, tilt: 0.02 };
}

const SKY: Record<Sky, [string, string, string]> = {
  pagi: ["#BFE3F5", "#FCE9C8", "#7FBF7A"],
  siang: ["#8FCBF0", "#DDF1FB", "#6CB56A"],
  sore: ["#F6B27A", "#FBD9A8", "#7DAF63"],
  malam: ["#1E2B4D", "#46507A", "#3E6B4D"],
};
const CALM: [string, string, string] = ["#F3A86B", "#FCE3B8", "#6E9E62"];
const BALLOONS = ["#E9473F", "#F5A623", "#4A90D9", "#8E44AD", "#2EAD6B", "#E5677D"];
export type FinishKind = "dzikir" | "doa" | "afirmasi" | "umum";
/** Awan untuk permainan terbang: posisi tetap (pecahan lebar/tinggi layar), kecepatan relatif ke ketinggian. */
const CLOUDS = [
  { x: 0.12, y: 0.1, s: 1.0, k: 0.5 },
  { x: 0.7, y: 0.25, s: 1.3, k: 0.7 },
  { x: 0.4, y: 0.45, s: 0.8, k: 0.4 },
  { x: 0.9, y: 0.6, s: 1.1, k: 0.9 },
  { x: 0.25, y: 0.75, s: 1.4, k: 1.0 },
  { x: 0.6, y: 0.9, s: 0.9, k: 0.6 },
];
const FRUITS = [
  { c: "#E9473F", in: "#FF8A80", leaf: true },
  { c: "#F5A623", in: "#FFD27F", leaf: true },
  { c: "#5DBB3F", in: "#F05A5A", leaf: false },
  { c: "#8E44AD", in: "#D7A6F0", leaf: true },
];

export class AmalanEngine {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private t = 0;
  private bg: HTMLCanvasElement[] = [];
  private img: HTMLImageElement | null = null;
  private calm = false;
  private calmT = 0;
  private speed = 0;
  private world = 0;
  private ay = 0;
  private avy = 0;
  private air = false;
  private pending = 0;
  private spin = 0;
  private slash = 0;
  private obstacles: Obstacle[] = [];
  private fruits: Fruit[] = Array.from({ length: 8 }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, r: 18, kind: 0, cut: false, rot: 0, vr: 0, split: 0 }));
  private targets: Target[] = Array.from({ length: 3 }, () => ({ on: false, x: 0, y: 0, base: 0, phase: 0, r: 22, pop: 0, wait: 0, rise: 0, c: BALLOONS[0] }));
  private stars: Star[] = Array.from({ length: 8 }, () => ({ on: false, x: 0, y: 0, vy: 0, caught: false, rot: 0 }));
  /** Tangkap bintang: posisi & kecepatan avatar menyamping, hentakan keranjang. */
  private px = 0;
  private pv = 0;
  private bump = 0;
  /** Terbang: ketinggian target & halus (satuan = jumlah ucapan), balon baru, hentakan naik. */
  private altT = 0;
  private altS = 0;
  private newB = 0;
  private kick = 0;
  private shots: Shot[] = Array.from({ length: 6 }, () => ({ on: false, x: 0, y: 0, tx: 0, ty: 0, t: 0, target: -1 }));
  private parts: Particle[] = Array.from({ length: 140 }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, r: 2, c: "#fff", g: 0 }));
  private floats: Floater[] = Array.from({ length: 8 }, () => ({ on: false, x: 0, y: 0, t: 0, text: "" }));
  private spawnT = 0;
  private mv: ReturnType<typeof moveOf>;
  private mul: number;
  private ro: ResizeObserver | null = null;
  private reduce = false;
  /** Kecepatan dunia selama melompat, dihitung supaya rintangan pasti lewat di bawah avatar. */
  private airSpeed = 0;
  private finishKind: FinishKind = "dzikir";
  private trophy = -1;
  private demoT = 0;
  /** Mendengar suara (0..1, halus): gelombang suara di dekat kepala avatar, supaya terasa langsung merespons. */
  private earT = 0;
  private ear = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private opt: { game: GameKey; level: number; stage: number; sky: Sky; demo?: boolean; floatText?: string },
  ) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.mv = moveOf(opt.stage);
    this.mul = [1, 1.3, 1.65][Math.max(0, Math.min(2, opt.level - 1))];
    this.reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.resize();
    if (typeof ResizeObserver !== "undefined") {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(canvas);
    }
    document.addEventListener("visibilitychange", this.onVis);
    this.raf = requestAnimationFrame(this.loop);
  }

  setAvatar(img: HTMLImageElement | null) {
    this.img = img;
  }

  /** HP sedang mendengar suara member (sebelum kata dikenali). */
  listen(on: boolean) {
    this.earT = on ? 1 : 0;
  }

  /** Member berucap n kali. */
  hit(n = 1) {
    for (let i = 0; i < n; i++) this.one(i * 0.12);
  }

  /**
   * Layar penutup, beda per jenis (Ridha, 20 Des 2026):
   * dzikir = senja tenang + kunang-kunang; doa = piala turun + konfeti; afirmasi/umum = ledakan bintang + avatar melompat.
   */
  finish(kind: FinishKind = "dzikir") {
    this.calm = true;
    this.calmT = 0;
    this.finishKind = kind;
    this.drawBg();
    if (kind === "doa") {
      this.trophy = 0;
      this.jump();
    } else if (kind !== "dzikir") {
      this.jump();
      this.burst(this.ax, this.ground - this.ah * 0.6, 40, "#FFD45C");
      this.burst(this.ax, this.ground - this.ah * 0.6, 20, "#FFFFFF");
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    document.removeEventListener("visibilitychange", this.onVis);
  }

  private onVis = () => {
    cancelAnimationFrame(this.raf);
    if (document.visibilityState === "visible") {
      this.last = 0;
      this.raf = requestAnimationFrame(this.loop);
    }
  };

  private get ground() {
    return this.h * 0.78;
  }
  private get ax() {
    const g = this.opt.game;
    return g === "panah" ? this.w * 0.2 : g === "buah" || g === "terbang" ? this.w * 0.5 : g === "bintang" ? this.px || this.w * 0.5 : this.w * 0.28;
  }
  private get ah() {
    return Math.min(this.h * (this.h < 260 ? 0.45 : 0.3), 165) * (0.62 + 0.38 * Math.min(1, this.opt.stage / 8));
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.px && this.w) this.px = (this.px / this.w) * r.width;
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.drawBg();
  }

  /** Latar 3 lapis digambar sekali (lebar 2x layar supaya bisa digeser mulus). */
  private drawBg() {
    if (!this.w) return;
    const [top, bot, grass] = this.calm ? CALM : SKY[this.opt.game === "bintang" ? "malam" : this.opt.sky];
    const night = this.opt.game === "bintang" || this.opt.sky === "malam";
    const mk = () => {
      const c = document.createElement("canvas");
      c.width = Math.round(this.w * 2 * this.dpr);
      c.height = Math.round(this.h * this.dpr);
      const x = c.getContext("2d")!;
      x.scale(this.dpr, this.dpr);
      return [c, x] as const;
    };
    const [sky, sx] = mk();
    const g = sx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    sx.fillStyle = g;
    sx.fillRect(0, 0, this.w * 2, this.h);
    if (night && !this.calm) {
      sx.fillStyle = "rgba(255,255,255,0.8)";
      for (let i = 0; i < 40; i++) sx.fillRect((i * 97.3) % (this.w * 2), ((i * 53.1) % (this.h * 0.5)) + 6, 1.6, 1.6);
      sx.beginPath();
      sx.arc(this.w * 1.6, this.h * 0.18, 16, 0, 7);
      sx.fill();
    } else {
      sx.fillStyle = this.calm ? "rgba(255,236,200,0.95)" : "rgba(255,250,225,0.9)";
      sx.beginPath();
      sx.arc(this.w * (this.calm ? 0.5 : 1.55), this.h * (this.calm ? 0.5 : 0.2), this.calm ? 34 : 22, 0, 7);
      sx.fill();
    }
    const hills = (x: CanvasRenderingContext2D, base: number, amp: number, col: string, n: number) => {
      x.fillStyle = col;
      x.beginPath();
      x.moveTo(0, this.h);
      for (let i = 0; i <= 80; i++) {
        const px = (i / 80) * this.w * 2;
        x.lineTo(px, base - Math.abs(Math.sin((i / 80) * Math.PI * n)) * amp);
      }
      x.lineTo(this.w * 2, this.h);
      x.closePath();
      x.fill();
    };
    const [far, fx] = mk();
    hills(fx, this.h * 0.62, this.h * 0.16, shade(grass, 0.35, top), 3);
    const [near, nx] = mk();
    hills(nx, this.h * 0.72, this.h * 0.1, shade(grass, 0.15, top), 5);
    // Pohon kecil di bukit dekat.
    for (let i = 0; i < 6; i++) {
      const px = ((i + 0.5) / 6) * this.w * 2;
      const py = this.h * 0.7;
      nx.fillStyle = shade(grass, -0.25, "#000");
      nx.beginPath();
      nx.arc(px, py - 14, 11, 0, 7);
      nx.arc(px + 8, py - 9, 8, 0, 7);
      nx.fill();
      nx.fillStyle = "#7A5233";
      nx.fillRect(px - 1.5, py - 6, 3, 8);
    }
    const [gr, gx] = mk();
    const gg = gx.createLinearGradient(0, this.ground, 0, this.h);
    gg.addColorStop(0, grass);
    gg.addColorStop(1, shade(grass, -0.2, "#000"));
    gx.fillStyle = gg;
    gx.fillRect(0, this.ground, this.w * 2, this.h - this.ground);
    gx.fillStyle = "rgba(255,255,255,0.18)";
    for (let i = 0; i < 24; i++) gx.fillRect((i / 24) * this.w * 2, this.ground + 10 + (i % 3) * 9, 18, 3);
    this.bg = [sky, far, near, gr];
  }

  private one(delay: number) {
    const g = this.opt.game;
    if (g === "lompat") {
      const next = this.obstacles.find((o) => !o.cleared);
      if (next) next.cleared = true;
      if (this.air) this.pending = Math.min(3, this.pending + 1);
      else this.jump();
      this.burst(this.ax, this.ground - this.ah * 0.5, 8, "#FFD45C");
    } else if (g === "buah") {
      let best = -1;
      for (let i = 0; i < this.fruits.length; i++) {
        const f = this.fruits[i];
        if (f.on && !f.cut && (best < 0 || f.y < this.fruits[best].y)) best = i;
      }
      if (best < 0) best = this.launchFruit(true);
      const f = this.fruits[best];
      if (f) {
        f.cut = true;
        f.split = 0;
        this.burst(f.x, f.y, 14, FRUITS[f.kind].in);
        this.slash = 1;
        this.float(f.x, f.y - 20);
      }
    } else if (g === "bintang") {
      const s = this.stars.find((v) => !v.on);
      if (s) {
        // Bintang jatuh tepat ke keranjang dalam ~0.5 detik; jeda antar ucapan = awal jatuh lebih tinggi di luar layar.
        const catchY = this.ground - this.ah * 1.0;
        s.vy = (catchY + 12) / (0.55 / this.mul);
        s.on = true;
        s.caught = false;
        s.rot = 0;
        s.x = this.w * (0.15 + Math.random() * 0.7);
        s.y = -12 - delay * s.vy;
      }
    } else if (g === "terbang") {
      this.altT += 1;
      this.newB = 1;
      this.kick = 1;
      const bx = this.ax;
      const by = this.ground - this.ah * 1.5;
      this.burst(bx, by, 12, "#FFD45C");
      this.burst(bx, by, 6, "#FFFFFF");
      this.float(bx, by - 30);
    } else {
      let best = -1;
      for (let i = 0; i < this.targets.length; i++) if (this.targets[i].on && this.targets[i].pop === 0 && !this.shots.some((s) => s.on && s.target === i)) best = best < 0 || this.targets[i].rise > this.targets[best].rise ? i : best;
      if (best < 0) {
        best = this.spawnTarget();
        this.targets[best].rise = 0.6;
      }
      const s = this.shots.find((x) => !x.on);
      const tg = this.targets[best];
      if (s && tg) {
        s.on = true;
        s.x = this.ax + 20;
        s.y = this.ground - this.ah * 0.6;
        s.tx = tg.x;
        s.ty = tg.y;
        s.t = -delay;
        s.target = best;
      }
      this.slash = 1;
    }
  }

  private jump() {
    this.air = true;
    this.avy = -this.mv.jump * (this.reduce ? 0.7 : 1);
    // Jarak rintangan dari titik tunggu sampai benar-benar di belakang avatar, ditempuh selama di udara (+20% cadangan).
    const airTime = (2 * -this.avy) / 1100;
    const dist = this.ah * 0.55 + 18 + 24 + this.ah * 0.32;
    this.airSpeed = (dist / airTime) * 1.2;
    if (this.opt.stage >= 4 && this.opt.level >= 2) this.spin = 1;
  }

  private float(x: number, y: number) {
    const f = this.floats.find((v) => !v.on);
    if (!f) return;
    f.on = true;
    f.x = x;
    f.y = y;
    f.t = 0;
    f.text = this.opt.floatText ?? "+1";
  }

  private burst(x: number, y: number, n: number, c: string) {
    if (this.reduce) n = Math.ceil(n / 3);
    for (const p of this.parts) {
      if (n <= 0) break;
      if (p.on) continue;
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 160;
      p.on = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v - 60;
      p.life = 0;
      p.max = 0.5 + Math.random() * 0.5;
      p.r = 2 + Math.random() * 3;
      p.c = c;
      p.g = 300;
      n--;
    }
  }

  private launchFruit(now = false): number {
    const i = this.fruits.findIndex((f) => !f.on);
    if (i < 0) return -1;
    const f = this.fruits[i];
    f.on = true;
    f.cut = false;
    f.kind = Math.floor(Math.random() * FRUITS.length);
    f.r = 16 + Math.random() * 6;
    f.x = this.w * (0.2 + Math.random() * 0.6);
    f.y = now ? this.h * 0.4 : this.h + 20;
    f.vx = (this.w * 0.5 - f.x) * 0.4 + (Math.random() - 0.5) * 40;
    f.vy = now ? -40 : -(this.h * 1.25 + Math.random() * 60) * Math.min(1.25, this.mul);
    f.rot = 0;
    f.vr = (Math.random() - 0.5) * 4;
    return i;
  }

  private spawnTarget(): number {
    const i = this.targets.findIndex((t) => !t.on);
    if (i < 0) return 0;
    const t = this.targets[i];
    t.on = true;
    t.pop = 0;
    t.rise = 0;
    t.x = this.w * (0.6 + 0.13 * i) + (Math.random() - 0.5) * 20;
    t.base = this.h * (0.22 + 0.14 * i);
    t.y = this.h + 60;
    t.phase = Math.random() * 6;
    t.r = 20 + Math.random() * 4;
    t.c = BALLOONS[Math.floor(Math.random() * BALLOONS.length)];
    return i;
  }

  private update(dt: number) {
    this.t += dt;
    if (this.calm) this.calmT += dt;
    const g = this.opt.game;
    const gravity = 1100;
    if (this.air) {
      this.avy += gravity * dt;
      this.ay += this.avy * dt;
      if (this.spin > 0) this.spin = Math.max(0, this.spin - dt * 1.6);
      if (this.ay >= 0) {
        this.ay = 0;
        this.avy = 0;
        this.air = false;
        if (this.pending > 0) {
          this.pending--;
          this.jump();
        }
      }
    }
    if (this.slash > 0) this.slash = Math.max(0, this.slash - dt * 3);
    this.ear += (this.earT - this.ear) * Math.min(1, dt * (this.earT ? 14 : 5));

    if (g === "lompat") {
      const base = 140 * this.mul;
      while (this.obstacles.length < 3) {
        const lastX = this.obstacles.length ? this.obstacles[this.obstacles.length - 1].x : this.w * 0.8;
        this.obstacles.push({ x: Math.max(this.w + 40, lastX + this.w * (0.45 + Math.random() * 0.2)), kind: Math.floor(Math.random() * 3), cleared: false, t: 0 });
      }
      const waitX = this.ax + this.ah * 0.55 + 18;
      const next = this.obstacles.find((o) => !o.cleared);
      const blocked = !this.calm && next && next.x <= waitX + 1;
      if (this.air && !this.calm) this.speed = Math.max(base, this.airSpeed);
      else this.speed += ((this.calm ? 25 : blocked ? 0 : base) - this.speed) * Math.min(1, dt * (blocked ? 9 : 4));
      const dx = this.speed * dt;
      this.world += dx;
      for (const o of this.obstacles) {
        o.x -= dx;
        if (!o.cleared && o.x < waitX) o.x = waitX;
        if (o.cleared) o.t += dt;
        // Rintangan yang sudah "dibuka" ucapan tapi masih di depan kaki: lompat lagi supaya tidak mendarat di atasnya.
        if (o.cleared && !this.air && o.x > this.ax - 24 && o.x < this.ax + this.ah * 0.55 + 20) this.jump();
      }
      this.obstacles = this.obstacles.filter((o) => o.x > -60);
    } else {
      this.world += (this.calm ? 15 : 30) * dt;
    }

    if (g === "buah" && !this.calm) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT = 1.6 / this.mul;
        if (this.fruits.filter((f) => f.on && !f.cut).length < 2 + this.opt.level) this.launchFruit();
      }
    }
    for (const f of this.fruits) {
      if (!f.on) continue;
      f.vy += (f.cut ? 900 : 620 * this.mul) * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt;
      if (f.cut) f.split += dt;
      if (f.y > this.h + 60 && f.vy > 0) f.on = false;
    }

    if (g === "bintang") {
      let tgt = -1;
      for (let i = 0; i < this.stars.length; i++) {
        const v = this.stars[i];
        if (v.on && !v.caught && (tgt < 0 || v.y > this.stars[tgt].y)) tgt = i;
      }
      if (!this.px) this.px = this.w * 0.5;
      const tx = this.calm ? this.w * 0.5 : tgt >= 0 ? this.stars[tgt].x : this.px;
      const prev = this.px;
      this.px += (tx - this.px) * Math.min(1, dt * (tgt >= 0 ? 12 : 3));
      this.pv = (this.px - prev) / Math.max(dt, 0.001);
      const catchY = this.ground - this.ah * 1.0;
      for (const v of this.stars) {
        if (!v.on) continue;
        v.rot += dt * 3;
        v.y += v.vy * dt;
        if (v.y > catchY * 0.55) v.x += (this.px - v.x) * Math.min(1, dt * 8);
        if (v.y >= catchY) {
          v.on = false;
          this.bump = 1;
          this.slash = 1;
          this.burst(v.x, catchY, 14, "#FFD45C");
          this.burst(v.x, catchY, 6, "#FFFFFF");
          this.float(v.x, catchY - 18);
        }
      }
      if (this.bump > 0) this.bump = Math.max(0, this.bump - dt * 4);
    }
    if (g === "terbang") {
      this.altS += (this.altT - this.altS) * Math.min(1, dt * 5);
      if (this.newB > 0) this.newB = Math.max(0, this.newB - dt * 2.5);
      if (this.kick > 0) this.kick = Math.max(0, this.kick - dt * 3);
    }
    if (g === "panah" && !this.calm) {
      this.spawnT -= dt;
      if (this.spawnT <= 0 && this.targets.filter((t) => t.on).length < Math.min(3, this.opt.level + 1)) {
        this.spawnTarget();
        this.spawnT = 0.7;
      }
    }
    for (const t of this.targets) {
      if (!t.on) continue;
      t.phase += dt * (0.9 + 0.5 * this.mul);
      if (t.rise < 1) t.rise = Math.min(1, t.rise + dt * 1.4);
      const up = (1 - t.rise) * (1 - t.rise);
      t.y = t.base + Math.sin(t.phase) * this.h * 0.06 + up * (this.h - t.base + 60);
      if (t.pop > 0) {
        t.pop += dt * 4;
        // Balon pecah lalu hilang; balon baru menyusul dari bawah setelah jeda.
        if (t.pop >= 1) {
          t.on = false;
          this.spawnT = Math.max(this.spawnT, 0.6);
        }
      }
    }
    for (const s of this.shots) {
      if (!s.on) continue;
      s.t += dt * 2.6;
      if (s.t < 0) continue;
      const tg = this.targets[s.target];
      if (tg?.on) {
        s.tx = tg.x;
        s.ty = tg.y;
      }
      if (s.t >= 1) {
        s.on = false;
        if (tg?.on) {
          tg.pop = 0.01;
          this.burst(tg.x, tg.y, 18, tg.c);
          this.burst(tg.x, tg.y, 8, "#FFFFFF");
          this.float(tg.x, tg.y - 24);
        }
      }
    }

    for (const p of this.parts) {
      if (!p.on) continue;
      p.life += dt;
      if (p.life >= p.max) {
        p.on = false;
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (const f of this.floats) {
      if (!f.on) continue;
      f.t += dt;
      f.y -= 40 * dt;
      if (f.t > 0.9) f.on = false;
    }
    if (this.trophy >= 0) {
      const before = this.trophy;
      this.trophy += dt * 1.2;
      if (before < 1 && this.trophy >= 1) {
        const tx = this.ax + this.ah * 0.45;
        const ty = this.ground - this.ah * 1.05;
        for (const col of ["#FFD45C", "#E9473F", "#4A90D9", "#2EAD6B"]) this.burst(tx, ty, 10, col);
        this.jump();
      }
    }
    // Penutup afirmasi: avatar terus melompat gembira beberapa kali.
    if (this.calm && (this.finishKind === "afirmasi" || this.finishKind === "umum") && !this.air && this.calmT < 3) this.jump();
    // Demo (contoh permainan): ucapan otomatis.
    if (this.opt.demo && !this.calm) {
      this.demoT += dt;
      if (this.demoT > 1.3) {
        this.demoT = 0;
        this.hit(1);
      }
    }
    // Kunang-kunang lembut di layar penutup.
    if (this.calm && Math.random() < dt * (this.finishKind === "dzikir" ? 6 : 2)) {
      const p = this.parts.find((x) => !x.on);
      if (p) Object.assign(p, { on: true, x: Math.random() * this.w, y: this.h * (0.3 + Math.random() * 0.5), vx: (Math.random() - 0.5) * 12, vy: -8 - Math.random() * 10, life: 0, max: 3, r: 1.8, c: "#FFF4C2", g: 0 });
    }
  }

  private draw() {
    const c = this.ctx;
    const { w, h } = this;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const fly = this.opt.game === "terbang";
    // Terbang: bukit & tanah turun menjauh seiring ketinggian.
    const drop = fly ? this.altS * h * 0.1 : 0;
    const layer = (img: HTMLCanvasElement | undefined, k: number, dk = 0) => {
      if (!img) return;
      const dy = drop * dk;
      if (dy >= h) return;
      const off = (this.world * k) % w;
      c.drawImage(img, off * this.dpr, 0, w * this.dpr, h * this.dpr, 0, dy, w, h);
    };
    layer(this.bg[0], 0.02);
    if (fly) this.drawClouds();
    layer(this.bg[1], 0.15, 0.5);
    layer(this.bg[2], 0.4, 0.8);
    layer(this.bg[3], 1, 1);

    if (this.opt.game === "lompat") for (const o of this.obstacles) this.drawObstacle(o);
    if (this.opt.game === "panah") for (const t of this.targets) if (t.on) this.drawTarget(t);

    this.drawAvatar();
    if (this.opt.game === "bintang") this.drawCatch();
    if (fly) this.drawBunch();

    for (const f of this.fruits) if (f.on) this.drawFruit(f);
    for (const s of this.shots) if (s.on && s.t >= 0) this.drawShot(s);
    if (this.slash > 0 && this.opt.game === "buah") {
      c.strokeStyle = `rgba(255,255,255,${this.slash * 0.9})`;
      c.lineWidth = 5 * this.slash;
      c.lineCap = "round";
      c.beginPath();
      c.arc(this.ax, this.ground - this.ah * 0.7, this.ah * 0.9, -2.6 + (1 - this.slash) * 1.2, -1.0 + (1 - this.slash) * 1.2);
      c.stroke();
    }
    for (const p of this.parts) {
      if (!p.on) continue;
      c.globalAlpha = 1 - p.life / p.max;
      c.fillStyle = p.c;
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    c.font = "bold 18px system-ui, sans-serif";
    c.textAlign = "center";
    for (const f of this.floats) {
      if (!f.on) continue;
      c.globalAlpha = Math.max(0, 1 - f.t / 0.9);
      c.fillStyle = "#fff";
      c.strokeStyle = "rgba(139,34,32,0.8)";
      c.lineWidth = 3;
      c.strokeText(f.text, f.x, f.y);
      c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
    if (this.calm) {
      c.fillStyle = `rgba(60,20,20,${Math.min(this.finishKind === "dzikir" ? 0.35 : 0.15, this.calmT * 0.25)})`;
      c.fillRect(0, 0, w, h);
    }
    if (this.trophy >= 0) this.drawTrophy();
  }

  private shadow(x: number, y: number, rw: number, k = 1) {
    const c = this.ctx;
    c.fillStyle = `rgba(0,0,0,${0.18 * k})`;
    c.beginPath();
    c.ellipse(x, y, rw, rw * 0.28, 0, 0, 7);
    c.fill();
  }

  private drawAvatar() {
    const c = this.ctx;
    const mv = this.mv;
    const moving = this.opt.game === "lompat" ? this.speed > 8 : true;
    const phase = this.t * mv.freq * (this.calm ? 0.4 : 1);
    const bob = this.air ? 0 : Math.abs(Math.sin(phase)) * mv.bob * (moving ? 1 : 0.35);
    const tilt = this.air ? 0 : Math.sin(phase) * mv.tilt * (moving ? 1 : 0.3);
    const lean =
      this.opt.game === "lompat" && moving && !this.calm
        ? mv.lean
        : this.opt.game === "bintang"
          ? Math.max(-0.2, Math.min(0.2, this.pv / 900))
          : mv.gait === "merangkak"
            ? mv.lean * 0.6
            : 0;
    const ah = this.ah;
    const aw = (ah * 120) / 140;
    const fly = this.opt.game === "terbang";
    const x = this.ax + (fly ? Math.sin(this.t * 1.1) * (this.calm ? 3 : 6) : 0);
    const lift = Math.min(1, this.altS / 1.5);
    const gy = fly ? this.ground + (this.h * 0.9 - this.ground) * lift : this.ground;
    const y = gy + this.ay - bob + mv.low * (ah / 120) + (fly ? Math.sin(this.t * 1.6) * 3 - this.kick * 10 : 0);
    const k = Math.max(0.35, 1 + this.ay / 300);
    if (!fly || lift < 0.6) this.shadow(x, this.ground + 2, aw * 0.35 * k, k * (fly ? 1 - lift : 1));
    c.save();
    c.translate(x, y);
    const sq = this.air ? 1 + Math.min(0.08, Math.abs(this.avy) / 6000) : 1 - bob * 0.006;
    c.rotate(lean + tilt + (this.spin > 0 ? (1 - this.spin) * Math.PI * 2 : 0) + (this.slash > 0 && this.opt.game !== "lompat" ? -0.15 * this.slash : 0));
    c.scale(2 - sq, sq);
    if (this.img && this.img.complete && this.img.naturalWidth) c.drawImage(this.img, -aw / 2, -ah, aw, ah);
    else {
      c.fillStyle = "#8B2220";
      c.beginPath();
      c.arc(0, -ah * 0.6, ah * 0.3, 0, 7);
      c.fill();
    }
    c.restore();
    if (this.ear > 0.05 && !this.calm) this.drawEar(x, y - ah * 0.72, aw);
  }

  /** Gelombang suara ")))" di samping kepala, berdenyut selama suara terdengar. */
  private drawEar(x: number, y: number, aw: number) {
    const c = this.ctx;
    const ox = x + aw * 0.42;
    c.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const ph = (this.t * 2.2 + i / 3) % 1;
      c.strokeStyle = `rgba(255,212,92,${this.ear * (1 - ph) * 0.95})`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(ox, y, 8 + ph * 22, -0.7, 0.7);
      c.stroke();
    }
  }

  private drawObstacle(o: Obstacle) {
    const c = this.ctx;
    const gy = this.ground;
    const s = Math.min(1, this.ah / 110);
    this.shadow(o.x, gy + 2, 20 * s);
    c.save();
    c.translate(o.x, gy);
    if (o.cleared) c.globalAlpha = Math.max(0.35, 1 - o.t * 0.8);
    if (o.kind === 0) {
      const g = c.createLinearGradient(0, -30 * s, 0, 0);
      g.addColorStop(0, "#B5AFA6");
      g.addColorStop(1, "#7C766E");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, -12 * s, 20 * s, 14 * s, 0, Math.PI, 0);
      c.lineTo(20 * s, 0);
      c.lineTo(-20 * s, 0);
      c.fill();
    } else if (o.kind === 1) {
      c.fillStyle = "#3F8F4E";
      for (const [dx, dy, r] of [[-10, -10, 11], [8, -12, 12], [0, -20, 10]] as const) {
        c.beginPath();
        c.arc(dx * s, dy * s, r * s, 0, 7);
        c.fill();
      }
      c.fillStyle = "#F28BA8";
      for (const [dx, dy] of [[-8, -16], [6, -20], [10, -8]] as const) {
        c.beginPath();
        c.arc(dx * s, dy * s, 3 * s, 0, 7);
        c.fill();
      }
    } else {
      c.fillStyle = "#C98B4B";
      c.fillRect(-16 * s, -28 * s, 32 * s, 28 * s);
      c.fillStyle = "#E3A867";
      c.beginPath();
      c.moveTo(-16 * s, -28 * s);
      c.lineTo(-8 * s, -34 * s);
      c.lineTo(24 * s, -34 * s);
      c.lineTo(16 * s, -28 * s);
      c.fill();
      c.strokeStyle = "#8F5C2C";
      c.lineWidth = 2;
      c.strokeRect(-16 * s, -28 * s, 32 * s, 28 * s);
    }
    if (o.cleared) {
      c.fillStyle = "#FFD45C";
      c.font = `${16 * s + 6}px system-ui`;
      c.textAlign = "center";
      c.fillText("★", 0, -40 * s - o.t * 20);
    }
    c.restore();
  }

  private drawFruit(f: Fruit) {
    const c = this.ctx;
    const k = FRUITS[f.kind];
    const halves = f.cut ? [-1, 1] : [0];
    for (const side of halves) {
      c.save();
      c.translate(f.x + side * f.split * 70, f.y);
      c.rotate(f.rot + side * f.split * 2);
      c.fillStyle = k.c;
      c.beginPath();
      if (f.cut) c.arc(0, 0, f.r, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? Math.PI * 1.5 : Math.PI / 2);
      else c.arc(0, 0, f.r, 0, 7);
      c.fill();
      if (f.cut) {
        c.fillStyle = k.in;
        c.beginPath();
        c.ellipse(0, 0, f.r * 0.22, f.r * 0.85, 0, 0, 7);
        c.fill();
      } else {
        c.fillStyle = "rgba(255,255,255,0.35)";
        c.beginPath();
        c.arc(-f.r * 0.35, -f.r * 0.35, f.r * 0.28, 0, 7);
        c.fill();
        if (k.leaf) {
          c.fillStyle = "#3F8F4E";
          c.beginPath();
          c.ellipse(f.r * 0.2, -f.r, f.r * 0.32, f.r * 0.14, -0.5, 0, 7);
          c.fill();
        }
      }
      c.restore();
    }
  }

  /** Balon: badan elips mengilap, simpul, dan tali. Saat kena: mengembang sebentar lalu pecah. */
  private drawTarget(t: Target) {
    const c = this.ctx;
    if (t.pop > 0.35) return;
    const s = t.pop > 0 ? 1 + t.pop * 1.2 : 1;
    const r = t.r;
    c.save();
    c.translate(t.x, t.y);
    c.rotate(Math.sin(t.phase * 0.8) * 0.08);
    c.strokeStyle = "rgba(90,60,40,0.55)";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, r * 1.2 + 4);
    c.quadraticCurveTo(6, r * 1.2 + 18, -2, r * 1.2 + 34);
    c.stroke();
    c.scale(s, s);
    const g = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.3);
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(0.18, t.c);
    g.addColorStop(1, shade(t.c, -0.25, "#000"));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, r, r * 1.2, 0, 0, 7);
    c.fill();
    c.fillStyle = shade(t.c, -0.2, "#000");
    c.beginPath();
    c.moveTo(-4, r * 1.2 - 1);
    c.lineTo(4, r * 1.2 - 1);
    c.lineTo(0, r * 1.2 + 5);
    c.closePath();
    c.fill();
    c.restore();
  }

  private starPath(x: number, y: number, r: number, rot: number) {
    const c = this.ctx;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = rot + (i / 10) * Math.PI * 2 - Math.PI / 2;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
  }

  /** Tangkap bintang: bintang berkilau jatuh, lalu keranjang emas di atas kepala avatar. */
  private drawCatch() {
    const c = this.ctx;
    for (const v of this.stars) {
      if (!v.on) continue;
      c.globalAlpha = 0.35;
      c.fillStyle = "#FFE9A8";
      c.beginPath();
      c.arc(v.x, v.y, 17, 0, 7);
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = "#FFD45C";
      this.starPath(v.x, v.y, 11, Math.sin(v.rot) * 0.4);
      c.fill();
    }
    const bw = this.ah * 0.42;
    const top = this.ground - this.ah * 1.0 - 4 + this.bump * 4;
    c.save();
    c.translate(this.ax, top);
    c.rotate(Math.max(-0.2, Math.min(0.2, this.pv / 1200)));
    const g = c.createLinearGradient(0, 0, 0, bw * 0.7);
    g.addColorStop(0, "#FFE58A");
    g.addColorStop(1, "#C98A12");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-bw, 0);
    c.quadraticCurveTo(-bw * 0.8, bw * 0.75, 0, bw * 0.75);
    c.quadraticCurveTo(bw * 0.8, bw * 0.75, bw, 0);
    c.closePath();
    c.fill();
    c.strokeStyle = "#8F5C2C";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-bw, 0);
    c.lineTo(bw, 0);
    c.stroke();
    c.restore();
  }

  /** Terbang: awan bergeser turun seiring naik, makin dekat makin cepat. */
  private drawClouds() {
    const c = this.ctx;
    const span = this.h * 1.4;
    c.fillStyle = "rgba(255,255,255,0.82)";
    for (let i = 0; i < CLOUDS.length; i++) {
      const o = CLOUDS[i];
      const yy = ((((o.y * span + this.altS * this.h * 0.28 * o.k) % span) + span) % span) - this.h * 0.2;
      const xx = o.x * this.w + Math.sin(this.t * 0.3 + i) * 10 + ((this.world * 0.3 * o.k) % this.w);
      const s = o.s * Math.max(0.6, this.h / 220) * 18;
      const px = ((xx % (this.w + 120)) + this.w + 120) % (this.w + 120) - 60;
      c.beginPath();
      c.arc(px, yy, s, 0, 7);
      c.arc(px + s * 1.1, yy + s * 0.2, s * 0.8, 0, 7);
      c.arc(px - s * 1.1, yy + s * 0.25, s * 0.7, 0, 7);
      c.fill();
    }
  }

  /** Terbang: seikat balon di atas avatar, bertambah satu tiap ucapan (maks 9). */
  private drawBunch() {
    const c = this.ctx;
    const n = Math.min(9, 3 + Math.floor(this.altT));
    const lift = Math.min(1, this.altS / 1.5);
    const ah = this.ah;
    const sway = Math.sin(this.t * 1.1) * (this.calm ? 3 : 6);
    const hx = this.ax + sway;
    const hy = this.ground + (this.h * 0.9 - this.ground) * lift + Math.sin(this.t * 1.6) * 3 - this.kick * 10 + this.ay - ah * 0.85;
    const r = Math.max(11, ah * 0.2);
    for (let i = 0; i < n; i++) {
      const ang = (i - (n - 1) / 2) * 0.3 + Math.sin(this.t * 0.9 + i) * 0.04;
      const dist = ah * 0.5 + r + (i % 2) * r * 1.1;
      const bx = hx + Math.sin(ang) * dist * 1.1;
      const by = hy - Math.cos(ang) * dist;
      const sc = i === n - 1 && this.altT > 0 ? 1 - this.newB * 0.8 : 1;
      const col = BALLOONS[i % BALLOONS.length];
      c.strokeStyle = "rgba(90,60,40,0.55)";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(bx, by + r * 1.2 * sc);
      c.stroke();
      c.save();
      c.translate(bx, by);
      c.scale(sc, sc);
      const g = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.3);
      g.addColorStop(0, "#FFFFFF");
      g.addColorStop(0.18, col);
      g.addColorStop(1, shade(col, -0.25, "#000"));
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 0, r, r * 1.2, 0, 0, 7);
      c.fill();
      c.restore();
    }
  }

  /** Piala emas di layar penutup doa. */
  private drawTrophy() {
    const c = this.ctx;
    const k = Math.min(1, this.trophy);
    const e = 1 - (1 - k) * (1 - k);
    const x = this.ax + this.ah * 0.45;
    const y = this.ground - this.ah * 1.05 - (1 - e) * this.h * 0.5;
    const s = this.ah / 110;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.globalAlpha = 0.35 + 0.25 * Math.sin(this.t * 3);
    c.fillStyle = "#FFE9A8";
    c.beginPath();
    c.arc(0, -6, 38, 0, 7);
    c.fill();
    c.globalAlpha = 1;
    const g = c.createLinearGradient(-20, -30, 20, 10);
    g.addColorStop(0, "#FFE58A");
    g.addColorStop(0.5, "#F2B632");
    g.addColorStop(1, "#C98A12");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-18, -28);
    c.lineTo(18, -28);
    c.quadraticCurveTo(18, 2, 0, 6);
    c.quadraticCurveTo(-18, 2, -18, -28);
    c.fill();
    c.strokeStyle = "#E0A322";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(-19, -18, 8, Math.PI * 0.5, Math.PI * 1.5);
    c.arc(19, -18, 8, -Math.PI * 0.5, Math.PI * 0.5);
    c.stroke();
    c.fillStyle = "#C98A12";
    c.fillRect(-4, 6, 8, 10);
    c.fillRect(-13, 16, 26, 7);
    c.fillStyle = "#FFF6D0";
    c.font = "bold 12px system-ui";
    c.textAlign = "center";
    c.fillText("★", 0, -10);
    c.restore();
  }

  private drawShot(s: Shot) {
    const c = this.ctx;
    const e = s.t * (2 - s.t);
    const x = s.x + (s.tx - s.x) * e;
    const y = s.y + (s.ty - s.y) * e - Math.sin(Math.PI * s.t) * 40;
    c.save();
    c.translate(x, y);
    c.rotate(this.t * 12);
    c.fillStyle = "#FFD45C";
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 5 : 12;
      const a = (i / 10) * Math.PI * 2;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.restore();
    const p = this.parts.find((v) => !v.on);
    if (p && !this.reduce) Object.assign(p, { on: true, x, y, vx: 0, vy: 0, life: 0, max: 0.3, r: 3, c: "rgba(255,212,92,0.7)", g: 0 });
  }

  private loop = (now: number) => {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    this.last = now;
    if (this.w) {
      this.update(dt);
      this.draw();
    }
    this.raf = requestAnimationFrame(this.loop);
  };
}

/** Campur warna hex ke arah warna lain (k 0-1); k negatif = gelapkan ke hitam. */
function shade(hex: string, k: number, toward: string): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex);
  const b = k < 0 ? [0, 0, 0] : p(toward);
  const m = Math.abs(k);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * m)).join(",")})`;
}
