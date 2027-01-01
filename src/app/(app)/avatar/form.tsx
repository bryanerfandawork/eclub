"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useActionState } from "@/lib/action-state";
import { Check, Coins, Lock, Palette, Pencil, Scissors, Shirt, User } from "lucide-react";
import { buyUnlock, saveAvatar } from "@/app/actions/avatar";
import { toast } from "@/components/toast";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { TemanTumbuh } from "@/components/avatar/teman-tumbuh";
import { AvatarScene } from "@/components/avatar/avatar-scene";
import { HAIRS, HIJABS, OUTFITS, SKINS, STYLES, canUse, keysOf, parseAvatar, unlockKey, unlockPrice, type AvatarConfig, type Gender, type Mood, type UnlockField } from "@/lib/avatar";

const MOODS: { key: Mood; label: string }[] = [
  { key: "girang", label: "Kenyang" },
  { key: "ceria", label: "Pagi" },
  { key: "lapar", label: "Lapar" },
  { key: "lesu", label: "Malam" },
];

type Tab = "jenis" | "gaya" | "kulit" | "rambut" | "baju";

/** Layar "Customize" bergaya game: avatar di panggung, tab kategori, kotak pilihan. */
export function AvatarForm({ hijabOk, init, owned: owned0, points, scale = 1 }: { /** Gaya berhijab ditawarkan. */ hijabOk: boolean; init: AvatarConfig; owned: string[]; points: number; scale?: number }) {
  const [state, action] = useActionState(saveAvatar, undefined);
  const [a, setA] = useState<AvatarConfig>(init);
  const [mood, setMood] = useState<Mood>("girang");
  const [tab, setTab] = useState<Tab>("gaya");
  const [editName, setEditName] = useState(false);
  const [owned, setOwned] = useState(() => new Set(owned0));
  const [bal, setBal] = useState(points);
  const [savedKeys] = useState(() => keysOf(init));
  const [pending, start] = useTransition();
  const set = (patch: Partial<AvatarConfig>) => setA((cur) => parseAvatar({ ...cur, ...patch }, cur.gender));
  const keyOf = (f: UnlockField, v: string, style = a.style) => unlockKey(f, v, style);
  const free = (k: string) => canUse(k, owned, savedKeys);
  // Pilihan yang sedang dicoba tapi masih terkunci.
  const lockedNow = (["style", "skin", "hair", "outfit"] as UnlockField[]).map((f) => keyOf(f, a[f])).filter((k) => !free(k));
  const unlock = (k: string) =>
    start(async () => {
      const r = await buyUnlock(k);
      if (!r.ok) return toast(r.error ?? "Gagal membuka.", "error");
      setOwned((o) => new Set([...o, k]));
      setBal((b) => (typeof r.left === "number" ? r.left : b - unlockPrice(k)));
      toast("Terbuka ✓ Jangan lupa simpan.");
    });
  const hijab = a.style === "hijab";
  const tabs: { key: Tab; label: string; icon: typeof User }[] = [
    { key: "jenis", label: "Jenis", icon: User },
    { key: "gaya", label: "Gaya", icon: Scissors },
    { key: "kulit", label: "Kulit", icon: Palette },
    { key: "rambut", label: hijab ? "Hijab" : "Rambut", icon: Palette },
    { key: "baju", label: "Baju", icon: Shirt },
  ];
  // Kotak pilihan: setiap pilihan ditampilkan sebagai avatar mini dengan perubahan itu.
  const options: { key: string; label?: string; preview: AvatarConfig; on: boolean; pick: () => void; swatch?: string; lock?: string }[] =
    tab === "jenis"
      ? (["L", "P"] as Gender[]).map((g) => {
          const p = parseAvatar({ ...a, gender: g, style: STYLES[g][0].key, hair: undefined }, g);
          return { key: g, label: g === "L" ? "Laki-laki" : "Perempuan", preview: p, on: a.gender === g, pick: () => setA(p) };
        })
      : tab === "gaya"
        ? STYLES[a.gender].filter((s) => s.key !== "hijab" || hijabOk || init.style === "hijab").map((s) => {
            const p = parseAvatar({ ...a, style: s.key, hair: (s.key === "hijab" ? HIJABS : HAIRS)[0] }, a.gender);
            const k = keyOf("style", s.key, s.key);
            return { key: s.key, label: s.label, preview: p, on: a.style === s.key, pick: () => setA(p), lock: free(k) ? undefined : k };
          })
        : (tab === "kulit" ? SKINS : tab === "rambut" ? (hijab ? HIJABS : HAIRS) : OUTFITS).map((c) => {
            const field = tab === "kulit" ? "skin" : tab === "rambut" ? "hair" : "outfit";
            const p = parseAvatar({ ...a, [field]: c }, a.gender);
            const k = keyOf(field, c);
            return { key: c, preview: p, on: a[field] === c, pick: () => set({ [field]: c }), swatch: c, lock: free(k) ? undefined : k };
          });

  return (
    <form action={action} className="mx-auto max-w-lg overflow-hidden rounded-[28px] bg-gradient-to-b from-[#3A1719] via-[#4A1C1E] to-[#2A1114] text-white shadow-lift">
      {(["gender", "style", "skin", "hair", "outfit", "name"] as const).map((k) => (
        <input key={k} type="hidden" name={k} value={a[k]} />
      ))}

      <div className="relative px-5 pt-5">
        <p className="text-center text-xs font-bold tracking-[0.2em] text-gold uppercase">Teman Tumbuh</p>
        <div className="mt-1 flex items-center justify-center gap-2">
          {editName ? (
            <input autoFocus value={a.name} onChange={(e) => setA({ ...a, name: e.target.value.slice(0, 16) })} onBlur={() => setEditName(false)} maxLength={16} className="w-48 rounded-xl bg-white/10 px-3 py-1 text-center text-2xl font-extrabold text-white outline-none ring-2 ring-gold" />
          ) : (
            <button type="button" onClick={() => setEditName(true)} className="flex items-center gap-2 text-3xl font-extrabold">
              {a.name || "Tumbu"} <Pencil className="h-4 w-4 text-gold" />
            </button>
          )}
        </div>
        <AvatarScene sky="malam" height={250}>
          <TemanTumbuh a={a} mood={mood} size={Math.round(175 * scale)} />
        </AvatarScene>
        <div className="-mt-1 flex justify-center gap-1.5 pb-4">
          {MOODS.map((m) => (
            <button type="button" key={m.key} onClick={() => setMood(m.key)} className={`rounded-full px-3 py-1 text-xs font-semibold ${mood === m.key ? "bg-gold text-heading" : "bg-white/10 text-white/80"}`}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab kategori: tombol belah ketupat seperti di game */}
      <div className="flex justify-center gap-3 bg-white/[0.04] px-3 pt-4 pb-3">
        {tabs.map((t) => {
          const on = t.key === tab;
          return (
            <button type="button" key={t.key} onClick={() => setTab(t.key)} className="flex flex-col items-center gap-1.5" aria-pressed={on}>
              <span className={`relative grid h-12 w-12 rotate-45 place-items-center rounded-2xl transition ${on ? "bg-gradient-to-br from-gold to-[#B8862A] shadow-[0_0_18px_rgba(212,165,58,.55)]" : "bg-white/10"}`}>
                <t.icon className={`h-5 w-5 -rotate-45 ${on ? "text-heading" : "text-white/80"}`} />
              </span>
              <span className={`text-[11px] font-semibold ${on ? "text-gold" : "text-white/70"}`}>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-3 px-5 pt-3 pb-4">
        {options.map((o) => (
          <button
            type="button"
            key={o.key}
            onClick={o.pick}
            className={`relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-white/12 to-white/[0.03] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,.12)] transition ${o.on ? "ring-[3px] ring-gold" : "ring-1 ring-white/10 hover:ring-white/30"}`}
          >
            {o.on && <Check className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full bg-gold p-0.5 text-heading" strokeWidth={3} />}
            {o.lock && (
              <span className="absolute bottom-1.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                <Lock className="h-2.5 w-2.5" /> {unlockPrice(o.lock)}
              </span>
            )}
            {o.swatch && <span className="absolute top-2 left-2 h-3.5 w-3.5 rounded-full ring-2 ring-white/60" style={{ background: o.swatch }} />}
            <TemanTumbuh a={o.preview} mood="ceria" size={62} still />
            {o.label && <span className="mt-0.5 text-[11px] font-semibold text-white/85">{o.label}</span>}
          </button>
        ))}
      </div>

      <div className="space-y-3 px-5 pb-6">
        <p className="flex items-center justify-center gap-1.5 text-xs text-white/70">
          <Coins className="h-3.5 w-3.5 text-gold" /> {bal.toLocaleString("id-ID")} poin · pilihan bergembok dibuka dengan poin, sekali buka milik selamanya
        </p>
        {lockedNow.map((k) => (
          <button key={k} type="button" disabled={pending || bal < unlockPrice(k)} onClick={() => unlock(k)} className="flex w-full items-center justify-between gap-2 rounded-2xl bg-gold/15 px-4 py-3 text-sm font-semibold text-gold ring-1 ring-gold/40 disabled:opacity-60" data-no-busy>
            <span className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0" /> {bal < unlockPrice(k) ? "Poin belum cukup untuk membuka pilihan ini" : "Buka pilihan ini"}
            </span>
            <span>{unlockPrice(k)} poin</span>
          </button>
        ))}
        {lockedNow.length > 0 && (
          <Link href="/dashboard#misi" className="block text-center text-xs text-white/60 underline">
            Kumpulkan poin dari laporan harian & misi
          </Link>
        )}
        <FormMessage state={state} />
        {lockedNow.length === 0 && <SubmitButton className="btn-gold w-full py-3.5 text-base">Simpan {a.name || "Tumbu"}</SubmitButton>}
      </div>
    </form>
  );
}
