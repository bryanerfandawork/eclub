import Link from "next/link";
import { ArrowRight, Crown, Lock, RotateCcw } from "lucide-react";
import { AskAi } from "@/components/ai/ask-ai";
import { Info } from "@/components/info";
import { JalurStepButton } from "@/components/jalur/step-button";
import { PrintButton } from "@/components/print-button";
import { TestLock } from "@/components/test-lock";
import { TestHint } from "@/components/test-hint";
import { PageHeader } from "@/components/ui";
import { RadarChart } from "@/components/wheel-chart";
import { IDEAS, KIND_LABEL, type IncomeKind } from "@/lib/income";
import { comboText, JALUR, JALUR_NAME, JALUR_NOTE, PATHS, type PathKey } from "@/lib/jalur/data";
import { clarity, gaps } from "@/lib/jalur/score";
import { getJalurHistory, recentJalur } from "@/lib/jalur/server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { JalurQuiz } from "./quiz";

export const metadata = { title: JALUR_NAME };

const AXES = PATHS.map((k) => ({ key: k, label: JALUR[k].name }));
const KINDS: IncomeKind[] = ["active", "massive", "passive"];
const fmt = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric" });

function List({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-2 space-y-1.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2 text-sm leading-relaxed text-ink">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" /> {t}
        </li>
      ))}
    </ul>
  );
}

const names = (ks: PathKey[]) => ks.map((k) => JALUR[k].name).join(" dan ");

export default async function JalurPage({ searchParams }: { searchParams: Promise<{ ulang?: string }> }) {
  const [{ ulang }, rows, testLimit, reportLimit, acc] = await Promise.all([searchParams, getJalurHistory(), getLimit("jalur_test"), getLimit("jalur_report"), getAccount()]);
  const latest = rows[0];
  const admin = isAdmin(acc.role);
  const canRetake = admin || testLimit === null || recentJalur(rows) < testLimit;

  if (!latest || (ulang && canRetake))
    return (
      <>
        <PageHeader eyebrow="Potensi Diri" title={JALUR_NAME} desc="Kenali bakat bawaan Anda. Delapan pekerjaan menghidupkan sebuah usaha. Tes ini menunjukkan mana yang paling menghidupkan Anda, lalu membandingkannya dengan yang Anda kerjakan sehari-hari." />
        <TestHint test="jalur" />
        {canRetake ? <JalurQuiz /> : <TestLock test="jalur" />}
      </>
    );

  const full = reportLimit !== 0 || admin;
  const r = latest.result;
  const [k1, k2] = r.rank;
  const p = JALUR[k1];
  const second = JALUR[k2];
  const clear = clarity(r);
  const gap = gaps(r);
  const prev = rows[1];
  const ideaIds = [...new Set([...p.ideas, ...second.ideas])];

  return (
    <>
      <PageHeader eyebrow="Potensi Diri" title="Talent Type Anda" desc={`Diisi ${fmt(latest.created_at)}. ${JALUR_NOTE}`} action={full ? <span className="print:hidden"><PrintButton /></span> : undefined} />

      <TestHint test="jalur" />
      <section className="rounded-3xl p-6 text-white shadow-lift lg:p-8" style={{ background: `linear-gradient(135deg, #6b1817, ${p.color})` }}>
        <p className="eyebrow">Tipe utama Anda</p>
        <h2 className="mt-2 text-3xl font-bold lg:text-4xl">{p.emoji} {p.name}</h2>
        <p className="mt-1 text-sm font-semibold text-white/85">{p.tagline} · pendamping: {second.name}</p>
        <p className="mt-4 max-w-2xl leading-relaxed text-white/95">{p.summary}</p>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card flex flex-col items-center p-5">
          <h3 className="self-start font-bold text-heading">
            Peta delapan tipe
            <Info>Angka 0 sampai 10 menunjukkan seberapa sering tipe itu Anda pilih dibanding tujuh tipe lain. Nilai rendah bukan berarti tidak mampu, hanya kalah disukai. Karena dibandingkan dengan diri sendiri, angkanya tidak bisa dipakai untuk membandingkan Anda dengan orang lain.</Info>
          </h3>
          <RadarChart axes={AXES} scores={r.natural} previous={r.practice} size={400} />
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-2"><span className="inline-block h-0.5 w-5 bg-brand" /> yang Anda sukai</span>
            <span className="flex items-center gap-2"><span className="inline-block h-0 w-5 border-t-2 border-dashed border-gold" /> yang sehari-hari dikerjakan</span>
          </div>
        </section>
        <section className="card p-5">
          <h3 className="font-bold text-heading">Kekuatan Anda</h3>
          <List items={p.strengths} />
          <h3 className="mt-5 font-bold text-heading">Cara uang paling alami datang</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink">{p.money}</p>
          <h3 className="mt-5 font-bold text-heading">Yang membuat semangat Anda padam</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink">{p.drain}</p>
          <p className="mt-5 rounded-xl bg-paper p-3 text-xs leading-relaxed text-muted"><b className="text-heading">Kejelasan hasil: {clear.label}.</b> {clear.text}</p>
        </section>
      </div>

      <section className="card mt-5 border-gold/50 bg-gold-soft p-5 lg:p-6">
        <h3 className="font-bold text-heading">Satu langkah kecil hari ini</h3>
        <p className="mt-1 text-[15px] leading-relaxed text-ink">{p.today}</p>
        <div className="mt-4 print:hidden"><JalurStepButton /></div>
      </section>

      {full ? (
        <>
          <section className="card mt-5 p-5 lg:p-6">
            <h3 className="font-bold text-heading">{p.name} + {second.name}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-ink">{comboText(k1, k2)}</p>
          </section>

          <section className="card mt-5 p-5 lg:p-6">
            <h3 className="font-bold text-heading">Yang disukai dan yang dikerjakan</h3>
            {gap.unused.length > 0 && <p className="mt-2 text-sm leading-relaxed text-ink"><b className="text-heading">Belum mendapat tempat: {names(gap.unused)}.</b> Anda menyukainya, tetapi jarang melakukannya. Coba sisihkan 30 menit, dua kali seminggu.</p>}
            {gap.draining.length > 0 && <p className="mt-2 text-sm leading-relaxed text-ink"><b className="text-heading">Mungkin menguras tenaga: {names(gap.draining)}.</b> Ini paling jarang Anda pilih, tetapi sering Anda kerjakan. Lihat cara meringankannya di bawah.</p>}
            {!gap.unused.length && !gap.draining.length && <p className="mt-2 text-sm leading-relaxed text-ink">Keseharian Anda cukup sejalan dengan yang Anda sukai. Pertahankan, lalu perdalam tipe utama Anda.</p>}
          </section>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="card p-5 lg:p-6">
              <h3 className="font-bold text-heading">Jebakan uang yang perlu dijaga</h3>
              <List items={p.traps} />
              <h3 className="mt-5 font-bold text-heading">Contoh usaha dan peran</h3>
              <List items={p.examples} />
            </section>
            <section className="card p-5 lg:p-6">
              <h3 className="font-bold text-heading">Rekan yang melengkapi Anda</h3>
              <ul className="mt-2 space-y-3">
                {p.partners.map(([k, why]) => (
                  <li key={k} className="text-sm leading-relaxed text-ink"><b className="text-heading">{JALUR[k].emoji} {JALUR[k].name}.</b> {why}</li>
                ))}
              </ul>
              <h3 className="mt-5 font-bold text-heading">Di Sustainable Entrepreneur Framework</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink">{p.sef}</p>
            </section>
          </div>

          <section className="card mt-5 p-5 lg:p-6">
            <h3 className="font-bold text-heading">Ide penghasilan untuk dicoba</h3>
            <div className="mt-3 grid gap-5 md:grid-cols-3">
              {KINDS.map((kind) => (
                <div key={kind}>
                  <p className="eyebrow">{KIND_LABEL[kind]}</p>
                  <ul className="mt-2 space-y-3">
                    {IDEAS.filter((x) => x.kind === kind && ideaIds.includes(x.id)).slice(0, 3).map((x) => (
                      <li key={x.id} className="text-sm leading-relaxed text-ink"><b className="block text-heading">{x.name}</b>{x.how}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted">Ide untuk dipelajari, bukan saran investasi. Setiap usaha dan investasi punya risiko.</p>
          </section>

          <section className="card mt-5 p-5 lg:p-6">
            <h3 className="font-bold text-heading">Rencana 4 minggu</h3>
            <ol className="mt-3 grid gap-3 sm:grid-cols-2">
              {p.weeks.map((w, n) => (
                <li key={w} className="rounded-xl bg-paper p-3 text-sm leading-relaxed text-ink"><b className="block text-heading">Minggu {n + 1}</b>{w}</li>
              ))}
            </ol>
            <Link href="/tantangan/baru" className="btn-ghost mt-4 print:hidden">Jadikan tantangan <ArrowRight className="h-4 w-4" /></Link>
          </section>

          <section className="card mt-5 p-5 lg:p-6">
            <h3 className="font-bold text-heading">Urutan lengkap delapan tipe</h3>
            <ol className="mt-3 divide-y divide-line">
              {r.rank.map((k, n) => (
                <li key={k} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <b className="text-heading">{n + 1}. {JALUR[k].emoji} {JALUR[k].name}</b>
                    <span className="shrink-0 text-xs text-muted">dipilih {r.wins[k]} dari 7</span>
                  </div>
                  <p className="text-sm text-muted">{JALUR[k].job}</p>
                  {n >= 5 && <p className="mt-1 text-sm leading-relaxed text-ink"><b>Cara meringankan:</b> {JALUR[k].handOff}</p>}
                </li>
              ))}
            </ol>
          </section>

          {prev && (
            <section className="card mt-5 p-5 lg:p-6">
              <h3 className="font-bold text-heading">Dibanding tes sebelumnya</h3>
              <p className="mt-1 text-sm text-ink">{fmt(prev.created_at)}: {JALUR[prev.result.rank[0]].name} dan {JALUR[prev.result.rank[1]].name}. Sekarang: {p.name} dan {second.name}.</p>
              <div className="mx-auto mt-3 flex max-w-[400px] flex-col items-center">
                <RadarChart axes={AXES} scores={r.natural} previous={prev.result.natural} size={400} />
                <p className="flex items-center gap-2 text-xs text-muted"><span className="inline-block h-0 w-5 border-t-2 border-dashed border-gold" /> yang disukai pada tes sebelumnya</p>
              </div>
            </section>
          )}

          <div className="mt-5 print:hidden">
            <AskAi mode="coach" q={`Hasil Talent Type saya: utama ${p.name}, pendamping ${second.name}, paling bawah ${JALUR[r.rank[7]].name}. Berdasarkan hasil ini, mimpi, dan kondisi keuangan saya, susun rencana 30 hari yang realistis dan pekerjaan apa yang sebaiknya saya serahkan ke orang lain.`}>Bahas dengan Coach AI</AskAi>
          </div>
        </>
      ) : (
        <section className="mt-5 rounded-3xl bg-heading p-6 text-white lg:p-8 print:hidden">
          <p className="eyebrow flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> Analisa lengkap · Plus</p>
          <h3 className="mt-2 text-2xl font-bold">
            {gap.unused.length ? `Ada ${gap.unused.length} tipe yang Anda sukai tetapi jarang dipakai` : gap.draining.length ? `Ada ${gap.draining.length} pekerjaan yang mungkin menguras tenaga Anda` : "Lihat cara memakai tipe Anda"}
          </h3>
          <ul className="mt-4 grid gap-2 text-sm text-white/85 sm:grid-cols-2">
            {[`Arti gabungan ${p.name} dan ${second.name}`, "Pekerjaan yang belum mendapat tempat dan yang menguras", "Jebakan uang khas tipe Anda", "Ide penghasilan active, massive, dan passive", "Rekan yang melengkapi Anda", "Rencana 4 minggu", "Urutan lengkap dan cara meringankan yang terbawah", "Simpan PDF dan ulangi tes kapan saja"].map((t) => (
              <li key={t} className="flex gap-2"><span className="text-gold">✓</span> {t}</li>
            ))}
          </ul>
          <Link href="/paket" className="btn-gold mt-6 w-full sm:w-auto"><Crown className="h-4 w-4" /> Buka dengan EClub Plus</Link>
        </section>
      )}

      <section className="card mt-5 p-5 lg:p-6 print:hidden">
        <h3 className="font-bold text-heading">Lengkapi pengenalan diri Anda</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            ["Target", "Ubah bakat ini jadi target uang atau jualan.", "/target"],
            ["People Style", "Cara Anda bersikap, bergaul, dan memutuskan.", "/gaya-diri"],
            ["Business Skills", "Keterampilan usaha mana yang perlu dipelajari.", "/assessment/8-wheel-entrepreneur"],
          ].map(([t, d, h]) => (
            <Link key={h} href={h} className="rounded-2xl border border-line bg-paper p-4 transition hover:border-gold hover:bg-white">
              <p className="text-sm font-bold text-heading">{t} ›</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{d}</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        {canRetake ? (
          <Link href="/jalur-rezeki?ulang=1" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:text-brand print:hidden"><RotateCcw className="h-4 w-4" /> Ulangi tes</Link>
        ) : (
          testLimit === 0 ? <Link href="/paket" className="font-semibold text-brand print:hidden">Ulangi tes dengan Plus ›</Link> : <span className="print:hidden">Paket Gratis bisa mengulang setelah 3 bulan.</span>
        )}
        <p>{JALUR_NOTE}</p>
      </div>
    </>
  );
}
