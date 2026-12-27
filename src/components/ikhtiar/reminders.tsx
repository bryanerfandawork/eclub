"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Bell, Lock, Plus, Trash2, X } from "lucide-react";
import { deleteIkhtiarReminder, saveIkhtiarReminder, savePrayOn } from "@/app/actions/ikhtiar";
import { PrayerPlace } from "@/components/challenge/remind-box";
import { askConfirm } from "@/components/confirm";
import { NotifSwitches } from "@/components/notif-switches";
import { toast } from "@/components/toast";
import type { NotifKind } from "@/lib/notif-kinds";
import { WORDS, chainsOf, inFaith, readingsOf, setTitle, titleOf, type Faith } from "@/lib/ikhtiar";
import { deedOf, deedsOf } from "@/lib/deeds";
import { clock, nextPrayer } from "@/lib/prayer";
import { PhoneCheck } from "./phone-check";
import type { IkhtiarLimits, IkhtiarState } from "@/lib/ikhtiar-server";

/** Saran jam: dari amalannya, atau pagi. */
const jamOf = (key: string | null) => (key?.startsWith("a:") && deedOf(key)?.jam) || "05:30";
const LOST = { ok: false, error: "Koneksi terputus. Coba lagi." };

function Switch({ on, disabled, onClick, label }: { on: boolean; disabled?: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" data-no-busy role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onClick} className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60 ${on ? "bg-brand" : "bg-line"}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

/** Pengingat waktu sholat (semua paket) + pengingat doa, dzikir, afirmasi pada jam pilihan sendiri. */
export function Reminders({ st, limits, faith, pick, publicKey, quran, off }: { /** Jenis yang dimatikan member (SQL 150). */ off: NotifKind[]; /** Al-Qur'an tampil. */ quran: boolean; publicKey: string | null; st: IkhtiarState; limits: IkhtiarLimits; faith: Faith; pick: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [pray, setPray] = useState(st.prayOn);
  // Pengingat dari agama lain disimpan, tapi tidak ditampilkan dan tidak dikirim.
  const list = st.reminders.filter((r) => (r.set_key !== "quran" || quran) && inFaith(faith, r.set_key) && setTitle(r.set_key, st.own));
  // Jam HP dibaca setelah halaman hidup, supaya tampilan server dan HP sama.
  const [next, setNext] = useState<{ k: string; at: number } | null>(null);
  useEffect(() => setNext(nextPrayer(st.place)), [st.place]);
  const had = pick ? list.find((r) => r.set_key === pick) : undefined;
  const [key, setKey] = useState<string | null>(pick);
  const [times, setTimes] = useState<string[]>(had?.times ?? [jamOf(pick)]);
  const active = list.filter((r) => r.enabled).length;
  const isNew = !list.some((r) => r.set_key === key);
  const full = limits.remind !== null && active >= limits.remind;

  const run = (f: () => Promise<{ ok: boolean; error?: string }>, word: string, after?: () => void) =>
    start(async () => {
      const r = await f().catch(() => LOST);
      if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      after?.();
      toast(word);
      router.refresh();
    });

  return (
    <div className="space-y-5">
      {!st.push && faith !== "islam" && (
        <Link href="/aktifkan-notifikasi?next=/amalan?tab=pengingat" className="block rounded-2xl border border-gold/50 bg-gold-soft/50 px-4 py-3 text-sm font-semibold text-heading">
          🔔 Notifikasi HP belum menyala. Nyalakan dulu supaya pengingat bisa masuk ›
        </Link>
      )}

      {faith === "islam" && (
        <section className="card p-5">
          <div className="flex items-center gap-3">
            <Bell className={`h-5 w-5 shrink-0 ${pray ? "text-brand" : "text-muted"}`} />
            <div className="min-w-0 flex-1">
              <b className="block text-heading">Ingatkan setiap waktu sholat</b>
              <span className="text-xs text-muted">5 kali sehari sesuai lokasimu. Tekan notifikasinya, dzikir sesudah sholat langsung terbuka.</span>
            </div>
            <Switch
              on={pray}
              disabled={pending}
              label="Ingatkan setiap waktu sholat"
              onClick={() => {
                const to = !pray;
                setPray(to);
                start(async () => {
                  const r = await savePrayOn(to).catch(() => LOST);
                  if (!r.ok) {
                    setPray(!to);
                    return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
                  }
                  toast(to ? "Pengingat sholat dinyalakan 🔔" : "Pengingat sholat dimatikan.");
                  router.refresh();
                });
              }}
            />
          </div>
          {pray && next && (
            <p className="mt-3 rounded-2xl bg-brand/5 px-4 py-2.5 text-sm font-semibold text-brand">
              Berikutnya: {next.k[0].toUpperCase() + next.k.slice(1)}, {clock(next.at)}
            </p>
          )}
          {pray && <PhoneCheck publicKey={publicKey} />}
          {pray && (
            <div className="mt-4 border-t border-line pt-4">
              <PrayerPlace place={st.place} />
              {!st.place && <p className="mt-2 text-xs font-semibold text-brand">Pilih lokasi dulu supaya jam sholatnya tepat.</p>}
            </div>
          )}
        </section>
      )}

      <section className="card p-5">
        <h2 className="font-bold text-heading">{WORDS[faith].remind}</h2>
        <p className="mt-0.5 text-sm text-muted">Pilih bacaan atau amalannya, lalu jamnya. Diam sendiri kalau hari itu sudah selesai.</p>
        <ul className="mt-3 divide-y divide-line">
          {list.map((r) => (
            <li key={r.id} className="flex items-center gap-2 py-3">
              <button type="button" data-no-busy onClick={() => { setKey(r.set_key); setTimes(r.times); }} className="min-w-0 flex-1 text-left">
                <b className="line-clamp-1 text-sm text-heading">{setTitle(r.set_key, st.own) ?? r.title}</b>
                <span className="text-xs text-muted">{r.times.map((t) => t.replace(":", ".")).join(" · ")}. Tekan untuk mengubah.</span>
              </button>
              <button
                type="button"
                data-no-busy
                aria-label={`Hapus pengingat ${r.title}`}
                onClick={async () => (await askConfirm(`Yakin hapus pengingat "${r.title}"?`)) && run(() => deleteIkhtiarReminder(r.id), "Pengingat dihapus.", () => key === r.set_key && setKey(null))}
                className="grid h-10 w-10 place-items-center text-muted"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <Switch on={r.enabled} disabled={pending} label={`Pengingat ${r.title}`} onClick={() => run(() => saveIkhtiarReminder({ set_key: r.set_key, times: r.times, enabled: !r.enabled }), r.enabled ? "Pengingat dimatikan." : "Pengingat dinyalakan 🔔")} />
            </li>
          ))}
        </ul>

        {key && !(isNew && full) ? (
          <div className="mt-3 space-y-3 rounded-2xl bg-paper p-4">
            <label className="block">
              <span className="label">Bacaan atau amalan</span>
              <select className="input" value={key} onChange={(e) => { setKey(e.target.value); if (e.target.value.startsWith("a:") && isNew) setTimes([jamOf(e.target.value)]); }}>
                {quran && <option value="quran">Baca Al-Qur&apos;an</option>}
                <option value="afirmasi">Afirmasi</option>
                <optgroup label="Amalan">
                  {deedsOf(faith).filter((d) => d.key !== "sholat5" && d.key !== "tilawah").map((d) => <option key={d.key} value={`a:${d.key}`}>{d.name}</option>)}
                </optgroup>
                <optgroup label="Rangkaian">
                  {chainsOf(faith).filter((c) => !c.sholat).map((c) => <option key={c.key} value={`c:${c.key}`}>{c.title}</option>)}
                </optgroup>
                {st.own.length > 0 && (
                  <optgroup label="Bacaanku sendiri">
                    {st.own.map((i) => <option key={i.id} value={`i:${i.id}`}>{i.title}</option>)}
                  </optgroup>
                )}
                <optgroup label="Semua bacaan">
                  {readingsOf(faith).map((r) => <option key={r.key} value={`r:${r.key}`}>{titleOf(r).slice(0, 60)}</option>)}
                </optgroup>
              </select>
            </label>
            {deedOf(key)?.puasa && <p className="text-xs text-muted">Hanya berbunyi di hari puasanya. Kalau jamnya sore atau malam, yang diingatkan puasa keesokan harinya.</p>}
            <div>
              <span className="label">Jam berapa?</span>
              <div className="flex flex-wrap items-center gap-2">
                {times.map((t, i) => (
                  <span key={i} className="flex items-center gap-1">
                    <input type="time" value={t} aria-label={`Jam pengingat ${i + 1}`} onChange={(e) => setTimes(times.map((x, n) => (n === i ? e.target.value : x)))} className="input !w-36 text-lg font-bold" />
                    {times.length > 1 && (
                      <button type="button" data-no-busy aria-label="Hapus jam ini" onClick={() => setTimes(times.filter((_, n) => n !== i))} className="grid h-9 w-9 place-items-center text-muted">
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </span>
                ))}
                {times.length < limits.times && (
                  <button type="button" data-no-busy onClick={() => setTimes([...times, ["17:00", "20:30", "12:30"].find((x) => !times.includes(x))!])} className="flex items-center gap-1 text-sm font-semibold text-brand">
                    <Plus className="h-4 w-4" /> Tambah jam
                  </button>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" data-no-busy disabled={pending || times.some((t) => !t)} onClick={() => run(() => saveIkhtiarReminder({ set_key: key, times, enabled: true }), "Pengingat disimpan 🔔", () => setKey(null))} className="btn-primary flex-1 disabled:opacity-50">
                Simpan pengingat
              </button>
              <button type="button" data-no-busy onClick={() => setKey(null)} className="btn-ghost">
                Batal
              </button>
            </div>
          </div>
        ) : full ? (
          <Link href="/fitur-plus" className="mt-2 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-gold/50">
            <Lock className="h-4 w-4 text-gold" /> <span className="flex-1">Paketmu memuat {limits.remind} pengingat bacaan.</span> <b className="text-brand">Plus: tanpa batas</b>
          </Link>
        ) : (
          <button type="button" data-no-busy onClick={() => { setKey(faith === "islam" ? "c:dzikir_pagi" : `c:${chainsOf(faith)[0].key}`); setTimes(["05:30"]); }} className="btn-ghost mt-2 w-full">
            <Plus className="h-4 w-4" /> Tambah pengingat
          </button>
        )}
      </section>

      <section className="card px-5 pt-5 pb-2">
        <h2 className="font-bold text-heading">Lainnya</h2>
        <NotifSwitches kinds={["ikhtiar_sapa", "ikhtiar_lanjut"]} off={off} />
      </section>
      <Link href="/profile/notifikasi" className="block text-center text-sm font-semibold text-brand">
        Atur semua notifikasi EClub ›
      </Link>
    </div>
  );
}
