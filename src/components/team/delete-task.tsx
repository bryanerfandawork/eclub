"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { deleteTask } from "@/app/actions/team";
import { toast } from "@/components/toast";

/** Tombol hapus tugas: tanya sekali, tampilkan loading, lalu kembali ke aktivitas dengan pesan. */
export function DeleteTaskButton({ ws, id, owner }: { ws: string; id: string; owner: boolean }) {
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const run = () =>
    start(async () => {
      const f = new FormData();
      f.set("ws", ws);
      f.set("id", id);
      const r = await deleteTask(f).catch(() => ({ deleted: false, error: "Gagal terhubung. Coba lagi." }));
      if (r.error) {
        toast(r.error, "error");
        setAsk(false);
        return;
      }
      if (r.deleted) {
        toast("Tugas sudah dihapus");
        router.replace(`/tim/${ws}`);
      } else {
        toast("Permintaan hapus terkirim ke pemilik");
        setAsk(false);
        router.refresh();
      }
    });

  const label = owner ? "Hapus tugas ini" : "Minta izin hapus ke pemilik";
  if (!ask)
    return (
      <button type="button" onClick={() => setAsk(true)} className="flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-danger">
        <Trash2 className="h-4 w-4" /> {label}
      </button>
    );
  return (
    <div className="rounded-2xl bg-paper p-3 text-sm">
      <p className="font-semibold text-ink">{owner ? "Yakin hapus tugas ini? Tidak bisa dikembalikan." : "Kirim permintaan hapus ke pemilik?"}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={run} disabled={pending} className="inline-flex items-center gap-1.5 rounded-xl bg-danger px-3.5 py-2 font-semibold text-white disabled:opacity-70">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          {pending ? (owner ? "Menghapus…" : "Mengirim…") : owner ? "Ya, hapus" : "Ya, kirim"}
        </button>
        <button type="button" onClick={() => setAsk(false)} disabled={pending} className="rounded-xl border border-line bg-white px-3.5 py-2 font-semibold text-ink">
          Batal
        </button>
      </div>
    </div>
  );
}
