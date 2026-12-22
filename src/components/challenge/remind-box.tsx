"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Bell, Loader2, MapPin, Plus, X } from "lucide-react";
import { savePlace, saveRemind } from "@/app/actions/challenge";
import { toast } from "@/components/toast";
import { BEFORE, REMIND_MAX, REMIND_MIN, defaultTime, isPrayer, isTime, type ChallengeKind, type Remind, type Slot } from "@/lib/challenge";
import { todayJakarta } from "@/lib/format";
import { clock, prayerTimes, zoneName, type Place, type PrayerKey } from "@/lib/prayer";
import { PROVINCES, REGENCIES } from "@/lib/regions";

export type RemindInfo = { place: Place | null; ready: boolean; push: boolean; /** Jam pengingat per tantangan menurut paket. */ max: number };
type Of = { tpl: string | null; kind: ChallengeKind; at_hour: number | null; slots: Slot[] };

const LOST = { ok: false, error: "Koneksi terputus. Coba lagi." };

/** Pengingat satu tantangan: nyala/mati, jamnya, dan lokasi waktu sholat. Dipakai di formulir baru & halaman tantangan. */
export function RemindFields({ c, value, onChange, info, slots }: { c: Of; value: Remind; onChange: (r: Remind) => void; info: RemindInfo; slots?: { t: string; h: number }[] }) {
  const prayer = isPrayer(c);
  const times = value.times?.length ? value.times : [defaultTime(c)];
  const own = slots ?? c.slots;
  const setTimes = (l: string[]) => onChange({ ...value, times: l });
  return (
    <div>
      <button type="button" data-no-busy role="switch" aria-checked={!!value.on} onClick={() => onChange({ ...value, on: !value.on })} className="flex w-full items-center gap-3 text-left">
        <Bell className={`h-5 w-5 shrink-0 ${value.on ? "text-brand" : "text-muted"}`} />
        <span className="min-w-0 flex-1">
          <b className="block text-heading">{prayer ? "Ingatkan setiap waktu sholat" : "Ingatkan aku"}</b>
          <span className="text-xs text-muted">Notifikasi di HP. Diam sendiri kalau sudah diisi.</span>
        </span>
        <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${value.on ? "bg-brand" : "bg-line"}`}>
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${value.on ? "left-6" : "left-1"}`} />
        </span>
      </button>

      {value.on && (
        <div className="mt-4 space-y-4 border-t border-line pt-4">
          {prayer ? (
            <>
              <PrayerPlace place={info.place} />
              <div>
                <span className="label">Kapan diingatkan?</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {BEFORE.map((b) => {
                    const lock = b > 0 && info.max < 2;
                    const on = (Number(value.before) || 0) === b;
                    return lock ? (
                      <Link key={b} href="/fitur-plus" className="rounded-xl bg-paper px-1 py-2.5 text-center text-xs font-semibold text-muted ring-1 ring-line">
                        🔒 {b} mnt
                      </Link>
                    ) : (
                      <button key={b} type="button" data-no-busy aria-pressed={on} onClick={() => onChange({ ...value, before: b })} className={`rounded-xl px-1 py-2.5 text-center text-xs font-bold ${on ? "bg-brand text-white" : "bg-paper text-heading ring-1 ring-line"}`}>
                        {b ? `${b} mnt` : "Tepat"}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-muted">{info.max < 2 ? "Tepat saat masuk waktu. Di Plus bisa diingatkan 5 sampai 15 menit sebelumnya, supaya sempat ke masjid." : "Pilih lebih awal kalau perlu waktu berjalan ke masjid."}</p>
              </div>
            </>
          ) : c.kind === "slots" ? (
            <p className="text-sm text-heading">
              {own.filter((s) => s.t.trim() && s.h >= 3 && s.h <= 22).map((s) => `${s.t} ${clock(s.h * 60)}`).join(" · ") || "Pilih waktu antara jam 03.00 dan 22.00."}
            </p>
          ) : (
            <div>
              <span className="label">Jam berapa?</span>
              <div className="flex flex-wrap items-center gap-2">
                {times.map((t, i) => (
                  <span key={i} className="flex items-center gap-1">
                    <input type="time" min={REMIND_MIN} max={REMIND_MAX} value={t} onChange={(e) => setTimes(times.map((x, n) => (n === i ? e.target.value : x)))} aria-label={`Jam pengingat ${i + 1}`} className="input w-40 text-lg font-bold" />
                    {times.length > 1 && (
                      <button type="button" data-no-busy aria-label="Hapus jam ini" onClick={() => setTimes(times.filter((_, n) => n !== i))} className="grid h-9 w-9 place-items-center text-muted">
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </span>
                ))}
                {times.length < info.max && (
                  <button type="button" data-no-busy onClick={() => setTimes([...times, ["12:00", "18:30", "20:30", "08:00"].find((x) => !times.includes(x))!])} className="flex items-center gap-1 text-sm font-semibold text-brand">
                    <Plus className="h-4 w-4" /> Tambah jam
                  </button>
                )}
              </div>
              {times.some((t) => !isTime(t)) && <p className="mt-1.5 text-xs font-semibold text-danger">Pilih jam antara 03.00 dan 22.30.</p>}
              {info.max < 2 && (
                <p className="mt-1.5 text-xs text-muted">
                  Gratis 1 jam pengingat per tantangan.{" "}
                  <Link href="/fitur-plus" className="font-semibold text-brand">
                    Plus sampai 3 jam ›
                  </Link>
                </p>
              )}
            </div>
          )}
          {!info.push && (
            <Link href="/aktifkan-notifikasi?next=/tantangan" className="block rounded-2xl border border-gold/50 bg-gold-soft/50 px-4 py-3 text-sm font-semibold text-heading">
              🔔 Notifikasi HP belum menyala. Nyalakan dulu ›
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** Lima waktu sholat hari ini + ganti lokasi (HP atau pilih kota). */
export function PrayerPlace({ place }: { place: Place | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState(false);
  const [prov, setProv] = useState("");
  const [err, setErr] = useState("");
  const [seek, setSeek] = useState(false);
  // Zona waktu HP dibaca setelah halaman hidup.
  const [moved, setMoved] = useState(false);
  useEffect(() => setMoved(!!place && -new Date().getTimezoneOffset() !== place.tz), [place]);
  const t = place ? prayerTimes(todayJakarta(), place) : null;
  const open = edit || !place;

  const save = (i: Parameters<typeof savePlace>[0]) =>
    start(async () => {
      const r = await savePlace(i).catch(() => LOST);
      setSeek(false);
      if (!r.ok) return setErr(r.error ?? "Belum tersimpan. Coba lagi.");
      setErr("");
      setEdit(false);
      toast("Lokasi disimpan. Jam sholat sudah disesuaikan.");
      router.refresh();
    });
  const gps = () => {
    setErr("");
    if (!navigator.geolocation) return setErr("HP atau browser ini tidak bisa membaca lokasi. Pilih kota saja, ya.");
    setSeek(true);
    navigator.geolocation.getCurrentPosition(
      (p) => save({ lat: Math.round(p.coords.latitude * 100) / 100, lng: Math.round(p.coords.longitude * 100) / 100, tz: -new Date().getTimezoneOffset() }),
      (e) => {
        setSeek(false);
        setErr(e.code === 1 ? "Izin lokasi belum diberikan. Tidak apa-apa, pilih kota di bawah saja." : "Lokasi belum terbaca. Coba lagi, atau pilih kota di bawah.");
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600_000 },
    );
  };

  return (
    <div>
      {place && (
        <div className="flex items-start justify-between gap-2 text-sm">
          <span className="flex min-w-0 items-start gap-1.5 text-heading">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <b>{place.label}</b>
          </span>
          <button type="button" data-no-busy onClick={() => setEdit((v) => !v)} className="shrink-0 font-semibold text-brand">
            {edit ? "Tutup" : "Ganti"}
          </button>
        </div>
      )}
      {t && place && (
        <div className="mt-2 grid grid-cols-5 gap-1 text-center">
          {(Object.keys(t) as PrayerKey[]).map((k) => (
            <span key={k} className="rounded-xl bg-paper px-0.5 py-2">
              <span className="block text-[11px] text-muted capitalize">{k}</span>
              <b className="text-sm text-heading">{clock(t[k])}</b>
            </span>
          ))}
        </div>
      )}
      {place && (
        <p className="mt-1.5 text-xs text-muted">
          Hari ini, {zoneName(place.tz)}. Dihitung dengan kriteria Kemenag, bisa berbeda 1 sampai 2 menit dari masjid di dekatmu.
        </p>
      )}
      {moved && !edit && <p className="mt-1.5 text-xs font-semibold text-brand">Jam HP-mu berbeda dari lokasi ini. Sedang bepergian? Tekan Ganti.</p>}
      {open && (
        <div className="mt-3 space-y-2 rounded-2xl bg-paper p-3">
          <button type="button" data-no-busy onClick={gps} disabled={pending || seek} className="btn-primary w-full">
            {pending || seek ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />} Pakai lokasi HP
          </button>
          <p className="text-center text-xs text-muted">atau pilih kota</p>
          <div className="grid grid-cols-2 gap-2">
            <select value={prov} onChange={(e) => setProv(e.target.value)} aria-label="Provinsi" className="input min-w-0">
              <option value="">Provinsi</option>
              {PROVINCES.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
            <select value="" disabled={!prov || pending} onChange={(e) => e.target.value && save({ regency: e.target.value })} aria-label="Kota atau kabupaten" className="input min-w-0 disabled:opacity-50">
              <option value="">Kota / kabupaten</option>
              {REGENCIES.filter((r) => r[1] === prov).map(([k, , n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          {err && <p className="text-xs font-semibold text-danger">{err}</p>}
          <p className="text-xs text-muted">
            Lokasi hanya dipakai untuk menghitung jam sholat dan tidak terlihat anggota lain. Titik kota:{" "}
            <a href="https://www.geonames.org" target="_blank" rel="noopener noreferrer" className="underline">
              GeoNames
            </a>
            .
          </p>
        </div>
      )}
    </div>
  );
}

/** Kartu pengingat di halaman satu tantangan: perubahan langsung tersimpan. */
export function RemindCard({ id, c, remind, info }: { id: string; c: Of; remind: Remind; info: RemindInfo }) {
  const [v, setV] = useState<Remind>(remind);
  const [saved, setSaved] = useState<Remind>(remind);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const save = (next: Remind, word: string) =>
    start(async () => {
      const r = await saveRemind(id, next).catch(() => LOST);
      if (!r.ok) {
        setV(saved);
        return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
      }
      setSaved(next);
      toast(word);
    });
  const times = v.times ?? [];
  return (
    <section id="pengingat" className="card p-5">
      <RemindFields
        c={c}
        value={v}
        info={info}
        onChange={(n) => {
          setV(n);
          // Nyala/mati dan pilihan menit langsung tersimpan. Jam disimpan dengan tombol, karena masih diketik.
          if (n.on !== v.on) save(n, n.on ? "Pengingat dinyalakan 🔔" : "Pengingat dimatikan.");
          else if (n.before !== v.before) save(n, "Pengingat disimpan.");
        }}
      />
      {dirty && !pending && v.on && v.on === saved.on && (
        <button type="button" data-no-busy disabled={times.some((t) => !isTime(t))} onClick={() => save(v, "Jam pengingat disimpan.")} className="btn-primary mt-4 w-full disabled:opacity-50">
          Simpan jam
        </button>
      )}
    </section>
  );
}
