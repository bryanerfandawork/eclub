"use client";

import { useActionState } from "@/lib/action-state";
import { adminSaveAiPersona } from "@/app/actions/admin";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

/** Kepribadian & gaya bicara Asisten Pro AI. Batas topik & aturan keamanan tetap dipasang di kode. */
export function AiPersonaForm({ value, fallback }: { value: string; fallback: string }) {
  const [state, action] = useActionState<FormState, FormData>(adminSaveAiPersona, {});
  return (
    <form action={action} className="card mb-6 space-y-4 p-5 lg:p-6">
      <div>
        <h2 className="font-bold text-heading">✨ Kepribadian Asisten Pro AI</h2>
        <p className="mt-0.5 text-sm text-muted">
          Atur sifat dan gaya bicara asisten di sini dengan bahasa biasa. Aturan tetap sudah terpasang otomatis dan tidak bisa terhapus: hanya membahas pertumbuhan diri, mimpi, keuangan, usaha, dan fitur EClub (topik lain ditolak dengan ramah), tidak mengarang data, dan
          merespons tanda krisis dengan empati.
        </p>
      </div>
      <textarea name="ai_persona" rows={16} maxLength={4000} defaultValue={value || fallback} className="input text-sm leading-relaxed" />
      <div className="flex flex-wrap items-center gap-2">
        <SubmitButton className="btn-primary">Simpan kepribadian</SubmitButton>
        {value && (
          <button type="submit" name="reset" value="1" className="btn-ghost">
            Kembalikan ke bawaan
          </button>
        )}
      </div>
      <FormMessage state={state} />
    </form>
  );
}
