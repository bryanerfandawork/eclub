"use client";

import { useEffect, useRef, useState } from "react";
import { useActionState } from "@/lib/action-state";
import { Plus } from "lucide-react";
import { addSharedAction, contributeDream, inviteToDream } from "@/app/actions/shared-dreams";
import { MoneyInput } from "@/components/money-input";
import { SubmitButton } from "@/components/submit-button";
import { useCheer } from "@/components/toast";
import { FormMessage } from "@/components/ui";

export function InviteForm({ dreamId }: { dreamId: string }) {
  const [state, action] = useActionState(inviteToDream, undefined);
  return (
    <form action={action} className="mt-3 space-y-2" key={state?.message}>
      <input type="hidden" name="dream_id" value={dreamId} />
      <div className="flex gap-2">
        <input name="username" className="input" placeholder="@username teman" maxLength={40} required autoCapitalize="none" />
        <SubmitButton className="btn-primary shrink-0" pendingText="">Ajak</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

type PocketOpt = { id: string; name: string };

export function ContribForm({ dreamId, pockets, canTake }: { dreamId: string; pockets: PocketOpt[]; canTake: boolean }) {
  const [state, action] = useActionState(contributeDream, undefined);
  // Pengambilan uang juga lewat form ini: itu tidak dipuji.
  useCheer(state?.message?.startsWith("Setoran") ? state : null, "mimpi");
  const [dir, setDir] = useState<"in" | "out">("in");
  const [pocket, setPocket] = useState("");
  return (
    <form action={action} className="mt-3 space-y-2" key={state?.message}>
      <input type="hidden" name="dream_id" value={dreamId} />
      <input type="hidden" name="dir" value={dir} />
      {canTake && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-paper p-1 text-xs font-semibold">
          {(["in", "out"] as const).map((d) => (
            <button key={d} type="button" onClick={() => setDir(d)} className={`rounded-lg py-1.5 ${dir === d ? "bg-white text-heading shadow-soft" : "text-muted"}`}>
              {d === "in" ? "Menabung" : "Ambil kembali"}
            </button>
          ))}
        </div>
      )}
      <MoneyInput name="amount" placeholder={dir === "in" ? "Berapa yang ditabung?" : "Berapa yang diambil?"} required />
      <select name="pocket_id" value={pocket} onChange={(e) => setPocket(e.target.value)} className="input">
        <option value="">Disimpan di… (tulis sendiri)</option>
        {pockets.map((p) => (
          <option key={p.id} value={p.id}>Kantong saya: {p.name}</option>
        ))}
      </select>
      {!pocket && <input name="place" className="input" placeholder="Mis. BCA a.n. Budi, celengan, emas" maxLength={60} />}
      <input name="note" className="input" placeholder="Catatan (opsional)" maxLength={140} />
      {pocket && <p className="text-xs text-muted">Uang di kantong ini ikut ditandai 🐷 untuk mimpi ini di Keuangan Anda.</p>}
      <SubmitButton className="btn-gold w-full" pendingText="Menyimpan…">{dir === "in" ? "Catat setoran" : "Catat pengambilan"}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function SharedActionForm({ dreamId }: { dreamId: string }) {
  const [state, action] = useActionState(addSharedAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.message) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="mt-4 space-y-2">
      <input type="hidden" name="dream_id" value={dreamId} />
      <div className="flex gap-2">
        <input name="title" className="input" placeholder="Tambah langkah bersama…" maxLength={160} required />
        <SubmitButton className="btn-primary shrink-0 px-3" pendingText="">
          <Plus className="h-5 w-5" />
          <span className="sr-only">Tambah</span>
        </SubmitButton>
      </div>
      {state?.error && <FormMessage state={state} />}
    </form>
  );
}
