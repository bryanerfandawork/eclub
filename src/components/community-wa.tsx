"use client";

import { useEffect, useState } from "react";
import { MessageCircle, X } from "lucide-react";

/**
 * Ajakan gabung WhatsApp Community "EClub Bertumbuh".
 * Link diatur di Admin > Paket > Pengaturan. dismissKey: bisa ditutup (disimpan di HP ini saja).
 */
export function CommunityWa({ url, variant = "card", dismissKey }: { url: string | null; variant?: "card" | "row" | "inline"; dismissKey?: string }) {
  const [hidden, setHidden] = useState(!!dismissKey);
  useEffect(() => {
    if (!dismissKey) return;
    try {
      setHidden(localStorage.getItem(dismissKey) === "1");
    } catch {
      setHidden(false);
    }
  }, [dismissKey]);
  if (!url || hidden) return null;
  const close = () => {
    setHidden(true);
    try {
      localStorage.setItem(dismissKey!, "1");
    } catch {}
  };

  if (variant === "inline")
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-success/40 bg-success/5 px-3 py-2 text-xs font-semibold text-success hover:bg-success/10">
        <MessageCircle className="h-4 w-4" /> Gabung grup WA EClub
      </a>
    );

  if (variant === "row")
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm hover:border-gold">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success/10 text-success">
          <MessageCircle className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-heading">Komunitas WhatsApp EClub</b>
          <span className="block text-xs text-muted">Tumbuh bareng teman yang sedang berjuang juga</span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-success">Gabung ›</span>
      </a>
    );

  return (
    <section className="relative rounded-2xl border border-success/30 bg-success/5 p-4 text-sm">
      {dismissKey && (
        <button type="button" onClick={close} className="absolute top-2 right-2 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-black/5" aria-label="Tutup">
          <X className="h-4 w-4" />
        </button>
      )}
      <p className="pr-8 font-bold text-heading">🤝 Bertumbuh lebih ringan kalau bareng-bareng</p>
      <p className="mt-1 text-muted">Gabung grup WhatsApp EClub: tiap Senin pasang niat, Jumat berbagi kemenangan kecil, dan saling menyemangati. Gratis.</p>
      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-success px-4 py-2.5 font-semibold text-white hover:brightness-110">
        <MessageCircle className="h-4 w-4" /> Gabung grup WhatsApp
      </a>
    </section>
  );
}
