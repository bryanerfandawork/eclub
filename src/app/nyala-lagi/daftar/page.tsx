import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/logo";
import { BONUS_NAME, eventTier, offerNow, pickOffer } from "@/lib/event-offer";
import { getEventOffers } from "@/lib/event-offer-server";
import { getMe } from "@/lib/me";
import { getAccount, isAdmin } from "@/lib/plans";
import { getEvents } from "@/lib/schedule";
import { isDemoMode } from "@/lib/supabase/config";
import { TierForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Daftar Nyala Lagi", robots: { index: false } };

/** Pilih paket lalu bayar. Tamu membuat akun dulu dan kembali ke sini dengan paket yang sama. */
export default async function DaftarPage({ searchParams }: { searchParams: Promise<{ paket?: string; jadwal?: string }> }) {
  const sp = await searchParams;
  const tier = eventTier(sp.paket);
  const jadwal = /^[\w-]{1,40}$/.test(sp.jadwal ?? "") ? sp.jadwal : undefined;
  const here = encodeURIComponent(`/nyala-lagi/daftar?paket=${tier}${jadwal ? `&jadwal=${jadwal}` : ""}`);
  const me = isDemoMode ? null : await getMe();
  if (me && !me.user) redirect(`/daftar?next=${here}`);
  const acc = await getAccount();
  // Data diri diminta sebelum membayar, supaya halaman pesanan tidak memindahkan pembeli ke tempat lain.
  const b = me?.row;
  if (b && !isAdmin(acc.role) && (!b.whatsapp || !b.birth_date || !b.regency)) redirect(`/lengkapi?next=${here}`);
  const [list, mine] = await Promise.all([getEventOffers("nyala-lagi"), getEvents()]);
  const e = pickOffer(list, jadwal);
  const o = e ? offerNow(e) : null;
  const registered = !!mine?.find((x) => x.id === e?.id)?.registered;
  const plus = acc.plan === "plus";

  return (
    <main className="mx-auto max-w-lg px-5 py-8 lg:py-14">
      <div className="flex items-center justify-between">
        <Link href="/nyala-lagi"><Logo /></Link>
        <Link href="/nyala-lagi" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading"><ArrowLeft className="h-4 w-4" /> Isi acara</Link>
      </div>
      {list.length > 1 && (
        <nav aria-label="Pilih tanggal" className="mt-8">
          <p className="font-semibold text-heading">Pilih tanggal</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {list.map((x) => (
              <Link key={x.id} href={`/nyala-lagi/daftar?paket=${tier}&jadwal=${x.id}`} aria-current={x.id === e?.id || undefined} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${x.id === e?.id ? "border-brand bg-brand text-white" : "border-line bg-white text-heading"}`}>
                {new Date(x.starts_at).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "long", timeZone: "Asia/Jakarta" })}{offerNow(x).full ? " · penuh" : ""}
              </Link>
            ))}
          </div>
        </nav>
      )}
      {registered ? (
        <div className="card mt-8 p-6">
          <h1 className="text-2xl font-bold text-heading">Anda sudah terdaftar</h1>
          <p className="mt-2 leading-relaxed text-muted">Link Zoom, rekaman, dan sertifikat ada di halaman Event.</p>
          <Link href="/event" className="btn-primary mt-5 w-full py-3">Buka halaman Event</Link>
        </div>
      ) : !e || !o || o.ended || o.full ? (
        <div className="card mt-8 p-6">
          <h1 className="text-2xl font-bold text-heading">{o?.full ? "Kursi sudah penuh" : "Jadwal berikutnya segera dibuka"}</h1>
          <Link href="/acara" className="btn-ghost mt-5 w-full py-3">Lihat event lain</Link>
        </div>
      ) : (
        <>
          <h1 className="mt-8 text-2xl font-bold tracking-tight text-heading">Pilih paket, lalu bayar</h1>
          <p className="mt-2 text-muted">
            Nyala Lagi, {new Date(e.starts_at).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB
          </p>
          <TierForm key={e.id} id={e.id} initial={tier === "guided" && (o.guidedFull || !e.guided_price) ? "solo" : tier} solo={plus ? e.plus_price : o.price} guided={o.guidedFull ? null : e.guided_price} plus={plus} full={o.price} bonus={{
            solo: e.bonus_solo ? `Bonus ${BONUS_NAME[e.bonus_solo]}${e.bonus_days ? `, terbuka sesudah Anda mengisi EClub di ${e.bonus_days} hari berbeda setelah pelatihan` : ""}.${plus ? " Masa aktif Anda ditambah." : ""}` : "",
            guided: e.bonus_guided ? `Bonus ${BONUS_NAME[e.bonus_guided]}, ${e.bonus_guided === "plus" && e.bonus_days ? `terbuka sesudah Anda mengisi EClub di ${e.bonus_days} hari berbeda setelah pelatihan` : "bisa langsung diaktifkan"}.${plus ? " Sisa masa aktif Anda tidak hangus." : ""}` : "",
            mentoring: !!e.guided_mentoring,
          }} />
        </>
      )}
    </main>
  );
}
