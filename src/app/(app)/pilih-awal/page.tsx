import { ArrowRight } from "lucide-react";
import { saveStartChoice } from "@/app/actions/start-choice";
import { PendingButton } from "@/components/pending-button";
import { getAccount, isAdmin } from "@/lib/plans";
import { getProfile } from "@/lib/data";
import { getStartChoice } from "@/lib/steps-server";
import { START_CHOICES } from "@/lib/start-choice";

export const metadata = { title: "Mau mulai dari mana?" };

/** Satu pertanyaan setelah setup 3 langkah selesai & Teman Tumbuh lahir (Ridha, 22 Des 2026). Bisa dilewati, bisa diganti lewat Langkah Awal. */
export default async function PilihAwalPage() {
  const [acc, profile, current] = await Promise.all([getAccount(), getProfile(), getStartChoice()]);
  const free = acc.plan !== "plus" && !isAdmin(acc.role);
  const firstName = (profile.full_name || "").split(" ")[0];
  return (
    <div className="mx-auto max-w-xl">
      <p className="eyebrow">{current ? "Ganti pilihan" : "🎉 Setup selesai · satu pertanyaan lagi"}</p>
      <h1 className="mt-2 text-2xl font-bold text-heading lg:text-3xl">{firstName ? `${firstName}, mau` : "Mau"} mulai dari mana?</h1>
      <p className="mt-2 text-sm text-muted">Pilih yang paling Anda butuhkan sekarang. EClub membuka bagian itu lebih dulu. Fitur lain tetap ada di Menu dan bisa dipakai kapan saja.</p>
      <div className="mt-5 space-y-3">
        {START_CHOICES.map((c) => (
          <form key={c.key} action={saveStartChoice}>
            <input type="hidden" name="choice" value={c.key} />
            <PendingButton className={`card flex w-full items-center gap-3 p-4 text-left transition hover:border-gold hover:shadow-soft ${current === c.key ? "ring-2 ring-brand/30" : ""}`}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">{c.emoji}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-heading">{c.label}</b>
                <span className="block text-xs text-muted">{c.desc}</span>
                {free && c.freeNote && <span className="mt-1 block text-[11px] font-medium text-brand">{c.freeNote}</span>}
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
            </PendingButton>
          </form>
        ))}
      </div>
      <form action={saveStartChoice} className="mt-4 text-center">
        <input type="hidden" name="choice" value="lewati" />
        <PendingButton className="text-sm font-semibold text-muted hover:text-brand">Lewati, lihat semuanya dulu</PendingButton>
      </form>
    </div>
  );
}
