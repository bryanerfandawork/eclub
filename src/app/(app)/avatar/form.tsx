"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Lock } from "lucide-react";
import { saveAvatar } from "@/app/actions/avatar";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { HAIRS, HIJABS, OUTFITS, SKINS, STYLES, parseAvatar, type AvatarConfig, type Gender, type Mood } from "@/lib/avatar";

const MOODS: { key: Mood; label: string }[] = [
  { key: "girang", label: "Kenyang" },
  { key: "ceria", label: "Pagi" },
  { key: "lapar", label: "Lapar" },
  { key: "lesu", label: "Malam" },
];

export function AvatarForm({ init, full }: { init: AvatarConfig; full: boolean }) {
  const [state, action] = useActionState(saveAvatar, undefined);
  const [a, setA] = useState<AvatarConfig>(init);
  const [mood, setMood] = useState<Mood>("girang");
  const set = (patch: Partial<AvatarConfig>) => setA((cur) => parseAvatar({ ...cur, ...patch }, cur.gender));
  // Gratis boleh mencoba warna (pratinjau); saat disimpan warnanya kembali ke bawaan.
  const shown = a;
  const hairList = a.style === "hijab" ? HIJABS : HAIRS;
  return (
    <form action={action} className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="card flex flex-col items-center p-5 lg:sticky lg:top-6 lg:h-fit">
        <TemanTumbuh a={shown} mood={mood} size={190} />
        <p className="mt-1 font-bold text-heading">{shown.name}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {MOODS.map((m) => (
            <button type="button" key={m.key} onClick={() => setMood(m.key)} className={`rounded-full px-3 py-1 text-xs font-semibold ${mood === m.key ? "bg-brand text-white" : "bg-paper text-heading"}`}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card space-y-5 p-5 lg:p-7">
        <input type="hidden" name="gender" value={a.gender} />
        <input type="hidden" name="style" value={a.style} />
        <input type="hidden" name="skin" value={a.skin} />
        <input type="hidden" name="hair" value={a.hair} />
        <input type="hidden" name="outfit" value={a.outfit} />
        <div>
          <label className="label" htmlFor="name">Nama</label>
          <input id="name" name="name" value={a.name} onChange={(e) => setA({ ...a, name: e.target.value.slice(0, 16) })} maxLength={16} className="input" />
        </div>
        <div>
          <span className="label">Jenis</span>
          <div className="grid grid-cols-2 gap-2">
            {(["L", "P"] as Gender[]).map((g) => (
              <button type="button" key={g} onClick={() => setA(parseAvatar({ ...a, gender: g, style: STYLES[g][0].key, hair: undefined }, g))} className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${a.gender === g ? "border-brand bg-gold-soft/50 text-heading" : "border-line bg-white text-muted"}`}>
                {g === "L" ? "Laki-laki" : "Perempuan"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Gaya</span>
          <div className="flex flex-wrap gap-2">
            {STYLES[a.gender].map((s) => (
              <button type="button" key={s.key} onClick={() => set({ style: s.key, hair: (s.key === "hijab" ? HIJABS : HAIRS)[0] })} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${a.style === s.key ? "border-brand bg-gold-soft/50 text-heading" : "border-line bg-white text-muted"}`}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <fieldset className="relative space-y-4 rounded-2xl border border-gold/40 p-4">
          <legend className="flex items-center gap-1.5 px-1 text-sm font-bold text-heading">
            Warna {!full && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-brand">PLUS</span>}
          </legend>
          <Swatches label="Kulit" list={SKINS} value={a.skin} onPick={(v) => set({ skin: v })} locked={!full} />
          <Swatches label={a.style === "hijab" ? "Hijab" : "Rambut"} list={hairList} value={a.hair} onPick={(v) => set({ hair: v })} locked={!full} />
          <Swatches label="Baju" list={OUTFITS} value={a.outfit} onPick={(v) => set({ outfit: v })} locked={!full} />
          {!full && (
            <Link href="/fitur-plus" className="flex items-center gap-2 rounded-xl bg-gold-soft px-3 py-2.5 text-sm font-semibold text-brand">
              <Lock className="h-4 w-4" /> Coba warnanya di sini, simpan dengan Plus ›
            </Link>
          )}
        </fieldset>

        <FormMessage state={state} />
        <SubmitButton className="btn-primary w-full py-3">Simpan</SubmitButton>
      </div>
    </form>
  );
}

function Swatches({ label, list, value, onPick, locked }: { label: string; list: string[]; value: string; onPick: (v: string) => void; locked: boolean }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted">{label}</p>
      <div className="flex flex-wrap gap-2">
        {list.map((c) => (
          <button
            type="button"
            key={c}
            onClick={() => onPick(c)}
            aria-label={`${label} ${c}`}
            className={`h-9 w-9 rounded-full border-2 transition ${value === c ? "scale-110 border-brand ring-2 ring-gold/50" : "border-white shadow-soft"} ${locked ? "opacity-80" : ""}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}
