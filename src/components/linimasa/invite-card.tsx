"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { respondFriend } from "@/app/actions/linimasa";
import { toast } from "@/components/toast";
import type { TlInvite } from "@/lib/linimasa-server";

/** Kartu "Ajakan berteman di Linimasa" + tombol Terima / Tolak (semua paket, termasuk Gratis). */
export function InviteCard({ invites }: { invites: TlInvite[] }) {
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const list = invites.filter((i) => !gone.includes(i.id));
  if (!list.length) return null;
  const answer = (id: string, ok: boolean) => {
    setBusy(id);
    start(async () => {
      const r = await respondFriend(id, ok);
      setBusy(null);
      if (!r.ok) return toast(r.error ?? "Gagal. Coba lagi.", "error");
      setGone((g) => [...g, id]);
      toast(ok ? "Sekarang kalian berteman 🎉" : "Ajakan ditolak.");
      router.refresh();
    });
  };
  return (
    <section className="card mb-5 border-gold/50 bg-gold-soft/40 p-4">
      <h2 className="flex items-center gap-2 font-bold text-heading">
        <UserPlus className="h-5 w-5 text-brand" /> Ajakan berteman di Linimasa
      </h2>
      <ul className="mt-2 divide-y divide-line">
        {list.map((i) => (
          <li key={i.id} className="flex items-center gap-3 py-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{(i.name[0] ?? "?").toUpperCase()}</span>
            <span className="min-w-0 flex-1 text-sm">
              <b className="block truncate text-heading">{i.name}</b>
              <span className="text-xs text-muted">{i.username ? `@${i.username} · ` : ""}ingin berteman</span>
            </span>
            {busy === i.id ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted" />
            ) : (
              <>
                <button type="button" className="btn-ghost px-3 py-1.5 text-sm" disabled={!!busy} onClick={() => answer(i.id, false)}>Tolak</button>
                <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={!!busy} onClick={() => answer(i.id, true)}>Terima</button>
              </>
            )}
          </li>
        ))}
      </ul>
      <Link href="/tim/linimasa?tab=teman" className="mt-1 inline-block text-xs font-semibold text-brand">Lihat di Linimasa →</Link>
    </section>
  );
}
