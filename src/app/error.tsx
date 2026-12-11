"use client";

import { AppCrash } from "@/components/app-crash";

/** Semua halaman: ganti layar putih "Application error" dengan pesan ramah + Muat ulang. */
export default function RootError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <AppCrash {...props} />;
}
