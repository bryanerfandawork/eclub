import Link from "next/link";
import { SignUpForm } from "./form";
import { GoogleButton } from "@/components/google-button";
import { googleLoginEnabled } from "@/lib/google-auth";

export const metadata = { title: "Daftar" };

export default async function SignUpPage() {
  const google = await googleLoginEnabled();
  return (
    <div className="animate-rise">
      <h1 className="text-[28px] font-bold tracking-tight text-heading">Mulai perjalanan Anda</h1>
      <p className="mt-1.5 mb-8 text-muted">Gratis. Hanya butuh satu menit.</p>
      {google && <GoogleButton label="Daftar dengan Google" path="/daftar" />}
      <SignUpForm />
      <p className="mt-6 text-center text-sm text-muted">
        Sudah punya akun?{" "}
        <Link href="/masuk" className="font-semibold text-heading hover:underline">
          Masuk
        </Link>
      </p>
    </div>
  );
}
