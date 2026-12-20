"use client";

import { useEffect, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { CheckCircle2, MailCheck } from "lucide-react";
import { signUp } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { Turnstile } from "@/components/turnstile";
import { PasswordInput } from "@/components/password-input";

export function SignUpForm() {
  const [state, action] = useActionState(signUp, undefined);
  if (state?.message) return <CheckEmail message={state.message} />;
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="full_name">Nama lengkap</label>
        <input id="full_name" name="full_name" autoComplete="name" className="input" placeholder="Nama Anda" required />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" className="input" placeholder="nama@email.com" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Kata sandi</label>
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} className="input" placeholder="Minimal 8 karakter" required />
      </div>
      <Turnstile resetOn={state} />
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full py-3" pendingText="Mendaftar…">Buat akun</SubmitButton>
      <p className="text-center text-xs leading-relaxed text-muted">
        Dengan mendaftar, Anda menyetujui{" "}
        <a href="/syarat-ketentuan" target="_blank" className="font-semibold text-heading hover:underline">Syarat & Ketentuan</a> dan{" "}
        <a href="/kebijakan-privasi" target="_blank" className="font-semibold text-heading hover:underline">Kebijakan Privasi</a> EClub.
      </p>
    </form>
  );
}

/**
 * Setelah daftar: tunggu verifikasi email. Di Android, Gmail membuka tautan di jendela Chrome kecil
 * yang berbagi login dengan Chrome, jadi tab ini bisa tahu kalau email sudah diverifikasi lalu ikut lanjut.
 */
function CheckEmail({ message }: { message: string }) {
  const [verified, setVerified] = useState(false);
  useEffect(() => {
    let stop = false;
    const check = async () => {
      if (stop || document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/auth/status", { cache: "no-store" });
        const j = (await r.json()) as { signedIn?: boolean };
        if (j.signedIn && !stop) {
          stop = true;
          setVerified(true);
          setTimeout(() => location.assign("/lengkapi"), 1500);
        }
      } catch {}
    };
    const t = setInterval(check, 4000);
    document.addEventListener("visibilitychange", check);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  if (verified)
    return (
      <div className="card p-6 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gold-soft text-success">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <p className="mt-4 font-bold text-heading">Email terverifikasi, akun Anda sudah aktif!</p>
        <p className="mt-1 text-sm text-muted">Melanjutkan di halaman ini…</p>
      </div>
    );

  return (
    <div className="card p-6 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gold-soft text-gold">
        <MailCheck className="h-6 w-6" />
      </div>
      <p className="mt-4 text-sm leading-relaxed text-ink">{message}</p>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Setelah tautan diklik, halaman ini akan lanjut sendiri. Jika tautan terbuka di jendela lain, cukup lanjutkan di salah satunya saja. Tidak menemukan email? Cek folder Spam atau Promosi.
      </p>
    </div>
  );
}
