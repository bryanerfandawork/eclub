import { HashOpen } from "@/components/hash-open";
import Link from "next/link";
import { getStartScreen } from "@/lib/game-server";
import { StartToggle } from "@/components/game/start-toggle";
import { ChevronRight, Crown, FileText, HelpCircle, LogOut, Mail, MessageCircle, ShieldCheck, Sparkles, Store } from "lucide-react";
import { MemberCard } from "@/components/member-card";
import { getMemberCard } from "@/lib/member";
import { aiConfigured } from "@/lib/ai";
import { PlanBadge } from "@/components/plan-badge";
import { SubCard } from "@/components/sub-card";
import { getSub } from "@/lib/sub-server";
import { WaGroupSlot } from "@/components/wa-group-slot";
import { SEBUTAN_MEMBER } from "@/lib/sebutan";
import { getAccount, getSettings, isAdmin, communityWaUrl, waInboxNumber, canUseWaAssistant } from "@/lib/plans";
import { WaInboxCard } from "@/components/wa-inbox-card";
import { signOut } from "@/app/actions/auth";
import { PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/data";
import { ProfileForm } from "./profile-form";
import { BioForm, type Bio } from "./bio-form";
import { WhatsAppForm, type WaSettings } from "./whatsapp-form";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getVapidPublicKey } from "@/lib/push";
import { PushToggle } from "@/components/push-toggle";
import { DriveShareAll } from "@/components/drive-share-all";
import { SalsaAvatar } from "@/components/help/salsa-avatar";
import { UsernameForm } from "@/components/team/forms";
import { getTeamState } from "@/lib/team";
import { getAvatarState } from "@/lib/avatar-server";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { APP_VERSION, releaseNotesVisible } from "@/lib/version";

export const metadata = { title: "Profil" };

export default async function ProfilePage() {
  const [profile, account, vapid, team, settings, card, av, startScr, sub] = await Promise.all([getProfile(), getAccount(), isDemoMode ? null : getVapidPublicKey(), getTeamState(), getSettings(), getMemberCard(), getAvatarState(), getStartScreen(), getSub()]);
  // Bantuan prioritas: member Plus bisa langsung chat admin lewat WhatsApp.
  const adminWa = String(settings.admin_whatsapp ?? "").replace(/[^\d]/g, "").replace(/^0/, "62");
  const supportHref = account.plan === "plus" && adminWa ? `https://wa.me/${adminWa}?text=${encodeURIComponent(`Halo Tim EClub, saya member ${account.tier === "pro" ? "Pro AI" : "Plus"} (${profile.email}). Saya butuh bantuan:`)}` : null;
  const ai = aiConfigured();
  let wa: WaSettings = { whatsapp: null, wa_opt_in: false, wa_daily: true };
  let bio: Bio = { birth_date: null, province: null, regency: null };
  if (!isDemoMode) {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("whatsapp, wa_opt_in, wa_daily").eq("id", profile.id).maybeSingle();
    if (data) wa = data as WaSettings;
    const { data: b } = await supabase.from("profiles").select("birth_date, province, regency").eq("id", profile.id).maybeSingle();
    if (b) bio = b as Bio;
    // Jenis kelamin (SQL 081). Sebelum SQL dijalankan kolomnya belum ada: pilihan disembunyikan.
    if (av.ready) bio.gender = av.gender;
  }
  const initials = (profile.full_name || "E")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <>
      <PageHeader eyebrow="Profil & Pengaturan" title="Profil saya" />
      <div className="grid gap-5 lg:grid-cols-3 lg:gap-6">
        <aside className="card h-fit p-6 text-center">
          {/* Teman Tumbuh (avatar, SQL 081) menggantikan inisial. */}
          <Link href="/avatar" className="group mx-auto block w-fit" aria-label={`Ubah avatar ${av.avatar.name}`}>
            <span className="mx-auto grid h-24 w-24 place-items-center overflow-hidden rounded-full bg-gold-soft" title={initials}>
              <TemanTumbuh a={av.avatar} mood="ceria" size={84} still className="mt-4" />
            </span>
            <span className="mt-1 block text-xs font-semibold text-brand group-hover:underline">Ubah avatar ({av.avatar.name})</span>
          </Link>
          <p className="mt-4 text-lg font-bold text-heading">{profile.full_name || "Sahabat EClub"}</p>
          <p className="mt-0.5 flex items-center justify-center gap-1.5 text-sm text-muted">
            <Mail className="h-3.5 w-3.5" /> {profile.email}
          </p>
          {profile.segment && (
            <span className="mt-3 inline-block rounded-full bg-paper px-3 py-1 text-xs font-semibold text-heading">{profile.segment}</span>
          )}
          <div className="mt-4 flex justify-center">
            <PlanBadge plan={account.tier} />
          </div>
          {account.plan === "plus" && <p className="mt-1.5 text-xs font-semibold text-muted">🌱 Member {SEBUTAN_MEMBER}</p>}
          <div className="mt-5 space-y-2 border-t border-line pt-4">
            <SubCard sub={sub} ai={ai} compact />
            <Link href="/paket" className="btn-ghost w-full">
              <Crown className="h-4 w-4 text-gold" /> {account.plan === "plus" ? "Lihat semua paket" : ai ? "Upgrade paket" : "Upgrade ke Plus"}
            </Link>
            {ai && account.tier !== "pro" && !isAdmin(account.role) && (account.plan === "free" ? !sub.ended : sub.trial) && (
              <Link href={account.tier === "plus" ? "/beli/pro" : "/paket#pro-ai"} className="btn w-full bg-gradient-to-r from-brand-deep to-brand text-white hover:brightness-110">
                <Sparkles className="h-4 w-4 text-gold" /> {account.tier === "plus" ? "Naik ke Pro AI" : "Kenalan dengan Pro AI"}
              </Link>
            )}
            {account.tier === "pro" && (
              <Link href="/asisten" className="btn-ghost w-full">
                <Sparkles className="h-4 w-4 text-gold" /> Buka Asisten Pro AI
              </Link>
            )}
            <WaGroupSlot kind="member" />
            {communityWaUrl(settings) && (
              <a href={communityWaUrl(settings)!} target="_blank" rel="noopener noreferrer" className="btn-ghost w-full">
                <MessageCircle className="h-4 w-4 text-success" /> Gabung grup WhatsApp EClub
              </a>
            )}
            {supportHref && (
              <a href={supportHref} target="_blank" rel="noopener noreferrer" className="btn-ghost w-full">
                <MessageCircle className="h-4 w-4 text-success" /> Bantuan prioritas (WhatsApp)
              </a>
            )}
            {isAdmin(account.role) && (
              <Link href="/admin" className="btn-ghost w-full">
                <ShieldCheck className="h-4 w-4 text-brand" /> Panel Admin
              </Link>
            )}
          </div>
          <form action={signOut} className="mt-2">
            <button className="btn-ghost w-full">
              <LogOut className="h-4 w-4" /> Keluar
            </button>
          </form>
        </aside>
        <div className="lg:col-span-2">
          {/* Pusat Informasi (Ridha, 11 Des): bantuan ada di Profil, dikenalkan di akhir tur sambutan. */}
          <Link href="/pusat-informasi" className="mb-5 flex items-center gap-4 rounded-3xl bg-gradient-to-r from-brand-deep to-brand p-5 text-white shadow-soft transition hover:brightness-110">
            <SalsaAvatar size={48} />
            <span className="min-w-0 flex-1">
              <b className="block">Pusat Informasi</b>
              <span className="block text-sm text-white/75">Panduan singkat tiap fitur, tanya Salsa, atau chat admin. Putar ulang tur juga di sini.</span>
            </span>
            <HelpCircle className="h-6 w-6 shrink-0 text-gold" />
          </Link>
          {/* Catatan pembaruan / versi (19 Des 2026). Member hanya melihat bila dinyalakan di Admin > Paket (21 Des 2026). */}
          {releaseNotesVisible(settings, isAdmin(account.role)) && (
          <Link href="/pembaruan" className="card mb-5 flex items-center gap-4 p-4 transition hover:border-gold">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-xl">✨</span>
            <span className="min-w-0 flex-1">
              <b className="block text-heading">Apa yang baru</b>
              <span className="block text-sm text-muted">Versi {APP_VERSION} · lihat fitur & perbaikan terbaru.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
          )}
          {/* Backup & Restore ke Google Drive (21 Des 2026, SQL 108). */}
          <Link href="/backup" className="card mb-5 flex items-center gap-4 p-4 transition hover:border-gold">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-xl">☁️</span>
            <span className="min-w-0 flex-1">
              <b className="block text-heading">Backup & Restore</b>
              <span className="block text-sm text-muted">Simpan semua data sebagai Excel rapi di Google Drive Anda, dan pulihkan kapan saja.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
          {/* Perbarui perjalanan (pindahan dari Home, 13 Des 2026). */}
          <Link href="/journey" className="card mb-5 flex items-center gap-4 p-5 transition hover:border-gold">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">🧭</span>
            <span className="min-w-0 flex-1">
              <b className="block text-heading">Perbarui perjalanan Anda</b>
              <span className="mt-0.5 block text-sm text-muted">Hidup berubah? Perbarui mimpi, posisi, penghasilan, potensi & rencana per langkah. Yang mulai usang ditandai.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
          {card.ready && (
            <Link href="/kartu" className="mb-5 block transition hover:opacity-95">
              <MemberCard no={card.no} name={card.name} tier={card.tier} since={card.since} avatar={card.avatar} compact />
              <p className="mt-2 text-center text-xs font-semibold text-brand">Buka kartu & QR member →</p>
            </Link>
          )}
          <PushToggle publicKey={vapid} />
          {/* Nyala atau mati per jenis (27 Des 2026, SQL 150). */}
          <Link href="/profile/notifikasi" className="card mt-3 flex items-center gap-4 p-4 transition hover:border-gold">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-xl">🔔</span>
            <span className="min-w-0 flex-1">
              <b className="block text-heading">Pilih notifikasi</b>
              <span className="block text-sm text-muted">Nyalakan yang perlu, matikan yang mengganggu.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
          {startScr.ready && startScr.allowed && <StartToggle on={startScr.on} />}
          {/* Pengaturan jarang diubah: dilipat, ditekan baru terbuka (13 Des 2026, Ridha). Link #id tetap membuka lipatannya (HashOpen). */}
          <HashOpen />
          <details className="group mt-5 rounded-3xl border border-line bg-card">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-5 font-bold text-heading">
              <span className="text-xl">👤</span>
              <span className="min-w-0 flex-1">Data diri & arti sukses<span className="block text-xs font-normal text-muted">Nama, username, tanggal lahir, domisili, jenis kelamin</span></span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-90" />
            </summary>
            <div className="px-3 pb-3 lg:px-4">
              <ProfileForm profile={profile} />
              {team.ready && <UsernameForm current={team.username} />}
              <BioForm bio={bio} />
            </div>
          </details>
          <details className="group mt-5 rounded-3xl border border-line bg-card">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-5 font-bold text-heading">
              <span className="text-xl">💬</span>
              <span className="min-w-0 flex-1">WhatsApp & Google Drive<span className="block text-xs font-normal text-muted">Pengingat WhatsApp, Asisten WA, folder bukti di Drive</span></span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-90" />
            </summary>
            <div className="space-y-5 px-3 pb-3 lg:px-4">
              <WhatsAppForm s={wa} />
              <WaInboxCard number={waInboxNumber(settings)} allowed={await canUseWaAssistant()} />
              <DriveShareAll />
            </div>
          </details>
          <details className="group mt-5 rounded-3xl border border-line bg-card">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-5 font-bold text-heading">
              <span className="text-xl">🧰</span>
              <span className="min-w-0 flex-1">Fitur lain di Profil<span className="block text-xs font-normal text-muted">Bisnisku (kasir, stok, etalase) dan CV Saya</span></span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-90" />
            </summary>
            <div className="px-3 pb-0 lg:px-4">
          <Link href="/bisnis" className="card mb-5 flex items-center gap-4 p-5 transition hover:border-gold">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand">
              <Store className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-bold text-heading">
                Bisnisku · Kasir, stok & etalase
                {account.plan !== "plus" && !isAdmin(account.role) && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-brand">PLUS</span>}
              </span>
              <span className="mt-0.5 block text-sm text-muted">Kasir dengan scan Kartu Member, stok & modal, pelanggan, etalase online, dan laporan laba. Semua otomatis masuk Keuangan.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
          <Link href="/profile/cv" className="card mb-5 flex items-center gap-4 p-5 transition hover:border-gold">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand">
              <FileText className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-bold text-heading">
                CV Saya
                {account.plan !== "plus" && !isAdmin(account.role) && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-brand">PLUS</span>}
              </span>
              <span className="mt-0.5 block text-sm text-muted">Pengalaman, project, kelas & sertifikat Anda di EClub tersusun jadi CV standar perusahaan. Anda yang memilih isinya.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
          <Link href="/profile/slip-gaji" className="card mb-5 flex items-center gap-4 p-5 transition hover:border-gold">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-brand">
              <FileText className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-bold text-heading">Slip gaji saya</span>
              <span className="mt-0.5 block text-sm text-muted">Slip dari tempat Anda bekerja yang memakai EClub, bisa diunduh PDF. Gratis untuk semua.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
            </div>
          </details>
        </div>
      </div>
    </>
  );
}
