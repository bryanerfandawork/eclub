"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setGender } from "@/app/actions/avatar";
import { TemanTumbuh } from "./teman-tumbuh";
import { defaultAvatar } from "@/lib/avatar";

/** Member lama ditanya sekali: jenis kelamin (untuk avatar & ucapan ulang tahun). */
export function GenderAsk() {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const pick = (g: "L" | "P") =>
    start(async () => {
      const fd = new FormData();
      fd.set("gender", g);
      const r = await setGender(fd);
      if (!r.ok) setErr(r.error ?? "Gagal menyimpan.");
      else router.refresh();
    });
  return (
    <section className="rounded-3xl border border-gold/50 bg-gold-soft/60 p-5 text-center">
      <p className="font-bold text-heading">Satu pertanyaan dulu, supaya Teman Tumbuh-mu pas 😊</p>
      <p className="mt-1 text-sm text-muted">Anda laki-laki atau perempuan? Tampilan avatar bisa diganti kapan saja.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {(["L", "P"] as const).map((g) => (
          <button key={g} onClick={() => pick(g)} disabled={pending} className="flex flex-col items-center rounded-2xl border border-line bg-white p-3 font-semibold text-heading hover:border-gold disabled:opacity-60" data-no-busy>
            <TemanTumbuh a={defaultAvatar(g)} mood="ceria" size={70} still />
            {g === "L" ? "Laki-laki" : "Perempuan"}
          </button>
        ))}
      </div>
      {err && <p className="mt-2 text-xs text-danger">{err}</p>}
    </section>
  );
}
