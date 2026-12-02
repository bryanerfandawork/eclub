import Link from "next/link";
import { SignInForm } from "./form";
import { GoogleButton } from "@/components/google-button";
import { googleLoginEnabled } from "@/lib/google-auth";

export const metadata = { title: "Masuk" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; info?: string }> }) {
  const { error, info } = await searchParams;
  const google = await googleLoginEnabled();
  return (
    <div className="animate-rise">
      <h1 className="text-[28px] font-bold tracking-tight text-heading">Selamat datang kembali</h1>
      <p className="mt-1.5 mb-8 text-muted">Masuk untuk melanjutkan perjalanan Anda.</p>
      {info === "terverifikasi" && (
        <div className="mb-6 rounded-2xl border border-gold/40 bg-gold-soft p-4 text-sm leading-relaxed text-heading">
          <b>✅ Email Anda sudah terverifikasi.</b> Silakan masuk dengan email dan kata sandi yang tadi Anda daftarkan.
        </div>
      )}
      {google && <GoogleButton />}
      <SignInForm initialError={error === "google" ? "Masuk dengan Google belum berhasil. Coba lagi, atau masuk dengan email dan kata sandi." : error ? "Tautan konfirmasi sudah kedaluwarsa atau sudah pernah dipakai. Coba masuk dengan email dan kata sandi Anda. Jika belum bisa, daftar ulang untuk mendapat tautan baru." : undefined} />
      <p className="mt-6 text-center text-sm text-muted">
        Belum punya akun?{" "}
        <Link href="/daftar" className="font-semibold text-heading hover:underline">
          Daftar gratis
        </Link>
      </p>
    </div>
  );
}
