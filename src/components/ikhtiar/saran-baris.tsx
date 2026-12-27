"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

const KEY = "eclub_hajat_skip";
const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
};

/** Ajakan satu baris yang bisa ditutup. Yang sudah ditutup tidak muncul lagi di HP ini. */
export function SaranBaris({ id, emoji, title, sub, href }: { id: string; emoji: string; title: string; sub: string; href: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!read().includes(id)), [id]);
  if (!show) return null;
  return (
    <div className="flex items-center pr-1">
      <Link href={href} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-soft text-lg">{emoji}</span>
        <span className="min-w-0 flex-1">
          <b className="line-clamp-1 text-sm text-heading">{title}</b>
          <span className="line-clamp-1 text-xs text-muted">{sub}</span>
        </span>
        <span className="shrink-0 text-sm font-bold text-brand">Lihat</span>
      </Link>
      <button
        type="button"
        data-no-busy
        aria-label="Tidak dulu"
        onClick={() => {
          try {
            localStorage.setItem(KEY, JSON.stringify([...read(), id].slice(-60)));
          } catch {}
          setShow(false);
        }}
        className="grid h-11 w-10 shrink-0 place-items-center text-muted"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
