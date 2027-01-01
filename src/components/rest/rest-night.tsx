"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { closeDay, reopenDay } from "@/app/actions/day-close";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { toast } from "@/components/toast";
import { FOODS, type AvatarConfig, type FoodKey } from "@/lib/avatar";
import { BackLayer } from "@/lib/back-layer";
import { halfDone, type FeedPlan, type FoodPlan } from "@/lib/feed-plan";
import { REST_EVENT, readWoke, writeWoke, type RestInfo, type RestRow } from "@/lib/rest";
import { Sleeper } from "./sleeper";

/** Berapa lagi supaya separuhnya selesai. */
const toHalf = (p: FoodPlan) => Math.max(1, Math.ceil(p.total / 2)) - p.done;
const STARS = [[8, 7], [22, 15], [37, 5], [55, 12], [71, 6], [86, 16], [94, 9], [14, 26], [80, 28]];

/**
 * Layar istirahat malam (Ridha, 1 Jan 2027): Taman menggelap, Teman Tumbuh tidur, lalu ucapan istirahat, kebiasaan pagi, dan agenda besok.
 * Satu pintu dengan "Tutup hari ini": masih ada yang belum selesai = ditanya dulu, tidak ada = langsung tidur.
 * Dibangunkan sebentar tidak membuka hari yang sudah ditutup. Membuka harinya lagi adalah pilihan terpisah.
 */
export function RestNight({ rest, a, first, plan, eaten, waiting, auto }: { rest: RestInfo; a: AvatarConfig; first: string; plan: FeedPlan; eaten: FoodKey[]; /** Makanan siap yang belum disuapkan. */ waiting: number; /** Hari sudah ditutup = Taman langsung gelap. */ auto: boolean }) {
  const path = usePathname();
  const asked = useSearchParams().get("istirahat") === "1";
  const [view, setView] = useState<"tanya" | "tidur" | "bangun" | null>(null);
  const [busy, start] = useTransition();
  const working = useRef(false);

  const sleep = useCallback(() => {
    writeWoke(null);
    setView("tidur");
  }, []);
  const close = useCallback(
    (ids: string[]) => {
      if (working.current) return;
      working.current = true;
      start(async () => {
        const r = await closeDay(ids).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof closeDay>>);
        working.current = false;
        if (!r.ok) {
          setView("tanya");
          return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
        }
        sleep();
        if (r.moved) toast(`${r.moved} tugas pindah ke besok.`);
        if (r.stuck) toast(`${r.stuck} tugas belum bisa dipindah. Buka tugasnya untuk mengatur jadwalnya.`, "error");
      });
    },
    [sleep],
  );
  const open = useCallback(() => {
    if (rest.closed || !rest.can) return sleep();
    const clear = FOODS.every((f) => plan[f.key].ready || eaten.includes(f.key)) && plan.rencana.items.every((i) => i.done);
    if (clear) close([]);
    else setView("tanya");
  }, [rest.closed, rest.can, plan, eaten, sleep, close]);

  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    const on = () => latest.current();
    window.addEventListener(REST_EVENT, on);
    return () => window.removeEventListener(REST_EVENT, on);
  }, []);
  // Datang dari "Sekarang ngapain?" atau Hari ini. Alamatnya dirapikan supaya memuat ulang halaman tidak membukanya lagi.
  useEffect(() => {
    if (!asked) return;
    window.history.replaceState(null, "", path);
    latest.current();
  }, [asked, path]);
  // Membuka Taman sesudah hari ditutup: masih gelap, kecuali tadi sudah dibangunkan.
  useEffect(() => {
    if (auto && rest.closed && !readWoke(rest.night)) setView((v) => v ?? "tidur");
    // Sekali saat Taman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const peek = () => {
    writeWoke({ night: rest.night, at: Date.now(), n: 0 });
    setView(null);
    toast(`${a.name} menemanimu sebentar. Jangan terlalu malam, ya 🌙`);
  };
  const reopen = () =>
    start(async () => {
      const r = await reopenDay().catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof reopenDay>>);
      if (!r.ok) return toast(r.error ?? "Belum terbuka. Coba lagi.", "error");
      writeWoke({ night: rest.night, at: Date.now(), n: 0 });
      setView(null);
      toast("Hari ini dibuka lagi. Nanti kami ingatkan untuk istirahat, ya.");
    });

  if (busy && !view) return <Dark label="Menuju istirahat"><div className="m-auto"><Sleeper a={a} /><p className="mt-5 text-center text-sm text-white/80">Meredupkan lampu...</p></div></Dark>;
  if (!view) return null;
  if (view === "tanya") return <Ask plan={plan} eaten={eaten} a={a} busy={busy} onClose={close} onCancel={() => setView(null)} />;
  if (view === "bangun")
    return (
      <Dark label="Bangunkan Teman Tumbuh">
        <BackLayer onBack={() => !busy && peek()} />
        <div className="reveal-in m-auto w-full max-w-sm text-center">
          <div className="flex justify-center"><TemanTumbuh a={a} mood="lesu" size={130} /></div>
          <h2 className="mt-4 text-xl font-extrabold">Tubuhmu juga perlu istirahat</h2>
          <p className="mt-2 text-sm leading-relaxed text-white/80">Semua yang belum selesai aman tersimpan. Besok kamu bisa mengerjakannya dengan tenaga yang lebih penuh.</p>
          <div className="mt-6 space-y-2.5">
            <button type="button" data-no-busy disabled={busy} onClick={sleep} className="min-h-12 w-full rounded-2xl bg-gold font-extrabold text-brand-deep disabled:opacity-60">Lanjut istirahat</button>
            <button type="button" data-no-busy disabled={busy} onClick={peek} className="min-h-12 w-full rounded-2xl bg-white/10 text-sm font-bold disabled:opacity-60">Buka EClub sebentar</button>
            {rest.closed && !rest.late && (
              <button type="button" data-no-busy disabled={busy} onClick={reopen} className="min-h-12 w-full rounded-2xl px-3 text-sm font-semibold text-white/80 disabled:opacity-60">
                {busy ? "Membuka..." : "Buka lagi hari ini"}
                <span className="block text-xs font-normal text-white/60">Tugas yang tadi dipindah kembali ke hari ini</span>
              </button>
            )}
          </div>
        </div>
      </Dark>
    );

  const soon = rest.late ? "nanti pagi" : "besok";
  return (
    <Dark label="Selamat istirahat" slow>
      <BackLayer onBack={() => setView("bangun")} />
      <div className="m-auto w-full max-w-sm py-2">
        <Sleeper a={a} />
        <h2 className="mt-5 text-center text-2xl font-extrabold">Selamat istirahat{first ? `, ${first}` : ""}</h2>
        <p className="mt-1.5 text-center text-sm leading-relaxed text-white/80">
          {rest.late ? "Sudah lewat tengah malam. " : "Terima kasih untuk hari ini. "}
          {rest.late ? "Nanti pagi kita lanjut lagi bersama." : "Besok kita lanjut lagi bersama."}
        </p>
        {rest.closer && <p className="mt-2 text-center text-sm font-semibold text-gold">{rest.closer} ✨</p>}
        <div className="mt-5 space-y-2.5">
          <List title={rest.late ? "🌤️ Kebiasaan pagi ini" : "🌤️ Kebiasaan besok pagi"} rows={rest.habits} max={4} empty="Belum ada kebiasaan. Bangun dengan tenang saja dulu." />
          <List title={rest.late ? "🗓️ Agenda hari ini" : "🗓️ Agenda besok"} rows={rest.agenda} max={5} empty={`Belum ada agenda ${soon}. Boleh dipikirkan ${soon}.`} />
        </div>
        {waiting > 0 && <p className="mt-3 text-center text-xs text-white/70">Makanan {a.name} yang sudah siap tetap menunggu. Bisa disuapkan {soon}.</p>}
        <button type="button" data-no-busy onClick={() => setView("bangun")} className="mt-5 min-h-12 w-full rounded-2xl bg-white/10 text-sm font-bold text-white/90 ring-1 ring-white/15">Bangunkan {a.name}</button>
      </div>
    </Dark>
  );
}

/** Taman di belakangnya tetap samar terlihat. */
function Dark({ children, label, slow = false }: { children: React.ReactNode; label: string; slow?: boolean }) {
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = was;
    };
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label={label} data-popup className={`${slow ? "rest-in" : "reveal-in"} fixed inset-0 z-[66] overflow-y-auto bg-[#14070a]/88 text-white backdrop-blur-[2px]`}>
      <div aria-hidden className="pointer-events-none fixed inset-0">
        {STARS.map(([x, y], i) => (
          <span key={x} className="av-twinkle absolute h-1 w-1 rounded-full bg-gold" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.35}s` }} />
        ))}
      </div>
      <div className="relative flex min-h-full px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
    </div>
  );
}

function List({ title, rows, max, empty }: { title: string; rows: RestRow[]; max: number; empty: string }) {
  return (
    <section className="rounded-2xl bg-white/10 px-4 py-3">
      <h3 className="text-sm font-bold text-gold">{title}</h3>
      {rows.length ? (
        <ul className="mt-1.5 space-y-1.5 text-sm">
          {rows.slice(0, max).map((r) => (
            <li key={r.id} className="break-words">
              {r.title}
              {(r.time || r.note) && <span className="block text-xs text-white/65">{[r.time, r.note].filter(Boolean).join(" · ")}</span>}
            </li>
          ))}
          {rows.length > max && <li className="text-xs text-white/65">dan {rows.length - max} lainnya</li>}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-white/75">{empty}</p>
      )}
    </section>
  );
}

/** Masih ada yang belum selesai: dipilih dulu mau diapakan, baru tidur. */
function Ask({ plan, eaten, a, busy, onClose, onCancel }: { plan: FeedPlan; eaten: FoodKey[]; a: AvatarConfig; busy: boolean; onClose: (ids: string[]) => void; onCancel: () => void }) {
  // Yang tidak ikut dipindah. Bawaannya semua ikut.
  const [stay, setStay] = useState<string[]>([]);
  const move = plan.rencana.items.filter((i) => !i.done && i.move);
  const fixed = plan.rencana.items.filter((i) => !i.done && !i.move);
  const passed = plan.kebiasaan.items.filter((i) => !i.done);
  return (
    <Dark label="Tutup hari ini">
      <BackLayer onBack={() => !busy && onCancel()} />
      <div className="m-auto w-full max-w-sm">
        <div className="flex justify-center"><TemanTumbuh a={a} mood="lesu" size={104} /></div>
        <h2 className="mt-3 text-center text-xl font-extrabold">Tutup hari ini, lalu istirahat?</h2>
        <p className="mt-1 text-center text-sm text-white/80">{move.length ? "Yang belum sempat boleh menunggu besok." : "Yang belum sempat tidak apa-apa. Besok mulai lagi."}</p>
        <div className="mt-4 rounded-2xl bg-white p-4 text-ink">
          {move.length > 0 && (
            <fieldset>
              <legend className="text-sm font-bold text-heading">Pindahkan ke besok</legend>
              <div className="max-h-56 overflow-y-auto">
                {move.map((i) => (
                  <label key={i.id} className="flex min-h-11 items-center gap-2.5 py-1 text-sm">
                    <input type="checkbox" disabled={busy} className="h-5 w-5 shrink-0 accent-brand" checked={!stay.includes(i.id)} onChange={(e) => setStay((s) => (e.target.checked ? s.filter((x) => x !== i.id) : [...s, i.id]))} />
                    <span className="min-w-0 flex-1 break-words">
                      {i.title}
                      {i.note && <span className="block text-xs text-muted">{i.note}</span>}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {fixed.length > 0 && <p className={`text-xs text-muted ${move.length ? "mt-2" : ""}`}>Tetap mengikuti jadwalnya sendiri: {fixed.map((i) => i.title).join(", ")}.</p>}
          {passed.length > 0 && <p className={`text-xs text-muted ${move.length || fixed.length ? "mt-2" : ""}`}>Kebiasaan yang lewat hari ini: {passed.map((i) => i.title).join(", ")}. Besok mulai lagi.</p>}
          <details className={move.length || fixed.length || passed.length ? "mt-3 border-t border-line pt-2" : ""}>
            <summary className="flex min-h-10 cursor-pointer items-center text-xs font-semibold text-brand">Makanan {a.name} malam ini</summary>
            <p className="text-xs text-muted">Yang separuhnya sudah selesai tetap jadi makanan.</p>
            <ul className="mt-1 divide-y divide-line text-sm">
              {FOODS.map((f) => {
                const p = plan[f.key];
                const ate = eaten.includes(f.key);
                const ok = p.reported && halfDone(p);
                return (
                  <li key={f.key} className="flex items-center gap-2 py-2">
                    <span aria-hidden>{f.emoji}</span>
                    <span className="min-w-0 flex-1 font-semibold">
                      {f.label} {p.total > 0 && <span className="font-normal text-muted">{p.done}/{p.total}</span>}
                    </span>
                    <span className={`text-right text-xs font-semibold ${ate || ok ? "text-success" : "text-muted"}`}>{ate ? "Sudah disuapkan" : ok ? "Bisa disuapkan" : p.total > 1 && toHalf(p) > 0 ? `Lewat, kurang ${toHalf(p)} lagi` : "Lewat"}</span>
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
        <button type="button" data-no-busy disabled={busy} onClick={() => onClose(move.filter((i) => !stay.includes(i.id)).map((i) => i.id))} className="mt-4 min-h-12 w-full rounded-2xl bg-gold font-extrabold text-brand-deep disabled:opacity-60">
          {busy ? "Meredupkan lampu..." : "Tutup hari dan istirahat"}
        </button>
        <button type="button" data-no-busy disabled={busy} onClick={onCancel} className="mt-1.5 min-h-12 w-full text-sm font-semibold text-white/80 disabled:opacity-60">Nanti dulu, masih mau mengerjakan</button>
        <p className="text-center text-[11px] text-white/60">Bisa dibuka lagi sebelum jam 24.00 WIB.</p>
      </div>
    </Dark>
  );
}
