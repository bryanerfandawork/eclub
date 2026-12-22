"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteChallenge } from "@/app/actions/challenge";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";

export function DeletePast({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      data-no-busy
      disabled={pending}
      aria-label={`Hapus riwayat ${title}`}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-paper hover:text-danger disabled:opacity-50"
      onClick={async () => {
        if (!(await askConfirm(`Yakin hapus riwayat "${title}"? Semua laporannya ikut terhapus.`))) return;
        start(async () => {
          const r = await deleteChallenge(id).catch(() => ({ ok: false, error: "Koneksi terputus. Coba lagi." }));
          if (!r.ok) return toast(r.error ?? "Coba lagi sebentar.", "error");
          toast("Riwayat dihapus.");
          router.refresh();
        });
      }}
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
