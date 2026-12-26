"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Crown, HelpCircle, Sparkles, Trophy, UserPen } from "lucide-react";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { Phone, Tag } from "@/components/landing/fitur-ui";
import { PainCheck } from "@/components/landing/pain-check";
import { defaultAvatar, type AvatarConfig } from "@/lib/avatar";
import type { FItem } from "@/lib/fitur-lengkap";
import { BAB, BARANG_DEFAULT, isiCerita, namaUsaha, PAIN, RAGU_UMUM, TES, TOKOH_DEFAULT, type Ragu, type Tokoh } from "@/lib/cerita-pengguna";

export type Offer = {
  code: string;
  fromFriend: boolean;
  pct: number;
  plusList: number;
  plusAfter: number;
  perDay: number;
  proList: number;
  proAfter: number;
  parkir: boolean;
};

const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

function avatarOf(g: "P" | "L"): AvatarConfig {
  return g === "P" ? { ...defaultAvatar("P"), style: "hijab", hair: "#D4A53A", outfit: "#F3EDE4", name: "Tumbu" } : { ...defaultAvatar("L"), outfit: "#D4A53A", name: "Tumbu", wear: { head: "peci" } };
}

function RaguCard({ r, k }: { r: Ragu; k: Tokoh }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
      <p className="flex items-start gap-2 bg-paper px-4 py-3 text-[15px] font-bold text-heading">
        <span className="text-lg leading-none">😟</span>
        <span>&ldquo;{isiCerita(r.q, k)}&rdquo;</span>
      </p>
      <p className="flex items-start gap-2 px-4 py-3 text-sm leading-relaxed text-ink">
        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success text-white">
          <Check className="h-3.5 w-3.5" />
        </span>
        <span>{isiCerita(r.a, k)}</span>
      </p>
    </div>
  );
}

/** Kartu aksi: diskon kupon + jalan keluar "coba gratis dulu" untuk yang belum siap. */
function OfferCard({ o, nama, ai }: { o: Offer; nama: string; ai: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(o.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep via-brand to-brand-deep p-6 text-white shadow-lift ring-4 ring-gold/40 sm:p-8">
      <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-gold/30 blur-3xl" />
      <p className="relative inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-xs font-bold text-brand-deep">
        <Sparkles className="h-3.5 w-3.5" /> Khusus pembaca cerita ini · hemat {o.pct}%
      </p>
      <h3 className="relative mt-4 text-2xl leading-tight font-bold sm:text-3xl">Mulai cerita seperti {nama} hari ini{o.pct >= 50 ? ", dengan harga separuh" : `, hemat ${o.pct}%`}.</h3>
      <div className="relative mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="text-sm text-white/70">EClub Plus tahunan</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
            {o.plusList > o.plusAfter && <s className="text-lg text-white/50">{rp(o.plusList)}</s>}
            <span className="text-4xl font-bold text-gold">{rp(o.plusAfter)}</span>
            <span className="text-sm text-white/70">/tahun</span>
          </p>
          {o.perDay > 0 && (
            <p className="mt-1 text-sm text-white/85">
              Hanya <b className="text-white">{rp(o.perDay)} per hari</b>
              {o.parkir ? ", lebih murah dari sekali bayar parkir motor" : ""}.
            </p>
          )}
          {ai && o.proAfter > 0 && (
            <p className="mt-1 text-xs text-white/70">
              Pro AI juga hemat {o.pct}%: {o.proList > o.proAfter && <s>{rp(o.proList)}</s>} {rp(o.proAfter)}/bulan.
            </p>
          )}
        </div>
        <button type="button" onClick={copy} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-gold/70 bg-white/10 px-4 py-3 text-left">
          <span>
            <span className="block text-[11px] text-white/70">{o.fromFriend ? "Kode kupon dari teman Anda" : "Kode kupon"}</span>
            <span className="block text-xl font-bold tracking-widest text-gold">{o.code}</span>
          </span>
          <span className="flex items-center gap-1 text-xs font-semibold">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Tersalin" : "Salin"}
          </span>
        </button>
      </div>
      <ul className="relative mt-5 grid gap-1.5 text-sm text-white/90 sm:grid-cols-2">
        {["Semua fitur di cerita ini terbuka", "Tim & anggota cukup akun gratis", "Kasir, stok, gaji, laporan, backup otomatis", "Data tetap aman bila berhenti"].map((t) => (
          <li key={t} className="flex gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {t}
          </li>
        ))}
      </ul>
      <div className="relative mt-6 flex flex-col gap-3 sm:flex-row">
        <Link href="/daftar?next=/beli/plus" className="btn-gold px-6 py-3.5 text-[15px]">
          <Crown className="h-4 w-4" /> Ambil Plus, hemat {o.pct}% <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/daftar" className="btn px-6 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">
          Belum yakin? Coba gratis dulu
        </Link>
      </div>
      <p className="relative mt-3 text-xs text-white/60">Masukkan kode {o.code} di halaman pembayaran. Daftar gratis tidak perlu kartu kredit, dan Anda bisa upgrade kapan saja.</p>
    </div>
  );
}

export function CeritaClient({ features, ai, offer }: { features: Record<string, FItem>; ai: boolean; offer: Offer }) {
  const [k, setK] = useState<Tokoh>(TOKOH_DEFAULT);
  const set = (p: Partial<Tokoh>) => setK((o) => ({ ...o, ...p }));
  const nama = k.nama.trim() || TOKOH_DEFAULT.nama;
  const av = avatarOf(k.gender);
  const chapters = useMemo(() => BAB.filter((b) => ai || !b.ai), [ai]);
  const used = new Set(chapters.flatMap((b) => b.features));
  const sisa = Object.values(features).filter((it) => !used.has(it.t));
  const raguCount = chapters.reduce((n, b) => n + b.ragu.length, 0) + RAGU_UMUM.length;
  const custom = k.nama.trim() !== "" && k.nama.trim() !== TOKOH_DEFAULT.nama;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-deep via-brand to-brand-deep text-white">
        <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pt-12 pb-16 lg:grid-cols-[1.15fr_0.85fr] lg:px-10 lg:pt-20 lg:pb-20">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5 text-gold" /> Sebuah cerita, mungkin cerita Anda
            </span>
            <h1 className="mt-6 text-[36px] leading-[1.1] font-bold tracking-tight sm:text-[52px]">
              {custom ? `Ini cerita ${nama}.` : `Kenalkan ${nama}.`}
              <br />
              <span className="text-gold">Capek setiap hari, tapi mimpinya diam di tempat.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-white/85 lg:mx-0">
              32 tahun, {k.gender === "P" ? "ibu" : "ayah"} dua anak, pemilik <b className="text-white">{namaUsaha(k)}</b>, sekaligus bendahara arisan dan pengajian. Mimpinya: <b className="text-white">Umroh bersama Ibu</b>. Ikuti perjalanannya bersama EClub, dari hari yang melelahkan sampai mimpinya tercapai, lalu terus bertumbuh.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <a href="#isi-nama" className="btn-gold px-7 py-3.5 text-[15px]">
                <UserPen className="h-4 w-4" /> Jadikan cerita saya
              </a>
              <a href="#ini-aku" className="btn px-7 py-3.5 text-[15px] text-white ring-1 ring-white/30 hover:bg-white/10">
                Mulai baca <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
          <div className="relative mx-auto flex flex-col items-center">
            <div className="relative max-w-[300px] rounded-3xl rounded-bl-md bg-white px-5 py-4 text-[15px] text-heading shadow-lift">💭 &ldquo;{isiCerita(BAB[0].thought, k)}&rdquo;</div>
            <div className="mt-4 flex items-end gap-6">
              <TemanTumbuh a={av} mood="lesu" size={110} stage={0} />
              <ArrowRight className="mb-10 h-6 w-6 text-gold" />
              <TemanTumbuh a={{ ...av, wear: { head: "mahkota", item: "piala" } }} mood="girang" size={150} stage={9} />
            </div>
            <p className="mt-2 text-xs font-semibold text-white/70">Hari 1 → Bulan 12 → seterusnya</p>
          </div>
        </div>
      </section>

      {/* Isi nama & usaha */}
      <section id="isi-nama" className="scroll-mt-20 border-b border-line bg-gold-soft/50 py-10">
        <div className="mx-auto max-w-4xl px-5 lg:px-10">
          <p className="text-center text-lg font-bold text-heading">✍️ Isi dengan nama & usaha Anda, ceritanya berubah otomatis</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="label">Nama panggilan</span>
              <input className="input" value={k.nama} maxLength={20} placeholder="Rina" onChange={(e) => set({ nama: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Nama usaha</span>
              <input className="input" value={k.usaha} maxLength={30} placeholder={namaUsaha({ ...k, usaha: "" })} onChange={(e) => set({ usaha: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">{k.jenis === "p" ? "Jualan apa?" : "Layanan apa?"}</span>
              <input className="input" value={k.barang} maxLength={25} placeholder={BARANG_DEFAULT[k.jenis]} onChange={(e) => set({ barang: e.target.value })} />
            </label>
            <div>
              <span className="label">Jenis usaha & saya</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["p", "Produk"],
                    ["j", "Jasa"],
                  ] as const
                ).map(([v, t]) => (
                  <button key={v} type="button" aria-pressed={k.jenis === v} onClick={() => set({ jenis: v })} className={`rounded-xl border px-2 py-2 text-sm font-semibold ${k.jenis === v ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
                    {t}
                  </button>
                ))}
                {(
                  [
                    ["P", "Perempuan"],
                    ["L", "Laki-laki"],
                  ] as const
                ).map(([v, t]) => (
                  <button key={v} type="button" aria-pressed={k.gender === v} onClick={() => set({ gender: v })} className={`rounded-xl border px-2 py-2 text-xs font-semibold ${k.gender === v ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-muted">Isian ini hanya untuk menyusun cerita di layar Anda, tidak disimpan ke mana pun.</p>
        </div>
      </section>

      {/* Ini aku banget */}
      <section id="ini-aku" className="scroll-mt-20 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-5 lg:px-10">
          <div className="text-center">
            <p className="eyebrow">Sebelum mulai</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              Mana yang <span className="text-brand">Anda banget?</span>
            </h2>
            <p className="mt-3 text-[15px] text-muted">Ini yang dirasakan {nama} sebelum mengenal EClub.</p>
          </div>
          <div className="mt-8">
            <PainCheck items={PAIN} nama={nama} />
          </div>
        </div>
      </section>

      {/* Linimasa perjalanan */}
      <section className="py-16 lg:py-24">
        <div className="mx-auto max-w-5xl px-5 lg:px-10">
          <div className="text-center">
            <p className="eyebrow">Perjalanan bersama EClub</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              Perjalanan {nama}, <span className="text-brand">langkah demi langkah.</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[15px] text-muted">
              Di setiap langkah ada fitur yang menolong, keterhubungan yang berjalan sendiri, dan keraguan yang mungkin juga muncul di kepala Anda. Semuanya dijawab di sini ({raguCount} pertanyaan).
            </p>
            <div className="no-scrollbar mt-6 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center">
              {chapters.map((b) => (
                <a key={b.id} href={`#bab-${b.id}`} className="shrink-0 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-heading hover:border-brand/40 hover:text-brand">
                  {b.when}
                </a>
              ))}
            </div>
          </div>

          <ol className="relative mt-12 border-l-2 border-dashed border-gold/60 pl-6 sm:ml-10 sm:pl-12">
            {chapters.map((b) => {
              // Tes tampil sebagai kartu sendiri, jadi tidak diulang di daftar "Fitur yang menolong".
              const tes = b.tests ? TES.filter((t) => b.features.includes(t.feature)) : [];
              const feats = b.features.filter((t) => !tes.some((x) => x.feature === t)).map((t) => features[t]).filter(Boolean);
              return (
                <li key={b.id} id={`bab-${b.id}`} className="relative scroll-mt-24 pb-16 last:pb-0">
                  <span className="absolute top-0 -left-[47px] grid h-[42px] w-[42px] place-items-center overflow-hidden rounded-full bg-gold-soft ring-4 ring-paper sm:-left-[75px] sm:h-[54px] sm:w-[54px]">
                    <TemanTumbuh a={av} mood={b.mood} size={52} stage={b.stage} still />
                  </span>
                  <p className="inline-flex rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">{b.when}</p>
                  <h3 className="mt-3 text-2xl leading-tight font-bold tracking-tight text-heading sm:text-3xl">{isiCerita(b.title, k)}</h3>
                  <p className="mt-4 text-[16px] leading-relaxed text-ink">{isiCerita(b.story, k)}</p>
                  <p className="mt-4 rounded-2xl rounded-tl-md bg-gold-soft/70 px-4 py-3 text-[15px] text-heading italic">
                    💭 {nama}: &ldquo;{isiCerita(b.thought, k)}&rdquo;
                  </p>

                  {tes.length > 0 && (
                    <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                      {tes.map((t) => {
                        const it = features[t.feature];
                        return (
                          <div key={t.name} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
                            <p className="flex items-center justify-between gap-2 font-bold text-heading">
                              🧭 {t.name} {it && <Tag tier={it.tier} />}
                            </p>
                            <p className="mt-1 text-sm text-muted">
                              {nama} mencobanya untuk {t.untuk}.
                            </p>
                          </div>
                        );
                      })}
                      {ai && b.id === "trial" && (
                        <div className="rounded-2xl bg-gradient-to-br from-brand-deep to-brand p-4 text-white sm:col-span-2">
                          <p className="flex items-center gap-2 font-bold">
                            <Sparkles className="h-4 w-4 text-gold" /> Dengan Pro AI: rekomendasi langsung setelah tes
                          </p>
                          <p className="mt-1 text-sm text-white/80">Tanyakan hasil tes ke asisten AI yang sudah kenal Anda: peran apa yang cocok, apa yang perlu diperkuat, dan langkah konkret minggu ini. Sarannya bisa langsung jadi rencana di Hari ini.</p>
                        </div>
                      )}
                    </div>
                  )}

                  {feats.length > 0 && (
                    <div className="mt-5">
                      <p className="text-xs font-bold tracking-widest text-brand uppercase">Fitur yang menolong</p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {feats.map((it) => (
                          <span key={it.t} title={it.d} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink">
                            {it.t}
                            <Tag tier={it.tier} />
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {b.flow && (
                    <div className="mt-5 rounded-2xl border border-dashed border-brand/30 bg-white p-4">
                      <p className="text-xs font-bold tracking-widest text-brand uppercase">🔗 Terjadi otomatis, saling tersambung</p>
                      <ol className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                        {b.flow.map((f, i) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <span className="rounded-xl bg-paper px-2.5 py-1.5 font-semibold text-ink ring-1 ring-line">
                              {f.e} {isiCerita(f.t, k)}
                            </span>
                            {i < b.flow!.length - 1 && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-gold" />}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {b.shots.length > 0 && (
                    <div className="no-scrollbar -mr-5 mt-6 flex snap-x gap-4 overflow-x-auto pr-5 pb-2">
                      {b.shots.map((sh) => (
                        <Phone key={sh.src} src={sh.src} cap={sh.cap} w="w-[170px] sm:w-[190px]" />
                      ))}
                    </div>
                  )}

                  {b.ragu.length > 0 && (
                    <div className="mt-6 space-y-3">
                      <p className="flex items-center gap-1.5 text-xs font-bold tracking-widest text-brand uppercase">
                        <HelpCircle className="h-3.5 w-3.5" /> Keraguan yang muncul
                      </p>
                      {b.ragu.map((r, i) => (
                        <RaguCard key={i} r={r} k={k} />
                      ))}
                    </div>
                  )}

                  {b.win && (
                    <p className="mt-6 flex items-start gap-2 rounded-2xl bg-success/10 px-4 py-3 text-[15px] font-semibold text-success">
                      <Trophy className="mt-0.5 h-4 w-4 shrink-0" /> {isiCerita(b.win, k)}
                    </p>
                  )}

                  {b.id === "bulan1" && (
                    <div className="mt-10">
                      <OfferCard o={offer} nama={nama} ai={ai} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {sisa.length > 0 && (
            <div className="mt-12 rounded-2xl border border-line bg-white p-5">
              <p className="font-bold text-heading">Dan masih ada lagi</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {sisa.map((it) => (
                  <span key={it.t} title={it.d} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-semibold text-ink">
                    {it.t}
                    <Tag tier={it.tier} />
                  </span>
                ))}
              </div>
            </div>
          )}

          <p className="mt-10 text-center text-xs text-muted">{TOKOH_DEFAULT.nama} adalah tokoh ilustrasi untuk menggambarkan cara memakai EClub. Hasil setiap orang berbeda, tergantung usaha dan keadaannya masing-masing.</p>
        </div>
      </section>

      {/* Pertanyaan lain */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-3xl px-5 lg:px-10">
          <h2 className="text-center text-3xl font-bold tracking-tight text-heading">Masih ada yang mengganjal?</h2>
          <div className="mt-8 space-y-3">
            {RAGU_UMUM.map((r, i) => (
              <RaguCard key={i} r={r} k={k} />
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-muted">
            Ingin melihat semua fitur dengan gambar layarnya?{" "}
            <Link href="/fitur" className="font-semibold text-brand underline">
              Buka halaman Semua Fitur
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Giliran Anda */}
      <section className="px-5 py-16">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 text-center">
            <div className="flex justify-center">
              <TemanTumbuh a={av} mood="kangen" size={96} stage={1} />
            </div>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">{custom ? `${nama}, cerita ini bisa jadi milik Anda.` : "Cerita berikutnya milik Anda."}</h2>
            <p className="mx-auto mt-3 max-w-lg text-muted">Hari 1 {TOKOH_DEFAULT.nama} dimulai dari satu link. Hari 1 Anda bisa dimulai sekarang.</p>
          </div>
          <OfferCard o={offer} nama={nama} ai={ai} />
        </div>
      </section>
    </>
  );
}
