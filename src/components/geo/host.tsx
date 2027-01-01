"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import { BackLayer } from "@/lib/back-layer";
import { GEO_EVT, geoKnown, geoNeeded, passGeo, readFix, type GeoAsk } from "@/lib/geo-client";
import { meters, type GeoKind, type GeoResult } from "@/lib/work-geo";

/** Form yang baru lolos cek: boleh dikirim ulang (termasuk sesudah jendela konfirmasi) selama semenit. */
const passed = new WeakMap<HTMLFormElement, number>();

type View = { state: "check" | "denied" | "timeout" | "unsupported" | "far" | "weak" | "error"; r?: GeoResult };

/**
 * Lokasi kerja (SQL 182). Satu jendela untuk semua tombol mulai.
 * Form: beri {...geoTag("ws", id)}. Kode klien: `if (!(await passGeo("shop", id))) return;`.
 * Lokasi hanya dibaca di sini, setelah orangnya menekan mulai. Penjaga sebenarnya ada di database.
 * Harus dipasang SEBELUM ConfirmHost, supaya lokasi dicek dulu lalu konfirmasinya muncul sekali.
 */
export function GeoHost() {
  const [view, setView] = useState<View | null>(null);
  const ask = useRef<GeoAsk | null>(null);
  const run = useRef(0);

  const finish = useCallback((ok: boolean) => {
    run.current++;
    const a = ask.current;
    ask.current = null;
    setView(null);
    a?.resolve(ok);
  }, []);

  const check = useCallback(async () => {
    const a = ask.current;
    if (!a) return;
    const n = ++run.current;
    setView({ state: "check" });
    try {
      const fix = await readFix();
      if (n !== run.current) return;
      const [kind, id] = a.key.split(":");
      const res = await fetch("/api/lokasi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id, ...fix }), signal: AbortSignal.timeout(12_000) }).catch(() => null);
      const r = (await res?.json().catch(() => null)) as GeoResult | null;
      if (n !== run.current) return;
      if (r?.ok) return finish(true);
      setView({ state: r?.why ?? "error", r: r ?? undefined });
    } catch (why) {
      if (n === run.current) setView({ state: why === "denied" || why === "unsupported" ? why : "timeout" });
    }
  }, [finish]);

  useEffect(() => {
    const onAsk = (e: Event) => {
      ask.current?.resolve(false);
      ask.current = (e as CustomEvent<GeoAsk>).detail;
      void check();
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      const key = form.dataset.geo;
      if (!key || geoKnown(key) === false || (passed.get(form) ?? 0) > Date.now()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const btn = e.submitter as HTMLButtonElement | null;
      if (form.dataset.geoBusy) return;
      form.dataset.geoBusy = "1";
      const i = key.indexOf(":");
      void (async () => {
        const ok = !(await geoNeeded(key)) || (await passGeo(key.slice(0, i) as GeoKind, key.slice(i + 1)));
        delete form.dataset.geoBusy;
        if (!ok || !form.isConnected) return;
        passed.set(form, Date.now() + 60_000);
        if (btn && btn.form === form) form.requestSubmit(btn);
        else form.requestSubmit();
      })();
    };
    window.addEventListener(GEO_EVT, onAsk);
    window.addEventListener("submit", onSubmit as EventListener, true);
    return () => {
      window.removeEventListener(GEO_EVT, onAsk);
      window.removeEventListener("submit", onSubmit as EventListener, true);
    };
  }, [check]);

  if (!view) return null;
  const { state, r } = view;
  const title = { check: "Mengecek lokasi…", denied: "Izin lokasi belum dinyalakan", timeout: "Lokasi belum terbaca", unsupported: "Perangkat ini tidak bisa membaca lokasi", far: "Anda belum di lokasi kerja", weak: "Sinyal lokasi masih lemah", error: "Lokasi belum bisa dicek" }[state];
  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={() => finish(false)} role="presentation">
      <BackLayer onBack={() => finish(false)} />
      <div role="alertdialog" aria-modal="true" aria-labelledby="lokasi-judul" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold-soft text-brand">{state === "check" ? <Loader2 className="h-5 w-5 animate-spin" /> : <MapPin className="h-5 w-5" />}</span>
          <div className="min-w-0 text-sm text-muted" aria-live="polite">
            <p id="lokasi-judul" className="text-base font-bold text-heading">{title}</p>
            {state === "check" && <p className="mt-1">Mulai kerja di sini perlu berada di lokasi kerja. Lokasi hanya dibaca sekarang, tidak diikuti sepanjang hari.</p>}
            {state === "far" && <p className="mt-1">Jarak Anda ke <b className="text-heading">{r?.place}</b> sekitar <b className="text-heading">{meters(r?.dist ?? 0)}</b>. Mulai kerja bisa dalam jarak {meters(r?.radius ?? 0)}.</p>}
            {state === "weak" && <p className="mt-1">HP baru bisa menebak posisi dengan selisih {meters(r?.acc ?? 0)}. Nyalakan GPS dan Wi-Fi, mendekat ke jendela atau pintu, lalu coba lagi. Di laptop lokasinya sering meleset, jadi pakai HP.</p>}
            {state === "timeout" && <p className="mt-1">Nyalakan Lokasi (GPS) di HP, mendekat ke jendela atau pintu, lalu coba lagi.</p>}
            {state === "unsupported" && <p className="mt-1">Buka EClub dari HP dengan Chrome atau Safari.</p>}
            {state === "error" && <p className="mt-1">{r?.error ?? "Koneksi sedang lambat. Coba lagi sebentar."}</p>}
            {state === "denied" && (
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li><b className="text-heading">Android:</b> Pengaturan › Aplikasi › EClub atau Chrome › Izin › Lokasi › Izinkan.</li>
                <li><b className="text-heading">iPhone:</b> Pengaturan › Privasi & Keamanan › Layanan Lokasi › Safari atau EClub › Saat Digunakan.</li>
              </ul>
            )}
            {(state === "far" || state === "weak" || state === "timeout") && <p className="mt-2 text-xs">Sudah di tempat tapi tetap tidak bisa? Minta pemilik memasukkan Anda ke daftar boleh mulai dari mana saja.</p>}
          </div>
        </div>
        <div className={`mt-5 grid gap-2 ${state === "check" || state === "unsupported" ? "" : "grid-cols-2"}`}>
          <button type="button" data-no-busy onClick={() => finish(false)} className="btn-ghost w-full">{state === "check" ? "Batal" : "Tutup"}</button>
          {state !== "check" && state !== "unsupported" && <button type="button" data-no-busy onClick={() => void check()} className="btn-primary w-full">Coba lagi</button>}
        </div>
      </div>
    </div>
  );
}
