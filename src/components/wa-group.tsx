"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, MessageCircle, X } from "lucide-react";
import { markWaGroup, nextWaGroup } from "@/app/actions/wa-group";
import { WA_GROUP, type WaGroup } from "@/lib/wa-group";
import { toast } from "./toast";
import { BackLayer } from "@/lib/back-layer";

/** Tombol Gabung + Sudah bergabung, dipakai pop-up dan kartu. */
function Actions({ group, onDone, onLater }: { group: WaGroup; onDone: () => void; onLater?: () => void }) {
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const joined = async () => {
    setBusy(true);
    const ok = await markWaGroup(group.kind, "joined").catch(() => false);
    setBusy(false);
    if (!ok) return toast("Belum tersimpan. Coba tekan sekali lagi.");
    onDone();
  };
  const open = (
    <a
      href={group.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        setOpened(true);
        markWaGroup(group.kind, "clicked").catch(() => {});
      }}
      className={opened ? "btn-ghost w-full" : "btn w-full bg-success text-white hover:brightness-110"}
    >
      <MessageCircle className="h-4 w-4" /> {opened ? "Buka WhatsApp lagi" : "Gabung grup"}
    </a>
  );
  const done = (
    <button type="button" onClick={joined} disabled={busy} className={opened ? "btn w-full bg-success text-white hover:brightness-110" : "btn-ghost w-full"}>
      <Check className="h-4 w-4" /> {busy ? "Menyimpan…" : "Sudah bergabung"}
    </button>
  );
  return (
    <div className="mt-4 space-y-2">
      {opened && <p className="text-sm font-semibold text-heading">Sudah berhasil masuk grup?</p>}
      {opened ? [<div key="d">{done}</div>, <div key="o">{open}</div>] : [<div key="o">{open}</div>, <div key="d">{done}</div>]}
      {onLater && (
        <button type="button" onClick={onLater} className="w-full py-2 text-sm font-semibold text-muted hover:text-heading">
          Nanti saja
        </button>
      )}
    </div>
  );
}

let checkedAt = 0;

/**
 * Pop-up ajakan gabung grup WA khusus (SQL 129). Berhenti selamanya setelah "Sudah bergabung";
 * "Nanti saja" muncul lagi 3 hari kemudian. Mengalah bila ada jendela lain yang sedang terbuka.
 */
export function WaGroupPopup({ enabled }: { enabled: boolean }) {
  const path = usePathname();
  const [group, setGroup] = useState<WaGroup | null>(null);
  // Halaman pesanan & affiliate sudah punya kartunya sendiri; halaman kerja penuh tidak diganggu.
  const quiet = /^\/(pesanan|affiliate|amalan|admin|beli)/.test(path);

  useEffect(() => {
    if (!enabled || quiet || group || Date.now() - checkedAt < 30 * 60_000) return;
    const t = setTimeout(async () => {
      if (document.querySelector('[role="dialog"], [data-popup]')) return; // dicoba lagi di halaman berikutnya
      checkedAt = Date.now();
      const g = await nextWaGroup().catch(() => null);
      if (g && !document.querySelector('[role="dialog"], [data-popup]')) setGroup(g);
    }, 6000);
    return () => clearTimeout(t);
  }, [enabled, quiet, path, group]);

  if (!group || quiet) return null;
  const text = WA_GROUP[group.kind];
  const later = () => {
    markWaGroup(group.kind, "later").catch(() => {});
    setGroup(null);
  };
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-3 print:hidden sm:items-center" role="dialog" aria-modal="true" aria-label={text.title}>
      <BackLayer onBack={later} />
      <div className="animate-rise relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <button type="button" onClick={later} aria-label="Tutup" className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-paper text-heading">
          <X className="h-4 w-4" />
        </button>
        <p className="text-4xl" aria-hidden>🌱</p>
        <p className="mt-2 pr-8 text-xl font-bold text-heading">{text.title}</p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{text.body}</p>
        <Actions
          group={group}
          onLater={later}
          onDone={() => {
            setGroup(null);
            toast("Senang Anda bergabung 🌱");
          }}
        />
      </div>
    </div>
  );
}

/** Kartu ajakan di halaman (pembayaran lunas, Affiliate, Profil, Komunitas). Sudah bergabung = satu baris link. */
export function WaGroupCard({ group, className = "" }: { group: WaGroup; className?: string }) {
  const [joined, setJoined] = useState(group.joined);
  const text = WA_GROUP[group.kind];
  if (joined)
    return (
      <a href={group.url} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left text-sm hover:border-gold ${className}`}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success/10 text-success">
          <MessageCircle className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-heading">Grup {text.name}</b>
          <span className="block text-xs text-muted">Anda sudah bergabung</span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-success">Buka ›</span>
      </a>
    );
  return (
    <section className={`rounded-2xl border border-success/30 bg-success/5 p-4 text-left text-sm ${className}`}>
      <p className="font-bold text-heading">🌱 {text.title}</p>
      <p className="mt-1 text-muted">{text.body}</p>
      <Actions group={group} onDone={() => setJoined(true)} />
    </section>
  );
}
