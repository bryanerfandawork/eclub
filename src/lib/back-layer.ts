"use client";

import { useEffect, useRef } from "react";

/**
 * Tombol kembali HP menutup lapisan paling atas (pop-up, lembar, layar penuh), bukan memindahkan halaman di belakangnya
 * (Ridha, 28 Des 2026). Satu tumpukan untuk seluruh aplikasi, jadi konfirmasi di atas lembar tertutup lebih dulu.
 *
 * Tiap lapisan menambah satu penanda di riwayat browser (`eclubLapis` = nomor lapisan). Perpindahan antar penanda ditahan
 * dari router Next, jadi halamannya tidak dimuat ulang. Ditutup lewat tombol = penandanya dibersihkan sesudahnya.
 */
const KEY = "eclubLapis";

type Layer = {
  /** Dipanggil saat kembali ditekan. */
  back: () => void;
  /** watch = dijaga CloseWatcher (Android), history = dijaga penanda riwayat. */
  kind: "watch" | "history";
};
type Watcher = { onclose: (() => void) | null; destroy: () => void };

const layers: Layer[] = [];
let installed = false;
/** Keadaan riwayat terakhir, sebelum kembali ditekan. */
let last: { depth: number; path: string; href: string; state: Record<string, unknown> } = { depth: 0, path: "", href: "", state: {} };
/** Penanda sisa sedang dihapus oleh kode ini, bukan oleh orangnya. */
let pruning = false;
let pruneGuard: ReturnType<typeof setTimeout> | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Sudah menyentuh layar sejak halaman ini terbuka. */
let touched = false;
let leavingAt = 0;
let watcher: Watcher | null = null;

const depthOf = (s: unknown) => Number((s as Record<string, unknown> | null)?.[KEY] ?? 0) || 0;
const marks = () => layers.filter((l) => l.kind === "history");

function track() {
  if (last.path !== location.pathname) touched = false;
  last = { depth: depthOf(history.state), path: location.pathname, href: location.href, state: history.state ?? {} };
}

/** Samakan jumlah penanda dengan jumlah lapisan yang terbuka. */
function sync() {
  if (pruning) return;
  const want = marks().length;
  for (let i = last.depth + 1; i <= want; i++) history.pushState({ ...history.state, [KEY]: i }, "");
  if (last.depth <= want) return;
  // Browser sedang membuka alamat lain (mis. WhatsApp): mundur sekarang bisa membatalkannya.
  if (Date.now() - leavingAt < 3000) return later(3000);
  pruning = true;
  clearTimeout(pruneGuard);
  pruneGuard = setTimeout(() => (pruning = false), 1000);
  history.go(want - last.depth);
}

function later(ms: number) {
  clearTimeout(timer);
  timer = setTimeout(sync, ms);
}

function onPop(e: PopStateEvent) {
  const from = last;
  const to = depthOf(history.state);
  const mine = from.depth > to && from.path === location.pathname;
  const cleaning = pruning;
  pruning = false;
  if (!mine) {
    track();
    // Mendarat di penanda sisa (mis. pop-up ditinggal lewat link): lewati, searah dengan yang ditekan.
    if (to > marks().length && to > from.depth && from.path === last.path) {
      history.forward();
      return later(400);
    }
    return later(60);
  }
  // Halamannya sama, jadi router tidak perlu tahu. Alamat dan isinya mengikuti yang sedang tampil.
  e.stopImmediatePropagation();
  history.replaceState({ ...history.state, ...from.state, [KEY]: to }, "", from.href);
  if (cleaning) return sync();
  for (const l of marks().slice(to).reverse()) l.back();
  // Lapisan yang menolak ditutup (mis. sedang menyimpan) dipasangi penanda lagi.
  later(150);
}

/**
 * Pop-up yang muncul sendiri sebelum layar disentuh: Chrome Android melewati penanda riwayat yang dibuat tanpa sentuhan,
 * jadi dipakai CloseWatcher. Browser lain tetap memakai riwayat.
 */
function canWatch() {
  return !touched && "CloseWatcher" in window && /Android/.test(navigator.userAgent) && !/; wv\)/.test(navigator.userAgent);
}

function watch() {
  if (!layers.some((l) => l.kind === "watch")) {
    watcher?.destroy();
    watcher = null;
    return;
  }
  if (watcher) return;
  const w = new (window as unknown as { CloseWatcher: new () => Watcher }).CloseWatcher();
  w.onclose = () => {
    if (watcher === w) watcher = null;
    const top = layers.at(-1);
    if (top?.kind === "history" && last.depth === marks().length) history.back();
    else top?.back();
    setTimeout(watch, 150);
  };
  watcher = w;
}

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const push = history.pushState;
  const replace = history.replaceState;
  history.pushState = function (this: History, ...a: Parameters<History["pushState"]>) {
    push.apply(this, a);
    track();
  };
  history.replaceState = function (this: History, data: unknown, unused: string, url?: string | URL | null) {
    // Next menulis ulang keadaan riwayat setiap halaman disegarkan: penandanya jangan ikut hilang.
    const same = url == null || new URL(url, location.href).pathname === location.pathname;
    const d = data as Record<string, unknown> | null;
    replace.call(this, last.depth && same && d?.[KEY] === undefined ? { ...d, [KEY]: last.depth } : data, unused, url);
    track();
  };
  track();
  const touch = () => (touched = true);
  // Fase capture: berjalan sebelum router Next dan pendengar halaman.
  window.addEventListener("popstate", onPop, true);
  window.addEventListener("pointerdown", touch, true);
  window.addEventListener("keydown", touch, true);
  window.addEventListener("beforeunload", () => (leavingAt = Date.now()));
  // Penanda sisa dari sebelum halaman dimuat ulang.
  if (last.depth) later(1500);
}
install();

function open(back: () => void): Layer {
  const l: Layer = { back, kind: canWatch() ? "watch" : "history" };
  layers.push(l);
  if (l.kind === "watch") watch();
  else sync();
  return l;
}

function closed(l: Layer) {
  const i = layers.indexOf(l);
  if (i >= 0) layers.splice(i, 1);
  if (l.kind === "watch") watch();
  // Ditunda sebentar: pop-up berikutnya atau halaman baru yang langsung terbuka memakai penanda yang sama.
  else later(60);
}

/** Kembali ditekan selama `on` = `onBack()`. Dipasang di komponen pop-up. */
export function useBackLayer(on: boolean, onBack: () => void) {
  const cb = useRef(onBack);
  cb.current = onBack;
  const layer = useRef<Layer | null>(null);
  useEffect(() => {
    if (!on) return;
    const l = (layer.current = open(() => cb.current()));
    return () => {
      layer.current = null;
      closed(l);
    };
  }, [on]);
  return layer;
}

/** Mundur satu penanda bila lapisan ini yang paling atas. false = tidak bisa, tutup langsung saja. */
export function stepBack(l: Layer | null): boolean {
  if (!l || l.kind !== "history" || pruning || layers.at(-1) !== l || last.depth !== marks().length) return false;
  history.back();
  return true;
}

/** Sama dengan `useBackLayer`, ditaruh di dalam isi pop-up yang hanya digambar saat terbuka. */
export function BackLayer({ onBack }: { onBack: () => void }) {
  useBackLayer(true, onBack);
  return null;
}
