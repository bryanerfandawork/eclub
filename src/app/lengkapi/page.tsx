import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/data";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./form";
import { VerifiedNotice } from "./verified-notice";
import { WaVerify } from "@/components/wa-verify";
import { unverifiedWa } from "@/lib/wa-verify";
import { Logo } from "@/components/logo";
import { signOut } from "@/app/actions/auth";
import { safePath } from "@/lib/safe-path";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lengkapi data diri" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ verified?: string; app?: string; kode?: string; next?: string }> }) {
  const sp = await searchParams;
  const profile = await getProfile();
  const saved = (await cookies()).get("eclub_next")?.value;
  const next = safePath(sp.next ?? saved);
  let init = { username: "", whatsapp: "", birth_date: "", province: "", regency: "" };
  if (!isDemoMode) {
    const supabase = await createClient();
    // Baru mengisi nomor: isi kode dari WhatsApp dulu. Boleh dilewati, bisa dilanjutkan di Profil.
    const wa = sp.kode ? await unverifiedWa(supabase, profile.id) : null;
    if (wa)
      return (
        <div className="min-h-dvh bg-paper px-5 py-8 lg:py-14">
          <div className="mx-auto max-w-lg">
            <Logo />
            <p className="eyebrow mt-8">Satu langkah lagi</p>
            <h1 className="mt-2 text-2xl font-bold text-heading">Pastikan nomornya benar</h1>
            <WaVerify wa={wa} next={next} className="card mt-6 p-5 lg:p-7" />
            <div className="mt-5 flex items-center justify-between text-sm">
              <a href="/profile#whatsapp" className="font-semibold text-brand">Ganti nomor</a>
              <a href={next} className="font-semibold text-muted">Nanti saja</a>
            </div>
          </div>
        </div>
      );
    const { data } = await supabase
      .from("profiles")
      .select("username, whatsapp, birth_date, province, regency")
      .eq("id", profile.id)
      .maybeSingle();
    if (data) {
      if (data.whatsapp && data.birth_date && data.regency) redirect(next);
      init = {
        username: data.username ?? "",
        whatsapp: data.whatsapp ?? "",
        birth_date: data.birth_date ?? "",
        province: data.province ?? "",
        regency: data.regency ?? "",
      };
    }
  }
  const firstName = (profile.full_name || "").split(" ")[0];
  return (
    <div className="min-h-dvh bg-paper px-5 py-8 lg:py-14">
      <div className="mx-auto max-w-lg">
        <Logo />
        {sp.verified && <VerifiedNotice fromApp={sp.app === "1"} />}
        <div className="mt-8" />
        <p className="eyebrow">
          Data diri singkat
        </p>
        <h1 className="mt-2 text-2xl font-bold text-heading lg:text-3xl">
          Selamat datang{firstName ? `, ${firstName}` : ""}! 👋
        </h1>
        <p className="mt-2 leading-relaxed text-muted">
          Dalam persiapan menyusun masa depan Anda, silakan isi data di bawah
          ini.
        </p>
        <OnboardingForm init={init} next={next} />
        <form action={signOut} className="mt-4 text-center">
          <button className="text-xs text-muted hover:text-brand">Bukan akun Anda? Keluar</button>
        </form>
      </div>
    </div>
  );
}
