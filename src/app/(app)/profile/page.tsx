import { Part } from "@/components/part";
import Link from "next/link";
import { getStartScreen } from "@/lib/game-server";
import { StartToggle } from "@/components/game/start-toggle";
import { ChevronRight, Crown, HelpCircle, LogOut, Mail } from "lucide-react";
import { AffiliateCard } from "@/components/affiliate-card";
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
import { MenuRow, PageHeader } from "@/components/ui";
import { getProfile } from "@/lib/data";
import { ProfileForm } from "./profile-form";
import { BioForm, type Bio } from "./bio-form";
import { WaVerify } from "@/components/wa-verify";
import { unverifiedWa } from "@/lib/wa-verify";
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
  let checkWa: string | null = null;
  let bio: Bio = { birth_date: null, province: null, regency: null };
  if (!isDemoMode) {
    const supabase = await createClient();
    const [{ data }, unverified, { data: b }] = await Promise.all([
      supabase.from("profiles").select("whatsapp, wa_opt_in, wa_daily").eq("id", profile.id).maybeSingle(),
      unverifiedWa(supabase, profile.id),
      supabase.from("profiles").select("birth_date, province, regency").eq("id", profile.id).maybeSingle(),
    ]);
    if (data) wa = data as WaSettings;
    checkWa = unverified;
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
  const locked = account.plan !== "plus" && !isAdmin(account.role) ? "PLUS" : undefined;
  return (
    <>
      <PageHeader title="Profil saya" />
      <div className="grid gap-5 lg:grid-cols-3 lg:gap-6">
        <aside className="card h-fit p-5 text-center">
          {/* Teman Tumbuh (avatar, SQL 081) menggantikan inisial. */}
          <Link href="/avatar" className="group mx-auto block w-fit" aria-label={`Ubah avatar ${av.avatar.name}`}>
            <span className="mx-auto grid h-24 w-24 place-items-center overflow-hidden rounded-full bg-gold-soft" title={initials}>
              <TemanTumbuh a={av.avatar} mood="ceria" size={84} still className="mt-4" />
            </span>
            <span className="mt-1 block text-xs font-semibold text-brand group-hover:underline">Ubah avatar ({av.avatar.name})</span>
          </Link>
          <p className="mt-4 text-lg font-bold text-heading">{profile.full_name || "Profil saya"}</p>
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
          <div className="mt-5 space-y-2 empty:hidden">
            <SubCard sub={sub} ai={ai} compact />
            {account.plan !== "plus" && (
              <Link href="/paket" className="btn-gold w-full">
                <Crown className="h-4 w-4" /> {ai ? "Upgrade paket" : "Upgrade ke Plus"}
              </Link>
            )}
          </div>
        </aside>
        <div className="lg:col-span-2">
          {card.ready && (
            <Link href="/kartu" className="mb-5 block transition hover:opacity-95">
              <MemberCard no={card.no} name={card.name} tier={card.tier} since={card.since} avatar={card.avatar} compact />
              <p className="mt-2 text-center text-xs font-semibold text-brand">Buka QR member →</p>
            </Link>
          )}
          {/* Satu daftar pendek per kelompok (27 Des 2026, Ridha): ikon + nama, tanpa kalimat penjelasan. Menu baru: tambah satu MenuRow. */}
          <section className="card divide-y divide-line overflow-hidden" aria-label="Milik saya">
            <MenuRow href="/bisnis" emoji="🏪" title="Bisnisku" badge={locked} />
            <MenuRow href="/profile/cv" emoji="📄" title="CV Saya" badge={locked} />
            <MenuRow href="/profile/slip-gaji" emoji="💵" title="Slip gaji saya" />
            <MenuRow href="/journey" emoji="🧭" title="Perbarui perjalanan" />
            {account.plan === "plus" && <MenuRow href="/paket" emoji="👑" title="Lihat semua paket" />}
            {ai && account.tier !== "pro" && !isAdmin(account.role) && (account.plan === "free" ? !sub.ended : sub.trial) && (
              <MenuRow href={account.tier === "plus" ? "/beli/pro" : "/paket#pro-ai"} emoji="✨" title={account.tier === "plus" ? "Naik ke Pro AI" : "Kenalan dengan Pro AI"} />
            )}
            {account.tier === "pro" && <MenuRow href="/asisten" emoji="✨" title="Asisten Pro AI" />}
          </section>

          <div className="mt-5"><Part quiet><AffiliateCard /></Part></div>

          <h2 className="mt-6 mb-2 px-1 text-sm font-bold text-muted">Pengaturan</h2>
          <section className="card divide-y divide-line overflow-hidden" aria-label="Pengaturan">
          <details className="group">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-4 py-3 text-[15px] font-semibold text-heading [&::-webkit-details-marker]:hidden">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-soft text-lg" aria-hidden>👤</span>
              <span className="min-w-0 flex-1">Data diri</span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-90" />
            </summary>
            <div className="px-3 pb-3 lg:px-4">
              <ProfileForm profile={profile} />
              {team.ready && <UsernameForm current={team.username} />}
              <BioForm bio={bio} />
            </div>
          </details>
          {/* Nyala atau mati per jenis (27 Des 2026, SQL 150). */}
          <MenuRow href="/profile/notifikasi" emoji="🔔" title="Pilih notifikasi" />
          <details className="group" open={!!checkWa || undefined}>
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-4 py-3 text-[15px] font-semibold text-heading [&::-webkit-details-marker]:hidden">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-soft text-lg" aria-hidden>💬</span>
              <span className="min-w-0 flex-1">WhatsApp & Google Drive</span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-90" />
            </summary>
            <div className="space-y-5 px-3 pb-3 lg:px-4">
              {checkWa && <WaVerify wa={checkWa} className="card mt-5 p-5 lg:p-7" />}
              <WhatsAppForm s={wa} />
              <WaInboxCard number={waInboxNumber(settings)} allowed={await canUseWaAssistant()} />
              <DriveShareAll />
            </div>
          </details>
          <MenuRow href="/backup" emoji="☁️" title="Backup & Restore" />
          </section>
          <div className="mt-4">
            <PushToggle publicKey={vapid} />
          </div>
          {startScr.ready && startScr.allowed && <StartToggle on={startScr.on} />}

          <h2 className="mt-6 mb-2 px-1 text-sm font-bold text-muted">Bantuan & komunitas</h2>
          {/* Pusat Informasi (Ridha, 11 Des): bantuan ada di Profil, dikenalkan di akhir tur sambutan. */}
          <Link href="/pusat-informasi" className="mb-3 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-brand-deep to-brand px-4 py-3 text-white shadow-soft transition hover:brightness-110">
            <SalsaAvatar size={40} />
            <b className="min-w-0 flex-1">Pusat Informasi</b>
            <HelpCircle className="h-6 w-6 shrink-0 text-gold" />
          </Link>
          <Part quiet><WaGroupSlot kind="member" className="mb-3" /></Part>
          <section className="card divide-y divide-line overflow-hidden" aria-label="Bantuan">
            {communityWaUrl(settings) && <MenuRow href={communityWaUrl(settings)!} external emoji="🟢" title="Grup WhatsApp EClub" />}
            {supportHref && <MenuRow href={supportHref} external emoji="💚" title="Bantuan prioritas" />}
            {/* Catatan versi: member hanya melihat bila dinyalakan di Admin > Paket (21 Des 2026). */}
            {releaseNotesVisible(settings, isAdmin(account.role)) && <MenuRow href="/pembaruan" emoji="🆕" title="Apa yang baru" note={`Versi ${APP_VERSION}`} />}
            {isAdmin(account.role) && <MenuRow href="/admin" emoji="🛡️" title="Panel Admin" />}
            <form action={signOut}>
              <button className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-semibold text-danger hover:bg-paper">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-danger/10"><LogOut className="h-4 w-4" /></span> Keluar
              </button>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
