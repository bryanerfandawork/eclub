export const dynamic = "force-dynamic";

import { AppShell } from "@/components/app-shell";
import { getProfile } from "@/lib/data";
import { getAccount, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { aiConfigured } from "@/lib/ai";
import { getMe } from "@/lib/me";
import { getTeamState } from "@/lib/team";
import { getChallengeLimits, getChallenges } from "@/lib/challenge-server";
import { isLite } from "@/lib/lite";
import { hasShop, isBusinessOwner, isShopOperator } from "@/lib/shop-server";
import { getVapidPublicKey } from "@/lib/push";
import { PushHeal } from "@/components/push-heal";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Kecepatan (13 Des): semua yang dibutuhkan menu diambil bersamaan dalam satu gelombang.
  const [profile, account, team, me, lite, shop, owner, shopOp, pushSkip, challenge, challengeLimits] = await Promise.all([
    getProfile(),
    getAccount(),
    getTeamState(),
    isDemoMode ? Promise.resolve(null) : getMe(),
    isLite(),
    hasShop(),
    isBusinessOwner(),
    isShopOperator(),
    cookies().then((c) => !!c.get("eclub_push_skip")),
    getChallenges(),
    getChallengeLimits(),
  ]);
  if (!isDemoMode) {
    const supabase = await createClient();
    const b = me?.row;
    const checkPush = !isAdmin(account.role) && !!b && !pushSkip;
    // Semua dijalankan bersamaan supaya halaman cepat terbuka.
    const [, push] = await Promise.all([
      // Catat "terakhir aktif" (dibatasi tiap 10 menit di database). Abaikan bila SQL 018 belum dijalankan.
      supabase.rpc("touch_last_seen").then(() => null, () => null),
      checkPush ? supabase.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", profile.id) : Promise.resolve(null),
    ]);
    // Data diri wajib (WA, tanggal lahir, domisili) sebelum memakai fitur apa pun. Admin dikecualikan.
    if (!isAdmin(account.role) && b && (!b.whatsapp || !b.birth_date || !b.regency)) redirect("/lengkapi");
    // Notifikasi HP wajib diaktifkan, kecuali perangkat tidak mendukung / izin diblokir (cookie dari halaman aktivasi).
    // Bukan redirect langsung: kalau HP sudah memberi izin, PushHeal menyambungkan ulang diam-diam dan tetap di halaman ini
    // (mis. setelah menyimpan perubahan catatan keuangan). Belum ada izin → halaman aktivasi, lalu kembali ke sini.
    if (push && !push.error && !push.count) return <PushHeal publicKey={await getVapidPublicKey()} />;
  }
  // Tampilan Sederhana untuk akun Gratis (lite). Trial Plus = plan "plus", jadi otomatis melihat tampilan lengkap.
  // Tur sambutan Salsa: otomatis sekali untuk akun baru (≤ 14 hari), bukan admin. Selalu bisa diputar ulang dari Pusat Informasi.
  const created = me?.user?.created_at;
  const tour = !isDemoMode && !isAdmin(account.role) && !!created && Date.now() - Date.parse(created) < 14 * 86_400_000;
  const biz = account.plan === "plus" || isAdmin(account.role) || shop || owner;
  return (
    <AppShell biz={biz} bizOp={shopOp} name={profile.full_name || "Sahabat EClub"} email={profile.email} demo={isDemoMode} plan={account.plan} tier={account.tier} tierMark={isDemoMode ? undefined : `${profile.id}|${account.tier}|${account.expiresAt ?? ""}|${account.proUntil ?? ""}`} admin={isAdmin(account.role)} ai={isDemoMode || aiConfigured()} team={team.ready} simple={team.simple} lite={lite} member={team.workspaces + team.invites > 0} unread={team.unread} teamNav={team.workspaces + team.invites > 0} tour={tour} focus={challenge.items.length ? { items: challenge.items, avatar: challenge.avatar, plus: account.plan === "plus" || isAdmin(account.role), maxDays: challengeLimits.days } : null}>
      {children}
    </AppShell>
  );
}
