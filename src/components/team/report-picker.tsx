"use client";

import { useState } from "react";
import { FileDown, Presentation, Eye } from "lucide-react";

/** Pilih isi laporan lalu unduh PDF / PowerPoint. Periode dipilih di halaman (server). */
export function ReportPicker({ ws, query, parts, hidden }: { ws: string; query: string; parts: { key: string; label: string; count: number | null }[]; hidden: string[] }) {
  const [off, setOff] = useState<string[]>(hidden);
  const [busy, setBusy] = useState<string | null>(null);
  const url = (f: string, extra = "") => `/api/tim/${ws}/laporan?${query}&f=${f}${off.length ? `&tanpa=${off.join(",")}` : ""}${extra}`;
  const go = (f: string) => {
    setBusy(f);
    setTimeout(() => setBusy(null), 6000);
  };
  return (
    <div>
      <p className="text-sm font-semibold text-heading">Isi laporan</p>
      <p className="text-xs text-muted">Hilangkan centang bila bagian itu tidak perlu ikut.</p>
      <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {parts.map((p) => {
          const on = !off.includes(p.key);
          return (
            <label key={p.key} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${on ? "border-brand/30 bg-white" : "border-line bg-paper text-muted"}`}>
              <input type="checkbox" checked={on} onChange={() => setOff((o) => (on ? [...o, p.key] : o.filter((k) => k !== p.key)))} className="accent-[#8b2220]" />
              <span className="flex-1">{p.label}</span>
              {p.count !== null && <span className="text-xs text-muted">{p.count}</span>}
            </label>
          );
        })}
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <a href={url("pdf")} onClick={() => go("pdf")} className={`btn-primary justify-center ${busy === "pdf" ? "animate-pulse opacity-70" : ""}`}>
          <FileDown className="h-4 w-4" /> {busy === "pdf" ? "Menyiapkan…" : "Unduh PDF"}
        </a>
        <a href={url("pptx")} onClick={() => go("pptx")} className={`btn-gold justify-center ${busy === "pptx" ? "animate-pulse opacity-70" : ""}`}>
          <Presentation className="h-4 w-4" /> {busy === "pptx" ? "Menyiapkan…" : "Unduh PowerPoint"}
        </a>
        <a href={url("pdf", "&lihat=1")} target="_blank" rel="noopener" className="btn-ghost justify-center">
          <Eye className="h-4 w-4" /> Lihat dulu
        </a>
      </div>
    </div>
  );
}
