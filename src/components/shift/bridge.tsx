"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Play } from "lucide-react";
import { taskTimer, setTaskStatus } from "@/app/actions/team";
import type { BridgeKind, BridgeView, getDueShift } from "@/lib/shift-bridge-server";
import { PendingButton } from "@/components/pending-button";
import { BackLayer } from "@/lib/back-layer";
import { BRIDGE_EVT, BRIDGE_REPORTED } from "@/lib/shift-bridge";
import { clockAt } from "@/lib/shift";
import { geoTag } from "@/lib/work-geo";
import { StartShift } from "./my-shift";

/** Tidak memakai server action, supaya jawabannya tidak dibuang saat alamat halaman dirapikan (lihat api/shift/sambung). */
const load = async <T,>(kind: string, id = ""): Promise<T | null> => {
  const r = await fetch(`/api/shift/sambung?jenis=${kind}&id=${encodeURIComponent(id)}`, { cache: "no-store" });
  return r.ok ? ((await r.json()) as T) : null;
};

const KINDS = ["mulai", "selesai", "beres"];
const SKIP = "eclub_sambung_nanti";
/** Jawaban "nanti" diingat per shift, supaya tidak ditanya berulang. */
const skipped = (key: string) => {
  try { return localStorage.getItem(SKIP) === key; } catch { return false; }
};
const skip = (key: string) => {
  try { localStorage.setItem(SKIP, key); } catch {}
};

const DUE = "eclub_shift_cek";
const SNOOZE = 15 * 60_000;
/** "Masih bekerja" saat jadwal sudah selesai: ditanya lagi 30 menit kemudian. */
const SNOOZE_END = 30 * 60_000;
/** Boleh dicek lagi sejak kapan: bukan anggota tim bisnis = besok, menekan "Nanti" = 15 menit lagi. */
const dueFrom = () => {
  try { return Number(localStorage.getItem(DUE)) || 0; } catch { return 0; }
};
const dueAfter = (ms: number) => {
  try { localStorage.setItem(DUE, String(Date.now() + ms)); } catch {}
};

/**
 * Satu pop-up yang menyambungkan Shift dan Aktivitas saat mulai dan selesai.
 * Datang dari alamat (?sambung=mulai-<aktivitas>) atau dari sambungShift() di klien.
 */
export function ShiftBridge() {
  const [view, setView] = useState<BridgeView | null>(null);
  const waiting = useRef<{ kind: BridgeKind; id: string } | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  const ask = useCallback(async (kind: BridgeKind, id: string) => {
    const v = await load<BridgeView>(kind, id).catch(() => null);
    if (!v) return;
    if (v.type === "shift" && skipped(`m-${v.key}`)) return;
    // Sudah menjawab "masih bertugas": tanya lagi hanya setelah jam shiftnya habis.
    if (v.type === "end" && skipped(`${v.allDone ? "s" : "t"}-${v.key}`) && !(v.ends && Date.parse(v.ends) < Date.now())) return;
    setView(v);
  }, []);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ kind: BridgeKind; id: string }>).detail;
      if (d) ask(d.kind, d.id);
    };
    const onReported = () => {
      const w = waiting.current;
      waiting.current = null;
      if (w) ask(w.kind, w.id);
    };
    window.addEventListener(BRIDGE_EVT, on);
    window.addEventListener(BRIDGE_REPORTED, onReported);
    return () => {
      window.removeEventListener(BRIDGE_EVT, on);
      window.removeEventListener(BRIDGE_REPORTED, onReported);
    };
  }, [ask]);

  useEffect(() => { waiting.current = null; }, [pathname]);

  useEffect(() => {
    const raw = search.get("sambung");
    if (!raw) return;
    const kind = raw.slice(0, raw.indexOf("-"));
    const id = raw.slice(raw.indexOf("-") + 1);
    const report = search.get("lapor") === "1";
    const url = new URL(location.href);
    url.searchParams.delete("sambung");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (!KINDS.includes(kind)) return;
    // Laporan pekerjaan diisi dulu, baru ditanya soal shift.
    if (report) waiting.current = { kind: kind as BridgeKind, id };
    else ask(kind as BridgeKind, id);
  }, [search, ask]);

  // Sudah waktunya shift: ditanya saat aplikasi dibuka, dibuka lagi, atau saat jamnya tiba.
  // Halaman Shift dan Kasir sudah punya tombol Mulai shift sendiri.
  const quiet = pathname === "/shift" || pathname.startsWith("/bisnis/kasir");
  const busy = useRef(false);
  busy.current = quiet || !!view;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = 0;
    const check = async () => {
      clearTimeout(timer);
      if (document.visibilityState !== "visible" || Date.now() < dueFrom() || Date.now() - last < 60_000) return;
      last = Date.now();
      const r = await load<Awaited<ReturnType<typeof getDueShift>>>("waktunya").catch(() => null);
      if (!r) return;
      if (!r.member) return dueAfter(6 * 3600_000);
      if (r.view && !busy.current && !(r.view.type === "shift" && skipped(`m-${r.view.key}`))) setView((v) => v ?? r.view);
      const wait = r.next ? Date.parse(r.next) - Date.now() : 0;
      if (wait > 0 && wait < 12 * 3600_000) timer = setTimeout(check, wait + 1000);
    };
    // Beri jeda supaya halaman tampil dulu.
    const first = setTimeout(check, 1500);
    document.addEventListener("visibilitychange", check);
    window.addEventListener(DUE, check);
    return () => {
      clearTimeout(first);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener(DUE, check);
    };
  }, []);

  if (!view) return null;
  const close = () => setView(null);
  const later = () => {
    const wait = view.type === "end" ? SNOOZE_END : SNOOZE;
    if (view.type !== "tasks" && view.due) { dueAfter(wait); setTimeout(() => window.dispatchEvent(new Event(DUE)), wait + 1000); }
    else if (view.type === "shift") skip(`m-${view.key}`);
    else if (view.type === "end") skip(`${view.allDone ? "s" : "t"}-${view.key}`);
    close();
  };
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={close} role="presentation">
      <BackLayer onBack={close} />
      <div role="dialog" aria-modal="true" aria-labelledby="sambung-judul" onClick={(e) => e.stopPropagation()} className="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-white p-5 shadow-xl">
        {view.type === "shift" && (
          <>
            <h2 id="sambung-judul" className="text-lg font-bold text-heading">{view.due ? "Waktunya mulai shift" : "Mulai shift juga?"}</h2>
            <p className="mb-4 mt-1 text-sm text-muted">Anda terjadwal shift <b className="text-heading">{view.planName}</b> di <b className="text-heading">{view.shop.name}</b>, jam {clockAt(view.starts)}–{clockAt(view.ends)} WIB.{view.due ? " Sudah di tempat?" : ""}</p>
            <StartShift shop={view.shop} planId={view.plan} label="Ya, mulai shift" onDone={close} />
            <button type="button" onClick={later} className="btn-ghost mt-2 w-full">{view.due ? "Belum, ingatkan 15 menit lagi" : "Tidak, kerjakan tugas saja"}</button>
          </>
        )}
        {view.type === "end" && (
          <>
            <h2 id="sambung-judul" className="text-lg font-bold text-heading">{view.due ? "Shift sudah selesai?" : view.allDone ? "Tugas Anda beres 🎉" : "Selesaikan shift juga?"}</h2>
            <p className="mb-4 mt-1 text-sm text-muted">Shift <b className="text-heading">{view.planName}</b> di <b className="text-heading">{view.shopName}</b> masih berjalan{view.ends ? `, jadwalnya sampai ${clockAt(view.ends)} WIB` : ""}. {view.due ? "Sudah pulang? Selesaikan dulu, supaya jam kerja Anda benar." : view.allDone ? "Mau diselesaikan juga?" : view.left ? `Tugas ini beres, masih ada ${view.left} tugas lagi.` : "Timer tugas Anda sudah berhenti."}</p>
            <button type="button" onClick={() => { close(); router.push("/shift?selesai=1"); }} className="btn-primary w-full">Ya, selesaikan shift</button>
            <button type="button" onClick={later} className="btn-ghost mt-2 w-full">{view.due ? "Masih bekerja, ingatkan 30 menit lagi" : "Belum, saya masih bertugas"}</button>
          </>
        )}
        {view.type === "tasks" && (
          <>
            <h2 id="sambung-judul" className="text-lg font-bold text-heading">{view.after === "mulai" ? "Mulai kerjakan tugas juga?" : `${view.count} tugas belum selesai`}</h2>
            <p className="mb-3 mt-1 text-sm text-muted">{view.after === "mulai" ? `Shift sudah mulai. Anda juga punya ${view.count} tugas untuk dikerjakan.` : "Shift sudah selesai. Beri tahu tim soal tugas yang tersisa, sekali isi saja."}</p>
            <ul className="space-y-2">
              {view.tasks.map((t) => {
                const text = <span className="min-w-0 flex-1 text-left"><b className="block truncate text-sm text-heading">{t.title}</b><span className="block truncate text-xs text-muted">{t.ws_name}</span></span>;
                const row = "flex w-full items-center gap-2 rounded-xl border border-line px-3 py-2.5";
                if (view.after === "mulai" && t.timer)
                  return (
                    <li key={t.id}>
                      <form action={t.started ? taskTimer : setTaskStatus} {...geoTag("ws", t.ws)} className={row}>
                        <input type="hidden" name="id" value={t.id} />
                        {t.started ? <input type="hidden" name="op" value="start" /> : <><input type="hidden" name="to" value="start" /><input type="hidden" name="go" value="1" /></>}
                        {text}
                        <PendingButton className="btn-start shrink-0 px-3 py-2 text-xs"><Play className="h-3.5 w-3.5" /> {t.started ? "Lanjut" : "Mulai"}</PendingButton>
                      </form>
                    </li>
                  );
                return (
                  <li key={t.id}>
                    <Link href={`/tim/${t.ws}/tugas/${t.id}${view.after === "selesai" ? "?lapor=1#lapor" : ""}`} onClick={close} className={row}>
                      {text}
                      <span className="flex shrink-0 items-center text-xs font-semibold text-brand">{view.after === "selesai" ? "Laporkan" : "Buka"} <ChevronRight className="h-4 w-4" /></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {view.count > view.tasks.length && <Link href="/today" onClick={close} className="mt-2 block text-center text-xs font-semibold text-brand">+{view.count - view.tasks.length} tugas lagi di Hari ini</Link>}
            <button type="button" onClick={close} className="btn-ghost mt-3 w-full">Nanti saja</button>
          </>
        )}
      </div>
    </div>
  );
}
