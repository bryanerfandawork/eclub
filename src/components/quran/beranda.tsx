"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Bell, Bookmark, BookOpen, Check, ChevronRight, GraduationCap, Hand, Lock, Star } from "lucide-react";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { hariSingkat, todayJakarta } from "@/lib/format";
import { PAGES, SURAT, juzOf, namaAyat, pageOf, pagesOn, resumeAt, started, targetOf, url, type Log, type QData, type QLimits } from "@/lib/quran";
import { Lembar } from "./lembar";
import { Pilih, type Tab } from "./pilih";
import { LembarTajwid } from "./tajwid";
import { useQuran } from "./store";

const TARGET = [1, 2, 4, 5, 10, 20];
const RENCANA = [
  { d: 30, t: "1 bulan" },
  { d: 60, t: "2 bulan" },
  { d: 90, t: "3 bulan" },
  { d: 180, t: "6 bulan" },
  { d: 365, t: "1 tahun" },
];
const tgl = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const hari = (d: string, today: string) => (d === today ? "Hari ini" : d === todayJakarta(-1) ? "Kemarin" : new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" }));
const lama = (l: Log) => {
  const m = Math.round((Date.parse(l.end) - Date.parse(l.start)) / 60_000);
  return m < 1 ? "kurang dari 1 menit" : m < 60 ? `${m} menit` : `${Math.floor(m / 60)} jam ${m % 60 ? `${m % 60} menit` : ""}`.trim();
};

// Halaman baca MENGGANTIKAN halaman ini di riwayat browser (replace), dan kembalinya menggantikan lagi ke sini.
// Jadi tombol kembali HP dari sini tetap ke Taman, tanpa halaman dobel.
/** Bagian Al-Qur'an di Ikhtiar Langit: lanjut baca, pilih bacaan, target, khatam, simpanan, dan riwayat. */
export function QuranBeranda({ first, limits: lim, hidden, onRemind, reminded }: { first: QData | null; limits: QLimits; /** Disembunyikan dari anggota, hanya admin yang melihat. */ hidden: boolean; onRemind: () => void; reminded: boolean }) {
  const router = useRouter();
  const { data, status, limits, change } = useQuran({ first, limits: lim });
  const [pilih, setPilih] = useState<Tab | null>(null);
  const tuju = useRef<string | null>(null);
  const [atur, setAtur] = useState<null | "target" | "jeda">(null);
  const [tajwid, setTajwid] = useState(false);
  /** Sedang memilih ulang ayat bacaan rutin, bukan membuka surat. */
  const [ubah, setUbah] = useState(false);
  const [semuaLain, setSemuaLain] = useState(false);
  const [semua, setSemua] = useState(false);
  const today = todayJakarta();
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => todayJakarta(i - 6)), []);
  if (!data) return <div className="h-64 animate-pulse rounded-3xl bg-white ring-1 ring-line" aria-label="Membuka catatan membaca" />;
  const mulai = started(data);
  const r = resumeAt(data);
  const n = pagesOn(data.logs, today);
  const target = targetOf(data, today);
  const jeda = !!data.paused && data.paused >= today;
  const set = (x: Partial<QData>) => change((d) => ({ ...d, ...x, prefsAt: new Date().toISOString() }));
  const logs = semua ? data.logs : data.logs.slice(0, 4);
  const now = { s: r.s, a: r.a, p: pageOf(r.s, r.a), j: juzOf(r.s, r.a) };

  return (
    <div className="space-y-4">
      {hidden && <p className="rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">Al-Qur&apos;an sedang disembunyikan. Hanya admin yang melihat bagian ini.</p>}
      {status === "local" && <p className="rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">Catatan membaca tersimpan di HP ini dulu. Tersambung ke akun setelah admin menjalankan SQL 145.</p>}

      <section className="rounded-3xl bg-brand p-5 text-white" aria-label="Lanjut baca">
        <p className="flex items-center gap-1.5 text-sm text-white/80">
          {mulai ? (
            <>
              <Bookmark className="h-4 w-4 fill-gold text-gold" /> Bacaan rutinmu sampai di
            </>
          ) : (
            "Mulai dari awal, pelan-pelan saja"
          )}
        </p>
        <h2 className="mt-1 text-2xl leading-tight font-bold">{namaAyat(r.s, r.a)}</h2>
        <p className="text-sm text-white/80">
          Juz {now.j} · Halaman {now.p}
        </p>
        <Link replace href="/quran" className="btn-gold mt-4 w-full !rounded-2xl !py-3.5 !text-base">
          <BookOpen className="h-5 w-5" /> {mulai ? "Lanjut bacaan rutin" : "Mulai baca"}
        </Link>
        <button
          type="button"
          data-no-busy
          onClick={() => {
            setUbah(true);
            setPilih("surat");
          }}
          className="mt-1 -mb-2 flex min-h-11 w-full items-center justify-center text-sm font-semibold text-white/90 underline underline-offset-4"
        >
          {mulai ? "Bukan di sini? Ubah ayatnya" : "Sudah sampai ayat lain? Pilih ayatnya"}
        </button>
      </section>

      <div className="grid grid-cols-3 gap-2">
        {(["surat", "juz", "halaman"] as const).map((t) => (
          <button key={t} type="button" data-no-busy onClick={() => setPilih(t)} className="min-h-14 rounded-2xl bg-white px-2 text-sm font-bold text-heading ring-1 ring-line">
            Pilih {t}
          </button>
        ))}
      </div>
      <p className="-mt-2 px-1 text-xs text-muted">Membuka surat lain tidak mengubah bacaan rutinmu.</p>

      {data.lain.length > 0 && (
        <section className="card p-4" aria-label="Bacaan lain">
          <b className="text-heading">Bacaan lain</b>
          <p className="text-xs text-muted">Surat yang kamu baca di luar bacaan rutin.</p>
          <ul className="mt-1 divide-y divide-line">
            {(semuaLain ? data.lain : data.lain.slice(0, 3)).map((x) => (
              <li key={x.k} className="flex items-center gap-2">
                <Link replace href={url(x)} className="min-w-0 flex-1 py-3">
                  <b className="block truncate text-sm text-heading">{SURAT[x.k - 1].n}</b>
                  <span className="block text-xs text-muted">Sampai {x.s === x.k ? `ayat ${x.a}` : namaAyat(x.s, x.a)}. Ketuk untuk lanjut.</span>
                </Link>
                {!(x.s === x.k && x.a === 1) && (
                  <Link replace href={url({ s: x.k, a: 1 })} className="flex min-h-11 shrink-0 items-center rounded-full bg-paper px-4 text-xs font-semibold text-heading ring-1 ring-line">
                    Dari awal
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {data.lain.length > 3 && (
            <button type="button" data-no-busy onClick={() => setSemuaLain(!semuaLain)} className="min-h-10 text-sm font-semibold text-brand">
              {semuaLain ? "Tampilkan sedikit" : `Lihat ${data.lain.length} surat`}
            </button>
          )}
        </section>
      )}
      <button type="button" data-no-busy onClick={() => setTajwid(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-line">
        <GraduationCap className="h-6 w-6 shrink-0 text-brand" />
        <span className="flex-1">
          <b className="block text-sm text-heading">Belajar cara membaca tajwid</b>
          <span className="block text-xs text-muted">9 hukum bacaan, langkah demi langkah, dengan suara qari</span>
        </span>
        <ChevronRight className="h-4 w-4 text-muted" />
      </button>
      {tajwid && <LembarTajwid onClose={() => setTajwid(false)} />}

      <section className="card p-4" aria-label="Target harian">
        <div className="flex items-center justify-between gap-3">
          <div>
            <b className="block text-heading">
              {n > target ? n : `${n} dari ${target}`} halaman hari ini
            </b>
            <span className="text-sm text-muted">{jeda ? `Sedang jeda sampai ${tgl(data.paused!)}.` : n >= target ? "Target tercapai. Semoga berkah 🤲" : "Satu halaman sekitar 3 menit."}</span>
          </div>
          <button type="button" data-no-busy onClick={() => setAtur("target")} className="btn-ghost shrink-0">
            Ubah
          </button>
        </div>
        <ol className="mt-4 grid grid-cols-7 gap-1 text-center">
          {week.map((d) => {
            const p = pagesOn(data.logs, d);
            const baca = p > 0 || data.logs.some((l) => l.day === d);
            return (
              <li key={d}>
                <span className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-bold ${baca ? "bg-success text-white" : d === today ? "bg-white text-muted ring-2 ring-gold" : "bg-paper text-muted"}`} aria-label={baca ? `${p} halaman` : "belum membaca"}>
                  {p || (baca ? <Check className="h-4 w-4" strokeWidth={3} /> : "")}
                </span>
                <span className="mt-1 block text-[11px] text-muted">{d === today ? "Ini" : hariSingkat(d)}</span>
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
          <button type="button" data-no-busy onClick={onRemind} className="flex min-h-10 items-center gap-1.5 rounded-full bg-paper px-3 text-xs font-semibold text-heading ring-1 ring-line">
            <Bell className="h-4 w-4 text-brand" /> {reminded ? "Atur pengingat" : "Ingatkan aku tiap hari"}
          </button>
          <button type="button" data-no-busy onClick={() => (jeda ? (set({ paused: null }), toast("Selamat datang lagi. Yuk lanjut baca 🌿")) : setAtur("jeda"))} className="flex min-h-10 items-center gap-1.5 rounded-full bg-paper px-3 text-xs font-semibold text-heading ring-1 ring-line">
            <Hand className="h-4 w-4 text-brand" /> {jeda ? "Lanjut membaca lagi" : "Sedang berhalangan? Jeda dulu"}
          </button>
        </div>
      </section>

      <section className="card p-4" aria-label="Menuju khatam">
        <div className="flex items-baseline justify-between gap-3">
          <b className="text-heading">Menuju khatam{data.khatam ? ` ke-${data.khatam + 1}` : ""}</b>
          <span className="text-sm text-muted">
            {data.read.length} dari {PAGES} halaman
          </span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-paper">
          <div className="h-full rounded-full bg-gold" style={{ width: `${(data.read.length / PAGES) * 100}%` }} />
        </div>
        {data.khatam > 0 && <p className="mt-2 text-sm font-semibold text-success">Alhamdulillah, sudah {data.khatam} kali khatam 🤲</p>}
        {data.finish && data.finish >= today ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-gold-soft px-4 py-3 text-sm text-heading">
            <span>
              Rencana selesai <b>{tgl(data.finish)}</b>, {target} halaman sehari.
            </span>
            <button type="button" data-no-busy onClick={() => set({ finish: null })} className="min-h-9 shrink-0 text-xs font-semibold text-muted underline">
              Hapus
            </button>
          </div>
        ) : limits.full ? (
          <div className="mt-3">
            <p className="text-sm text-muted">Mau khatam dalam berapa lama? Halaman per harinya dihitung sendiri, dan menyesuaikan kalau ada hari yang terlewat.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {RENCANA.map((x) => (
                <button key={x.d} type="button" data-no-busy onClick={() => { set({ finish: todayJakarta(x.d - 1) }); toast(`Rencana khatam ${x.t} dimulai 🌿`); }} className="min-h-10 rounded-full bg-paper px-4 text-sm font-semibold text-heading ring-1 ring-line">
                  {x.t}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <Link href="/fitur-plus" className="mt-3 flex items-center gap-2 rounded-2xl bg-paper px-4 py-3 text-sm ring-1 ring-gold/50">
            <Lock className="h-4 w-4 shrink-0 text-gold" /> <span className="flex-1">Rencana khatam dengan tanggal selesai, misalnya 30 hari.</span> <b className="text-brand">Plus</b>
          </Link>
        )}
        {data.read.length > 0 && (
          <button
            type="button"
            data-no-busy
            onClick={async () => {
              if (await askConfirm("Mulai hitungan khatam dari 0 lagi? Riwayat dan ayat tersimpan tetap ada.", "Ya, mulai lagi", "info")) change((d) => ({ ...d, read: [], round: d.round + 1, finish: null, prefsAt: new Date().toISOString() }));
            }}
            className="mt-3 text-xs font-semibold text-muted underline"
          >
            Mulai hitungan dari awal
          </button>
        )}
      </section>

      <section className="card p-4" aria-label="Riwayat baca">
        <b className="text-heading">Riwayat baca</b>
        {!data.logs.length && <p className="mt-1 text-sm text-muted">Setiap kali membaca, jam dan ayat tempat kamu berhenti tercatat di sini.</p>}
        <ul className="divide-y divide-line">
          {logs.map((l) => (
            <li key={l.id}>
              <Link replace href={`/quran?s=${l.t[0]}&a=${l.t[1]}`} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <b className="block text-sm text-heading">
                    {l.m && <Bookmark className="mr-1 inline h-3.5 w-3.5 fill-gold text-gold" aria-label="Tanda berhenti" />}
                    Sampai {namaAyat(...l.t)}
                  </b>
                  <span className="block text-xs text-muted">
                    {hari(l.day, today)}, berhenti {jam(l.end)} · {lama(l)}
                    {l.p.length > 0 && ` · ${l.p.length} halaman`}. Mulai dari {SURAT[l.f[0] - 1].n} {l.f[1]}.
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
        {data.logs.length > 4 && (
          <button type="button" data-no-busy onClick={() => setSemua(!semua)} className="min-h-10 text-sm font-semibold text-brand">
            {semua ? "Tampilkan sedikit" : `Lihat ${data.logs.length} riwayat`}
          </button>
        )}
        {!limits.full && data.logs.length > 0 && (
          <Link href="/fitur-plus" className="mt-1 block text-xs text-muted">
            Riwayat 7 hari terakhir. <b className="text-brand">Plus: semua riwayat ›</b>
          </Link>
        )}
      </section>

      <section className="card p-4" aria-label="Ayat tersimpan">
        <div className="flex items-baseline justify-between gap-3">
          <b className="text-heading">Ayat tersimpan</b>
          {limits.marks !== null && (
            <span className="text-xs text-muted">
              {data.marks.length} dari {limits.marks}
            </span>
          )}
        </div>
        {!data.marks.length && <p className="mt-1 text-sm text-muted">Ada ayat yang menyentuh hatimu? Ketuk ayatnya saat membaca, lalu pilih Simpan ayat ini.</p>}
        <ul className="divide-y divide-line">
          {data.marks.map((m) => (
            <li key={`${m.s}:${m.a}`}>
              <Link replace href={url(m)} className="flex items-center gap-3 py-3">
                <Star className="h-4 w-4 shrink-0 fill-gold text-gold" />
                <span className="min-w-0 flex-1">
                  <b className="block text-sm text-heading">{namaAyat(m.s, m.a)}</b>
                  {m.note && <span className="line-clamp-2 text-xs text-muted">{m.note}</span>}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-xs leading-relaxed text-muted">Teks Arab: Mushaf Standar Indonesia, Lajnah Pentashihan Mushaf Al-Qur&apos;an, Kementerian Agama RI. Arti: Terjemahan Kementerian Agama RI edisi 2019. Catatan membacamu hanya terlihat olehmu.</p>

      {pilih && (
        <Pilih
          first={pilih}
          now={now}
          {...(ubah ? { title: "Bacaan rutinmu sampai mana?", mulai: "Mulai dari awal surat" } : {})}
          onClose={() => {
            setPilih(null);
            setUbah(false);
            // Lembar ditutup dulu lewat riwayat browser, baru pindah halaman.
            if (tuju.current) router.replace(tuju.current);
          }}
          onPick={(s, a) => {
            if (!ubah) tuju.current = url({ s, a });
            else {
              change((d) => ({ ...d, stop: { s, a, at: new Date().toISOString() } }));
              toast(`Bacaan rutinmu sekarang di ${namaAyat(s, a)}.`);
            }
          }}
        />
      )}
      {atur === "target" && (
        <Lembar title="Berapa halaman sehari?" onClose={() => setAtur(null)}>
          {(close) => (
            <>
              <p className="text-sm text-muted">Mulai dari yang ringan. Yang penting rutin.{data.finish ? " Memilih target sendiri menggantikan rencana khatam." : ""}</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {TARGET.map((t) => (
                  <button key={t} type="button" data-no-busy aria-pressed={!data.finish && data.goal === t} onClick={() => { set({ goal: t, finish: null }); toast(`Target ${t} halaman sehari disimpan.`); close(); }} className={`rounded-2xl py-4 text-center ${!data.finish && data.goal === t ? "bg-brand text-white" : "bg-paper text-heading ring-1 ring-line"}`}>
                    <b className="block text-xl">{t}</b>
                    <span className="text-xs">{t === 20 ? "± 1 juz" : "halaman"}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </Lembar>
      )}
      {atur === "jeda" && (
        <Lembar title="Jeda dulu berapa hari?" onClose={() => setAtur(null)}>
          {(close) => (
            <>
              <p className="text-sm text-muted">Pengingat membaca diam selama jeda. Catatanmu tetap tersimpan dan bisa dilanjutkan kapan saja.</p>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {[3, 7, 10, 15].map((x) => (
                  <button key={x} type="button" data-no-busy onClick={() => { set({ paused: todayJakarta(x - 1) }); toast(`Jeda ${x} hari. Sampai ketemu lagi 🌿`); close(); }} className="rounded-2xl bg-paper py-4 text-center text-heading ring-1 ring-line">
                    <b className="block text-xl">{x}</b>
                    <span className="text-xs">hari</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </Lembar>
      )}
    </div>
  );
}
