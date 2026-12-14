"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { HelpCircle, X } from "lucide-react";

export type AdventureTab = { key: string; label: string; emoji: string; help: string; content: ReactNode; alias?: string[] };

/**
 * Lencana, Musim, Tantangan Tahunan & Kartu Pekan dalam satu kotak bertab (Ridha, 14 Des 2026):
 * halaman tidak terlalu panjang, dan setiap tab punya tanda tanya yang menjelaskan "ini apa, untuk apa".
 * Link #lencana / #musim / #tahunan / #pekan langsung membuka tab yang sesuai.
 */
export function AdventureTabs({ tabs }: { tabs: AdventureTab[] }) {
  const [on, setOn] = useState(tabs[0]?.key ?? "");
  const [help, setHelp] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const open = () => {
      const k = location.hash.slice(1);
      const t = tabs.find((x) => x.key === k || x.alias?.includes(k));
      if (t) {
        setOn(t.key);
        box.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [tabs]);
  const cur = tabs.find((t) => t.key === on) ?? tabs[0];
  if (!cur) return null;
  return (
    <section ref={box} className="scroll-mt-24">
      <div className="flex items-center gap-2">
        <div className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-1" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={t.key === on}
              onClick={() => {
                setOn(t.key);
                setHelp(false);
              }}
              className={`shrink-0 grow rounded-full px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${t.key === on ? "bg-brand text-white shadow-soft" : "bg-card text-heading ring-1 ring-line hover:bg-paper"}`}
            >
              {t.emoji} {t.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setHelp((h) => !h)} aria-label={`Apa itu ${cur.label}?`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-card text-brand ring-1 ring-line hover:bg-paper">
          {help ? <X className="h-4 w-4" /> : <HelpCircle className="h-4 w-4" />}
        </button>
      </div>
      {help && (
        <p className="mt-2 rounded-2xl bg-gold-soft/60 px-4 py-3 text-sm leading-relaxed text-heading">
          <b>
            {cur.emoji} {cur.label}:
          </b>{" "}
          {cur.help}
        </p>
      )}
      <div className="mt-2">
        {tabs.map((t) => (
          <div key={t.key} role="tabpanel" hidden={t.key !== on}>
            {t.content}
          </div>
        ))}
      </div>
    </section>
  );
}
