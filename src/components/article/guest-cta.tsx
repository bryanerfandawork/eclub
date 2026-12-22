import Link from "next/link";
import { ArrowRight, GraduationCap, Sparkles, UserPlus } from "lucide-react";

/** Ajakan di bawah artikel, hanya untuk tamu (belum login). */
export function ArticleGuestCta({ slug }: { slug: string }) {
  const daftar = `/daftar?next=${encodeURIComponent("/dashboard")}`;
  return (
    <div className="mt-10 overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-lift sm:p-8">
      <p className="eyebrow">EClub · Personal Growth Companion</p>
      <p className="mt-2 text-2xl leading-snug font-bold">Suka bacaan ini? Praktikkan bersama EClub.</p>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80">
        Ubah mimpi jadi target jualan harian, rapikan keuangan, dan kerjakan aktivitas bersama tim dalam satu aplikasi. Mulai gratis, tanpa kartu kredit.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link href="/" className="flex items-center gap-3 rounded-2xl bg-white/10 p-4 transition hover:bg-white/15">
          <Sparkles className="h-5 w-5 shrink-0 text-gold" />
          <span className="text-sm font-semibold">Kenali EClub</span>
        </Link>
        <Link href={daftar} className="flex items-center gap-3 rounded-2xl bg-gold p-4 text-heading transition hover:brightness-105">
          <UserPlus className="h-5 w-5 shrink-0" />
          <span className="text-sm font-bold">Daftar gratis</span>
          <ArrowRight className="ml-auto h-4 w-4" />
        </Link>
        <Link href={`/kolaborasi?dari=${encodeURIComponent(slug)}`} className="flex items-center gap-3 rounded-2xl bg-white/10 p-4 transition hover:bg-white/15">
          <GraduationCap className="h-5 w-5 shrink-0 text-gold" />
          <span className="text-sm font-semibold">Kolaborasi & pelatihan bersama</span>
        </Link>
      </div>
    </div>
  );
}
