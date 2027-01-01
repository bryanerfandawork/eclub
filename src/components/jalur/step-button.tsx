"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { addJalurStep } from "@/app/actions/jalur";

/** Satu langkah kecil dari hasil tes langsung masuk ke Hari ini. */
export function JalurStepButton() {
  const [state, setState] = useState<{ ok?: boolean; error?: string }>({});
  const [pending, start] = useTransition();
  if (state.ok)
    return (
      <Link href="/today" className="btn-ghost w-full sm:w-auto">
        <Check className="h-4 w-4 text-success" /> Sudah masuk. Buka Hari ini
      </Link>
    );
  return (
    <div>
      <button onClick={() => start(async () => setState(await addJalurStep()))} disabled={pending} className="btn-primary w-full sm:w-auto">
        <Plus className="h-4 w-4" /> {pending ? "Menambahkan…" : "Masukkan ke Hari ini"}
      </button>
      {state.error && <p className="mt-2 text-sm text-danger" role="alert">{state.error}</p>}
    </div>
  );
}
