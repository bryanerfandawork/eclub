"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export function BackButton({ label = "Kembali" }: { label?: string }) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.back()} className="btn-ghost">
      <ArrowLeft className="h-4 w-4" /> {label}
    </button>
  );
}
