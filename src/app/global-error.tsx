"use client";

import "./globals.css";
import { AppCrash } from "@/components/app-crash";

/** Cadangan terakhir bila tata letak utama sendiri yang error. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="id">
      <body className="antialiased">
        <AppCrash error={error} />
      </body>
    </html>
  );
}
