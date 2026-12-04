import Link from "next/link";
import { Sparkles } from "lucide-react";
import { aiConfigured } from "@/lib/ai";
import type { ChatMode } from "@/lib/ai-actions";

/**
 * Tombol "Tanya AI" di fitur lain: membuka Asisten Pro AI dengan pertanyaan yang sudah terisi.
 * Hanya tampil bila fitur AI dinyalakan. Member non-Pro diarahkan ke penjelasan Pro AI.
 */
export function AskAi({ q, mode = "cerita", children, className = "", onDark = false }: { q: string; mode?: ChatMode; children: React.ReactNode; className?: string; onDark?: boolean }) {
  if (!aiConfigured()) return null;
  return (
    <Link
      href={`/asisten?mode=${mode}&q=${encodeURIComponent(q)}`}
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold text-white transition hover:brightness-110 ${onDark ? "bg-white/15 ring-1 ring-white/25" : "bg-gradient-to-r from-brand to-brand-soft shadow-soft"} ${className}`}
    >
      <Sparkles className="h-4 w-4 text-gold" /> {children}
    </Link>
  );
}
