"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, LocateFixed, MapPin, Plus, X } from "lucide-react";
import { findPoint, saveGeoRule } from "@/app/actions/work-geo";
import { Info } from "@/components/info";
import { toast } from "@/components/toast";
import { readFix } from "@/lib/geo-client";
import { GEO_MAX, GEO_RADIUS, mapHref, meters, type GeoKind, type GeoPlace, type GeoRule } from "@/lib/work-geo";

/** Pemilik: nyalakan lokasi kerja, tentukan titik dan jaraknya. Dipakai di Pengaturan Aktivitas dan di Shift tim. */
export function GeoSettings({ kind, id, rule, known, people, paid, note }: { kind: GeoKind; id: string; rule: GeoRule; /** Titik yang sudah disimpan di Aktivitas / bisnis lain. */ known: GeoPlace[]; people: { id: string; name: string }[]; paid: boolean; /** Mengapa pengaturan ini tidak berlaku sekarang. */ note?: React.ReactNode }) {
  const [r, setR] = useState(rule);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [err, setErr] = useState("");
  const [where, setWhere] = useState<"" | "gps" | "link">("");
  const [busy, start] = useTransition();
  const radii = GEO_RADIUS.includes(r.radius) ? GEO_RADIUS : [...GEO_RADIUS, r.radius].sort((a, b) => a - b);
  const ready = r.places.length > 0 || !!link.trim();
  const changed = JSON.stringify(r) !== JSON.stringify(rule);
  const fresh = known.filter((k) => !r.places.some((p) => p.lat === k.lat && p.lng === k.lng));

  const save = (next: GeoRule) =>
    start(async () => {
      setErr("");
      const old = r;
      setR(next);
      const res = await saveGeoRule(kind, id, next);
      if (res.error) { setR({ ...old, active: rule.active }); return setErr(res.error); }
      toast(next.active ? "Wajib di lokasi sudah aktif ✓" : "Tersimpan. Wajib di lokasi tidak aktif.");
    });
  const add = (p: { lat: number; lng: number }, label?: string) => {
    setErr("");
    const next = { ...r, places: [...r.places, { name: (label || name).trim() || `Lokasi ${r.places.length + 1}`, lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) }] };
    setR(next);
    setName("");
    setLink("");
    return next;
  };
  const here = async () => {
    setErr("");
    setWhere("gps");
    try {
      const f = await readFix();
      if (f.acc > 100) setErr(`Lokasi baru terbaca dengan selisih ${meters(f.acc)}. Coba lagi dari HP di dekat jendela atau di luar ruangan, atau tempel link Google Maps.`);
      else add(f);
    } catch (why) {
      setErr(why === "denied" ? "Izin lokasi belum dinyalakan di HP ini. Nyalakan dulu, atau tempel link Google Maps." : "Lokasi belum terbaca. Nyalakan GPS lalu coba lagi, atau tempel link Google Maps.");
    }
    setWhere("");
  };
  const paste = async () => {
    setErr("");
    setWhere("link");
    const p = await findPoint(link).catch(() => null);
    setWhere("");
    if (p) return add(p, name.trim() || p.name);
    setErr("Titiknya belum terbaca dari link itu. Di Google Maps, tekan lama tempatnya sampai muncul pin merah, salin angkanya (contoh -7.8014, 110.3647), lalu tempel di sini.");
    return null;
  };
  /** Link yang sudah ditempel tetapi belum ditekan + ikut tersimpan. */
  const saveAll = async (on?: true) => {
    const next = link.trim() && r.places.length < GEO_MAX ? await paste() : r;
    if (next) save(on ? { ...next, active: true } : next);
  };

  return (
    <section className="card h-fit scroll-mt-24 p-5" id="lokasi-kerja">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-bold text-heading">📍 Lokasi kerja<Info title="Lokasi kerja">
          <p>Bila Wajib di lokasi aktif, tim hanya bisa mulai kerja saat berada di sekitar titik yang Anda tentukan. Lokasi dibaca satu kali saat menekan mulai, tidak diikuti sepanjang hari. Yang tersimpan hanya nama tempat dan jaraknya.</p>
          <p className="mt-2">Lokasi HP tidak selalu tepat. Di dalam gedung bisa meleset puluhan meter, dan orang yang berniat curang bisa memalsukan lokasi dengan aplikasi khusus. Anggap ini pengingat yang kuat, bukan bukti mutlak.</p>
        </Info></h2>
        {!paid && <Link href="/fitur-plus" className="shrink-0 text-sm font-semibold text-brand">🔒 Plus</Link>}
      </div>
      <p className="mt-1 text-sm text-muted">Opsional. Atur apakah tim harus berada di lokasi saat menekan {kind === "ws" ? "Mulai kerjakan" : "Mulai shift"}.</p>
      {paid && (
        <button type="button" role="switch" aria-checked={r.active} data-no-busy disabled={busy || !!where || !ready} onClick={() => (r.active ? save({ ...r, active: false }) : void saveAll(true))} className={`mt-3 flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${r.active ? "border-success bg-success/10" : "border-line bg-white"}`}>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-heading">Wajib di lokasi</b>
            <span className="text-muted">{r.active ? "Aktif. Tim hanya bisa mulai di dekat lokasi di bawah ini." : ready ? "Tidak aktif. Tim bisa mulai dari mana saja." : "Tidak aktif. Tambahkan lokasi di bawah dulu, baru bisa diaktifkan."}</span>
          </span>
          <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition ${r.active ? "bg-success" : "bg-line"}`}><span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${r.active ? "left-[22px]" : "left-0.5"}`} /></span>
        </button>
      )}
      {note && <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-muted">{note}</p>}
      {paid && (
        <div className="mt-4 space-y-4">
          {r.places.length > 0 && (
            <ul className="space-y-2">
              {r.places.map((p, i) => (
                <li key={`${p.lat},${p.lng},${i}`} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                  <MapPin className="h-4 w-4 shrink-0 text-brand" />
                  <b className="min-w-0 flex-1 truncate text-heading">{p.name}</b>
                  <a href={mapHref(p)} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs font-semibold text-brand">Lihat di peta</a>
                  <button type="button" data-no-busy aria-label={`Hapus ${p.name}`} disabled={busy} onClick={() => setR({ ...r, places: r.places.filter((_, n) => n !== i), active: r.active && r.places.length > 1 })} className="grid h-8 w-8 shrink-0 place-items-center text-muted"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
          {r.places.length < GEO_MAX && (
            <div className="space-y-2 rounded-2xl bg-paper p-3">
              <p className="text-sm font-semibold text-heading">{r.places.length ? "Tambah lokasi lain" : "Tambah lokasi"}</p>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="input text-sm" placeholder="Nama tempat, mis. Toko Malioboro" aria-label="Nama tempat" />
              <button type="button" data-no-busy disabled={!!where} onClick={() => void here()} className="btn-ghost w-full bg-white">{where === "gps" ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />} Saya sedang di sana, pakai posisi ini</button>
              <div className="flex gap-2">
                <input value={link} onChange={(e) => setLink(e.target.value)} className="input min-w-0 flex-1 text-sm" placeholder="Atau tempel link Google Maps" aria-label="Link Google Maps atau angka titik" />
                <button type="button" data-no-busy disabled={!link.trim() || !!where} onClick={() => void paste()} className="btn-ghost shrink-0 bg-white disabled:opacity-50" aria-label="Tambah dari link">{where === "link" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}</button>
              </div>
              {fresh.length > 0 && <div className="flex flex-wrap gap-2">{fresh.map((k) => <button key={`${k.lat},${k.lng}`} type="button" data-no-busy onClick={() => add(k, k.name)} className="max-w-full truncate rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-heading">+ {k.name}</button>)}</div>}
            </div>
          )}
          <label className="flex items-center justify-between gap-3 text-sm font-semibold text-heading">
            Jarak paling jauh
            <select value={r.radius} onChange={(e) => setR({ ...r, radius: Number(e.target.value) })} className="input h-11 w-auto text-sm">
              {radii.map((n) => <option key={n} value={n}>{meters(n)}{n === 100 ? " (disarankan)" : ""}</option>)}
            </select>
          </label>
          {people.length > 0 && (
            <details className="rounded-xl border border-line p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-heading">Boleh mulai dari mana saja{r.free_users.length ? ` (${r.free_users.length})` : ""}</summary>
              <p className="mt-2 text-xs text-muted">Untuk kurir, sales, yang bekerja dari rumah, atau HP yang lokasinya bermasalah.</p>
              <div className="mt-2 space-y-2">
                {people.map((p) => (
                  <label key={p.id} className="flex items-center gap-2.5">
                    <input type="checkbox" checked={r.free_users.includes(p.id)} onChange={(e) => setR({ ...r, free_users: e.target.checked ? [...r.free_users, p.id] : r.free_users.filter((x) => x !== p.id) })} className="h-4 w-4 accent-brand" />
                    {p.name}
                  </label>
                ))}
              </div>
            </details>
          )}
          {(changed || busy || link.trim()) && (
            <div className="flex flex-wrap gap-2">
              <button type="button" data-no-busy disabled={busy || !!where} onClick={() => void saveAll()} className="btn-primary flex-1">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Simpan</button>
              {!r.active && ready && <button type="button" data-no-busy disabled={busy || !!where} onClick={() => void saveAll(true)} className="btn-start flex-1">Simpan dan aktifkan</button>}
            </div>
          )}
        </div>
      )}
      {err && <p role="alert" className="mt-3 text-sm font-semibold text-danger">{err}</p>}
    </section>
  );
}
