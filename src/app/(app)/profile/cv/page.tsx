import Link from "next/link";
import { CheckCircle2, Circle, Eye, FileText, Printer } from "lucide-react";
import { PageHeader, ProgressBar } from "@/components/ui";
import { PlusLock } from "@/components/plus-lock";
import { aiConfigured } from "@/lib/ai";
import { getAccount, isAdmin } from "@/lib/plans";
import { countCvSources, cvAccess, getCvState } from "@/lib/cv-server";
import { cvChecks } from "@/lib/cv";
import { AiAnalysisCard, CvProfileForm, EntrySections, SkippedList, SuggestionList, type AiMode } from "@/components/cv/cv-editor";

export const metadata = { title: "CV Saya" };

export default async function CvPage() {
  if (!(await cvAccess())) {
    const found = await countCvSources();
    return (
      <>
        <PageHeader eyebrow="Profil · CV Saya" title="CV yang selalu terbarui" desc="Semua yang Anda kerjakan di EClub bisa tersusun menjadi CV standar perusahaan." />
        <PlusLock
          title={found ? `EClub sudah menemukan ${found} bahan CV dari perjalanan Anda` : "CV otomatis dari perjalanan Anda"}
          desc="Pengalaman, project, organisasi, kelas, dan sertifikat Anda di EClub tersusun jadi CV ramah ATS. Anda yang memilih mana yang masuk."
          points={[
            "Tanggal mulai & selesai diambil otomatis dari Aktivitas, Acara, dan kelas",
            "Narasi capaian dengan angka nyata (jumlah tugas, anggota tim, target tercapai)",
            "Analisis kelebihan & kekurangan dari Gaya Diri dan 8 Wheel",
            "Cetak atau simpan PDF kapan saja",
            ...(aiConfigured() ? ["Pro AI: AI menulis ringkasan, memoles narasi, dan menganalisis CV"] : []),
          ]}
        />
      </>
    );
  }
  const [s, account] = await Promise.all([getCvState(), getAccount()]);
  const ai: AiMode = !aiConfigured() ? "off" : account.tier === "pro" || isAdmin(account.role) ? "pro" : "upsell";
  const { score, checks } = cvChecks(s.profile, s.name, s.entries);
  return (
    <>
      <PageHeader
        eyebrow="Profil · CV Saya"
        title="CV Saya"
        desc="Disusun dari perjalanan Anda di EClub. Anda yang memilih isinya, lalu cetak atau simpan sebagai PDF."
        action={
          <Link href="/profile/cv/cetak" className="btn-primary">
            <Eye className="h-4 w-4" /> Lihat & cetak CV
          </Link>
        }
      />
      {!s.ready && (
        <p className="mb-5 rounded-xl border border-gold/40 bg-gold-soft px-4 py-3 text-sm text-heading">Fitur CV sedang disiapkan oleh tim EClub. Bahan dari perjalanan Anda sudah bisa dilihat, tetapi belum bisa disimpan.</p>
      )}
      <div className="grid gap-5 lg:grid-cols-3 lg:gap-6">
        <div className="space-y-5 lg:col-span-2">
          <section className="card p-5 lg:p-6">
            <p className="eyebrow">Langkah 1</p>
            <h2 className="mt-0.5 font-bold text-heading">Dari perjalanan Anda di EClub</h2>
            <p className="mt-1 mb-4 text-sm text-muted">
              Kami menemukan ini dari Aktivitas, Acara, Keuangan usaha, kelas, dan sertifikat Anda. Tidak ada yang masuk ke CV tanpa persetujuan Anda: pilih <b>Masukkan</b> atau <b>Lewati</b>.
            </p>
            <SuggestionList items={s.suggestions} />
          </section>
          <section className="card p-5 lg:p-6">
            <p className="eyebrow">Langkah 2</p>
            <h2 className="mt-0.5 mb-4 font-bold text-heading">Data utama</h2>
            <CvProfileForm key={s.saved ? "saved" : "new"} p={s.profile} ideas={s.skills.skills} ideasFrom={s.skills.from} ai={ai} />
          </section>
          <section className="card p-5 lg:p-6">
            <p className="eyebrow">Langkah 3</p>
            <h2 className="mt-0.5 font-bold text-heading">Isi CV</h2>
            <p className="mt-1 mb-4 text-sm text-muted">Lengkapi pendidikan dan pengalaman di luar EClub. Yang berasal dari EClub tanggalnya ikut diperbarui otomatis.</p>
            <EntrySections entries={s.entries} ai={ai} />
          </section>
          <SkippedList items={s.skipped} />
        </div>
        <aside className="space-y-5">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-heading">Kelengkapan CV</h2>
              <b className="text-lg text-heading">{score}%</b>
            </div>
            <div className="mt-2">
              <ProgressBar value={score} tone={score >= 80 ? "gold" : "brand"} />
            </div>
            <p className="mt-2 text-xs text-muted">Standar yang umum dipakai perusahaan & sistem ATS.</p>
            <ul className="mt-3 space-y-2 text-sm">
              {checks.map((c) => (
                <li key={c.text} className="flex gap-2">
                  {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-line" />}
                  <span className={c.ok ? "text-ink" : "text-muted"}>
                    {c.text}
                    {!c.ok && c.tip && <span className="block text-[11px]">{c.tip}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="card p-5">
            <h2 className="font-bold text-heading">Kelebihan & kekurangan</h2>
            <p className="mt-0.5 text-xs text-muted">Dari Gaya Diri, 8 Wheel, dan kebiasaan Anda di EClub.</p>
            {s.analysis.strengths.length > 0 && (
              <>
                <p className="mt-3 text-xs font-bold text-success">Kelebihan</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
                  {s.analysis.strengths.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </>
            )}
            {s.analysis.grow.length > 0 && (
              <>
                <p className="mt-3 text-xs font-bold text-brand">Perlu dikembangkan</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
                  {s.analysis.grow.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </>
            )}
            {s.analysis.links.length > 0 && (
              <div className="mt-3 space-y-1.5 border-t border-line pt-3">
                {s.analysis.links.map((l) => (
                  <Link key={l.href} href={l.href} className="block text-xs font-semibold text-brand hover:underline">
                    → {l.label}
                  </Link>
                ))}
              </div>
            )}
          </section>
          <AiAnalysisCard initial={s.profile.ai_analysis ?? null} at={s.profile.ai_analysis_at ?? null} ai={ai} />
          <section className="card p-5">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-brand" />
              <h2 className="font-bold text-heading">Siap melamar?</h2>
            </div>
            <p className="mt-1 text-sm text-muted">Format satu kolom tanpa tabel, paling mudah dibaca perekrut & sistem ATS.</p>
            <Link href="/profile/cv/cetak" className="btn-gold mt-3 w-full">
              <Printer className="h-4 w-4" /> Lihat & simpan PDF
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
