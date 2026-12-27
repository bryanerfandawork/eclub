import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ConfirmHost } from "@/components/confirm";
import { Reader } from "@/components/quran/reader";
import { Toaster } from "@/components/toast";
import { quranOpen } from "@/lib/quran-server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Al-Qur'an", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#8b2220", width: "device-width", initialScale: 1, viewportFit: "cover" };

/**
 * Halaman baca Al-Qur'an, satu layar penuh. HTML-nya TIDAK BOLEH memuat data pribadi: halaman ini disimpan di HP
 * oleh public/sw.js supaya bisa dibuka tanpa internet. Catatan membaca diambil sesudah halaman hidup.
 */
export default async function QuranPage() {
  if (!(await quranOpen())) redirect("/amalan");
  return (
    <>
      <Suspense>
        <Reader />
      </Suspense>
      <Suspense>
        <Toaster />
      </Suspense>
      <ConfirmHost />
    </>
  );
}
