"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, Lock, Sparkles } from "lucide-react";
import { saveReminder } from "@/app/actions/reminder";
import { useActionState } from "@/lib/action-state";
import { FormMessage } from "@/components/ui";
import { MoneyInput } from "@/components/money-input";
import type { FormState } from "@/app/actions/auth";
import { CATEGORIES, defaultOffsets, EVERY_LABEL, OFFSETS, offsetLabel, TEMPLATES, type Every, type Flow, type Parsed, type Reminder } from "@/lib/reminder";

type Draft = {
  title: string;
  emoji: string;
  category: string;
  amount: number;
  flow: Flow;
  every: Every;
  every_n: number;
  due_date: string;
  offsets: number[];
  remind_hour: number;
  is_business: boolean;
  fin_category: string;
  note: string;
};

const blank = (due: string, business: boolean): Draft => ({
  title: "", emoji: "🔔", category: business ? "Usaha" : "Lainnya", amount: 0, flow: "out", every: "month", every_n: 1, due_date: due, offsets: defaultOffsets("month"), remind_hour: 7, is_business: business, fin_category: "", note: "",
});

/** Foto diperkecil dulu di HP supaya cepat dikirim. */
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

export function ReminderForm({ edit, today, smart, ai, business = false }: { edit?: Reminder; today: string; smart: boolean; /** Pro AI: tampilkan isi otomatis. */ ai?: boolean; business?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(saveReminder, {});
  const [d, setD] = useState<Draft>(() =>
    edit
      ? { ...edit, amount: edit.amount ?? 0, due_date: edit.due_date, fin_category: edit.fin_category ?? "", note: edit.note ?? "" }
      : blank(today, business),
  );
  // Naik setiap isian diganti dari pilihan cepat / AI, supaya kolom nominal ikut terisi ulang.
  const [rev, setRev] = useState(0);
  const [sentence, setSentence] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const set = (p: Partial<Draft>) => setD((v) => ({ ...v, ...p }));
  const fill = (p: Partial<Draft>) => {
    set(p);
    setRev((n) => n + 1);
  };
  const known = (CATEGORIES as readonly string[]).includes(d.category);

  const readAi = async (file?: File) => {
    setBusy(true);
    setAiError("");
    try {
      const image = file ? await shrink(file) : undefined;
      const res = await fetch("/api/ai/pengingat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: sentence, image }) });
      const j = (await res.json()) as { fields?: Parsed; error?: string };
      if (!res.ok || !j.fields?.title) setAiError(j.error ?? "Belum terbaca. Coba tulis lebih lengkap.");
      else {
        const f = j.fields;
        const every = f.every ?? d.every;
        fill({ title: f.title!, amount: f.amount ?? 0, every, every_n: f.every_n || 1, offsets: defaultOffsets(every), ...(f.due ? { due_date: f.due } : {}), ...(f.category ? { category: f.category } : {}) });
      }
    } catch {
      setAiError("Koneksi terputus. Coba lagi.");
    }
    setBusy(false);
  };

  return (
    <form action={action} className="space-y-4">
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <input type="hidden" name="emoji" value={d.emoji} />
      <input type="hidden" name="fin_category" value={d.fin_category} />

      {!edit && ai && (
        <div className="rounded-xl border border-gold/50 bg-gold-soft/40 p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-heading">
            <Sparkles className="h-3.5 w-3.5 text-gold" /> Isi otomatis (Pro AI)
          </p>
          <input className="input mt-2" value={sentence} onChange={(e) => setSentence(e.target.value)} placeholder="internet tiap tanggal 5, 350rb" />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" disabled={busy || !sentence.trim()} onClick={() => readAi()}>
              {busy ? "Membaca…" : "Isi dari kalimat"}
            </button>
            <label className="btn-ghost cursor-pointer">
              <Camera className="h-4 w-4" /> Foto tagihan / STNK
              <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => e.target.files?.[0] && readAi(e.target.files[0])} />
            </label>
          </div>
          {aiError && <p className="mt-2 text-xs text-danger">{aiError}</p>}
        </div>
      )}

      {!edit && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {TEMPLATES.filter((t) => (business ? t.business : smart || !t.business)).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                const every_n = smart ? (t.n ?? 1) : 1;
                fill({ title: t.title, emoji: t.emoji, category: t.category, every: t.every, every_n, flow: t.flow ?? "out", fin_category: t.fin ?? "", is_business: !!t.business, offsets: defaultOffsets(t.every) });
              }}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${d.title === t.title ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}
            >
              {t.emoji} {t.title}
            </button>
          ))}
        </div>
      )}

      <label className="block text-sm font-semibold text-heading">
        Nama pengingat
        <input name="title" required maxLength={80} className="input mt-1" value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="Internet rumah" />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-heading">
          Tanggal jatuh tempo
          <input type="date" name="due_date" required className="input mt-1" value={d.due_date} onChange={(e) => set({ due_date: e.target.value })} />
        </label>
        <label className="block text-sm font-semibold text-heading">
          Ulangi
          <select name="every" className="input mt-1" value={d.every} onChange={(e) => set({ every: e.target.value as Every, offsets: defaultOffsets(e.target.value as Every) })}>
            {(Object.keys(EVERY_LABEL) as Every[]).map((k) => (
              <option key={k} value={k}>
                {EVERY_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {d.every !== "once" &&
        (smart || (edit?.every_n ?? 1) > 1 ? (
          <label className="flex items-center gap-2 text-sm text-ink">
            Custom: tiap
            <input type="number" name="every_n" min={1} max={120} className="input w-20" value={d.every_n} onChange={(e) => set({ every_n: Number(e.target.value) })} />
            {{ day: "hari", week: "minggu", month: "bulan", year: "tahun", once: "" }[d.every]}
          </label>
        ) : (
          <Locked>Ulangan custom, misalnya tiap 3 bulan atau 5 tahun</Locked>
        ))}

      <div>
        <p className="text-sm font-semibold text-heading">Ada uangnya?</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {([["out", "Saya membayar"], ["in", "Saya menerima"], ["none", "Tanpa uang"]] as const).map(([k, label]) => (
            <label key={k} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold ${d.flow === k ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
              <input type="radio" name="flow" value={k} checked={d.flow === k} onChange={() => set({ flow: k })} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
        {d.flow !== "none" && (
          <div className="mt-2">
            <MoneyInput key={rev} name="amount" defaultValue={d.amount} onValue={(amount) => set({ amount })} placeholder="Nominal (boleh kosong)" />
          </div>
        )}
      </div>

      <label className="block text-sm font-semibold text-heading">
        Kategori
        <select name="category" className="input mt-1" value={d.category} onChange={(e) => set({ category: e.target.value })}>
          {!known && <option value={d.category}>{d.category}</option>}
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      {smart ? (
        <>
          <input name="own_category" maxLength={40} className="input" placeholder="Atau tulis kategori sendiri (opsional)" />
          <fieldset>
            <legend className="text-sm font-semibold text-heading">Ingatkan saya</legend>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {OFFSETS.map((n) => (
                <label key={n} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold ${d.offsets.includes(n) ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}>
                  <input type="checkbox" name="offsets" value={n} className="sr-only" checked={d.offsets.includes(n)} onChange={(e) => set({ offsets: e.target.checked ? [...d.offsets, n] : d.offsets.filter((x) => x !== n) })} />
                  {offsetLabel(n)}
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">Kalau lewat tanggal dan belum ditandai selesai: diingatkan tiap hari selama sepekan, lalu sepekan sekali.</p>
          </fieldset>
          <label className="flex items-center gap-2 text-sm text-ink">
            Jam
            <select name="remind_hour" className="input w-28" value={d.remind_hour} onChange={(e) => set({ remind_hour: Number(e.target.value) })}>
              {Array.from({ length: 17 }, (_, i) => i + 5).map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}.00
                </option>
              ))}
            </select>
            WIB
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="is_business" checked={d.is_business} onChange={(e) => set({ is_business: e.target.checked })} /> Ini urusan usaha
          </label>
        </>
      ) : (
        <Locked>Diingatkan sejak H-30, diulang sampai selesai, pilih jam, kategori sendiri, dan pengingat usaha. Paket Gratis: diingatkan pada hari H pukul 07.00.</Locked>
      )}

      <input name="note" maxLength={300} className="input" value={d.note} onChange={(e) => set({ note: e.target.value })} placeholder="Catatan, misalnya nomor pelanggan (opsional)" />

      <FormMessage state={state} />
      <button className="btn-primary w-full">{edit ? "Simpan perubahan" : "Simpan pengingat"}</button>
    </form>
  );
}

function Locked({ children }: { children: React.ReactNode }) {
  return (
    <Link href="/paket" className="flex items-start gap-2 rounded-xl border border-dashed border-gold bg-gold-soft/30 p-3 text-xs text-ink">
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
      <span>
        {children} <b className="text-brand">Buka dengan Plus ›</b>
      </span>
    </Link>
  );
}
