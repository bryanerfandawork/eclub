import Link from "next/link";
import { Logo } from "@/components/logo";

/** Halaman penjualan: tanpa menu, supaya perhatian pembaca tetap di satu tombol. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-paper">
      {children}
      <footer className="border-t border-line bg-white px-5 pt-8 pb-28 text-center text-sm text-muted lg:pb-8">
        <Link href="/" className="inline-block"><Logo /></Link>
        <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2">
          <Link href="/kebijakan-pengembalian" className="hover:text-brand">Pengembalian Dana</Link>
          <Link href="/syarat-ketentuan" className="hover:text-brand">Syarat & Ketentuan</Link>
          <Link href="/kebijakan-privasi" className="hover:text-brand">Kebijakan Privasi</Link>
          <Link href="/kontak" className="hover:text-brand">Kontak</Link>
        </div>
        <p className="mt-3">© {new Date().getFullYear()} EClub Indonesia</p>
      </footer>
    </div>
  );
}
