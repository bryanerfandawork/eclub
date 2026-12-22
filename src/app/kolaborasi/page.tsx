import { BookOpen, GraduationCap, Handshake, Mic, MessageCircle, Users } from "lucide-react";
import { InquiryForm } from "@/components/landing/inquiry-form";
import { adminWa } from "@/lib/guide";
import { getSettings } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Kolaborasi & Pelatihan Bersama",
  description: "Ajak EClub berkolaborasi: pelatihan kewirausahaan untuk mahasiswa, program bersama dosen dan kampus, workshop UMKM binaan, pembicara seminar, dan in-house training.",
  alternates: { canonical: "/kolaborasi" },
};

const OFFERS = [
  { icon: GraduationCap, title: "Program bersama kampus", text: "Pelatihan kewirausahaan dan pengembangan diri untuk mahasiswa, inkubator, atau mata kuliah, dengan materi Sustainable Entrepreneur Framework." },
  { icon: Users, title: "Pengabdian & UMKM binaan", text: "Workshop untuk UMKM dampingan dosen atau komunitas: mimpi jadi target jualan harian, catat keuangan, dan sistem usaha sederhana." },
  { icon: Mic, title: "Pembicara seminar & webinar", text: "Undang tim EClub mengisi seminar, kuliah umum, atau webinar dengan topik spark, keuangan usaha, dan kebiasaan bertumbuh." },
  { icon: Handshake, title: "In-house training & kemitraan", text: "Pelatihan untuk tim kantor atau instansi, serta kemitraan program jangka panjang. Peserta bisa langsung praktik di aplikasi EClub." },
];

export default async function KolaborasiPage({ searchParams }: { searchParams: Promise<{ dari?: string }> }) {
  const { dari } = await searchParams;
  const wa = adminWa(await getSettings());
  const waText = encodeURIComponent("Halo EClub, saya ingin berdiskusi tentang kolaborasi / pelatihan bersama.");
  return (
    <>
      <p className="eyebrow">Kolaborasi</p>
      <h1 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-heading sm:text-4xl">Bertumbuh bersama: pelatihan & program kolaborasi EClub</h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">
        Untuk dosen, akademisi, kampus, komunitas, dan perusahaan. Materi disesuaikan dengan peserta, dan peserta bisa langsung mempraktikkannya di aplikasi EClub setelah acara.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {OFFERS.map((o) => (
          <div key={o.title} className="card p-6">
            <o.icon className="h-6 w-6 text-brand" />
            <p className="mt-3 font-bold text-heading">{o.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{o.text}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="text-xl font-bold text-heading">Ceritakan kebutuhan Anda</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">Isi form singkat ini. Tim EClub akan menghubungi Anda lewat WhatsApp dalam 1×24 jam kerja untuk berdiskusi.</p>
          <a href={`https://wa.me/${wa}?text=${waText}`} target="_blank" rel="noopener noreferrer" className="btn mt-5 border border-line bg-white text-heading hover:border-brand/40">
            <MessageCircle className="h-4 w-4 text-success" /> Atau chat admin di WhatsApp
          </a>
          <p className="mt-6 flex items-center gap-2 text-sm text-muted">
            <BookOpen className="h-4 w-4 text-brand" /> Materi mengikuti Sustainable Entrepreneur Framework EClub.
          </p>
        </div>
        <div className="card p-6 sm:p-7">
          <InquiryForm defaultKind="kampus" from={dari?.slice(0, 120)} />
        </div>
      </div>
    </>
  );
}
