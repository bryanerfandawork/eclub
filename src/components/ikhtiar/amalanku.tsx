"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Bell, Check, ChevronDown, Play, Plus, Sparkles, X } from "lucide-react";
import { addAmalan, removeAmalan, setAmalanWaktu, tickAmalan } from "@/app/actions/amalanku";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { countToday, emojiOf, isRowDone, isSantai, jumlahOf, partsOf, rowsToday, titleFor, type AmalanRow, type AmalankuState, type NewAmalan } from "@/lib/amalanku";
import type { HajatCtx, SaranSumber } from "@/lib/amalanku-server";
import { WAKTU_EMOJI, WAKTU_KEYS, deedsOf, hariOf, jadwalOf, nextDay, waktuKeys, waktuOf, type Waktu } from "@/lib/deeds";
import { hajatFor, hajatOf, matchHajat, type HajatKey } from "@/lib/hajat";
import { FAITHS, inFaith, type Faith, type IkhtiarReminder, type OwnItem, type Session } from "@/lib/ikhtiar";
import { AmalanDetail } from "./amalan-detail";
import { HajatCard } from "./hajat-card";

const LOST = { ok: false, error: "Koneksi terputus. Coba lagi." };
export type RacikAccess = "on" | "locked" | "off";
type Props = {
  st: AmalankuState;
  ctx: HajatCtx;
  saran: SaranSumber[];
  faith: Faith;
  own: OwnItem[];
  list: Session[];
  reminders: IkhtiarReminder[];
  allowed: (key: string) => boolean;
  play: (key: string, slot?: "", count?: number) => void;
  remind: (key: string) => void;
  hajat?: HajatKey;
  dream?: string;
  ai: RacikAccess;
};

export function Amalanku({ st, ctx: c0, saran, faith, own, list, reminders, allowed, play, remind, hajat, dream, ai }: Props) {
  const router = useRouter();
  const [, start] = useTransition();
  const [rows, setRows] = useState(st.rows);
  useEffect(() => setRows(st.rows), [st.rows]);
  const ctx = useMemo(() => ({ ...c0, faith, chosen: true }), [c0, faith]);
  const [pick, setPick] = useState<{ k: HajatKey; dream?: string } | null>(hajat ? { k: hajat, dream } : null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const choose = (k: HajatKey, d?: string) => {
    setPick({ k, dream: d });
    setTimeout(() => card.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  useEffect(() => {
    if (hajat) setTimeout(() => card.current?.scrollIntoView({ block: "start" }), 60);
  }, [hajat]);

  // Bacaan yang baru selesai dihitung langsung tercentang.
  const live = rows.filter((r) => inFaith(faith, r.set_key)).map((r) => (!r.slots.length && !partsOf(r.set_key) && list.some((s) => s.set_key === r.set_key && s.status === "done" && s.day === st.day) ? { ...r, slots: ["x"] } : r));
  const today = rowsToday(live, st.day);
  const later = live.filter((r) => r.next !== st.day);
  const { done, total } = countToday(live, st.day);
  const daysOn = st.days.filter((d) => d.on || (d.day === st.day && done > 0)).length;

  const tick = (r: AmalanRow, slots: string[]) => {
    const before = r.slots;
    setRows((l) => l.map((x) => (x.id === r.id ? { ...x, slots } : x)));
    start(async () => {
      const res = await tickAmalan(r.id, slots).catch(() => LOST);
      if (!res.ok) {
        setRows((l) => l.map((x) => (x.id === r.id ? { ...x, slots: before } : x)));
        toast(res.error ?? "Belum tersimpan. Coba lagi.", "error");
      }
    });
  };
  const drop = async (r: AmalanRow) => {
    if (!(await askConfirm(`Lepas "${titleFor(r.set_key, own)}" dari Amalanku? Catatan yang lalu tetap ada.`, "Ya, lepas", "info"))) return;
    start(async () => {
      const res = await removeAmalan(r.id).catch(() => LOST);
      if (!res.ok) return toast(res.error ?? "Belum tersimpan. Coba lagi.", "error");
      setRows((l) => l.filter((x) => x.id !== r.id));
      toast("Dilepas dari Amalanku.");
      router.refresh();
    });
  };
  const move = (r: AmalanRow, w: Waktu) => {
    setRows((l) => l.map((x) => (x.id === r.id ? { ...x, waktu: w } : x)));
    start(async () => {
      const res = await setAmalanWaktu(r.id, w).catch(() => LOST);
      if (!res.ok) toast(res.error ?? "Belum tersimpan. Coba lagi.", "error");
    });
  };
  const add = (x: NewAmalan) =>
    start(async () => {
      const res = await addAmalan([x]).catch(() => LOST);
      if (!res.ok) return toast(res.error ?? "Belum tersimpan. Coba lagi.", "error");
      toast("Masuk ke Amalanku 🤲");
      router.refresh();
    });
  const rowProps = (r: AmalanRow) => ({ r, own, faith, open: openRow === r.id, toggle: () => setOpenRow(openRow === r.id ? null : r.id), tick, drop, move, remind, belled: reminders.some((x) => x.set_key === r.set_key && x.enabled), play: r.set_key.startsWith("a:") ? undefined : allowed(r.set_key) ? () => play(r.set_key, "", r.set_key.startsWith("c:") ? undefined : (r.target ?? undefined)) : undefined });
  const mine = live.map((r) => r.set_key);
  const cx = useMemo(() => ({ ...ctx, mine }), [ctx, mine.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6">
      {!st.ready && <p className="rounded-2xl bg-gold-soft px-4 py-2.5 text-sm text-[#8A6414]">Semua saran sudah bisa dibaca. Menyimpan ke Amalanku aktif setelah admin menjalankan SQL 149.</p>}
      {live.length > 0 && (
        <section className="rounded-3xl bg-gold-soft/50 p-4 ring-1 ring-gold/30 lg:p-5" aria-label="Amalanku hari ini">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-lg font-bold text-heading">Amalanku hari ini</h2>
            {total > 0 && (
              <p className="text-sm text-muted">
                <b className="text-xl text-heading">{done}</b> dari {total}
              </p>
            )}
          </div>
          {total > 0 && (
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${(done / total) * 100}%` }} />
            </div>
          )}
          <div className="mt-3 flex items-center gap-1.5" aria-label={`${daysOn} hari terisi`}>
            {st.days.slice(-7).map((d) => {
              const on = d.on || (d.day === st.day && done > 0);
              return (
                <span key={d.day} className={`grid h-7 flex-1 place-items-center rounded-lg text-xs font-bold ${on ? "bg-success text-white" : "bg-white text-muted ring-1 ring-line"} ${d.day === st.day ? "ring-2 ring-brand" : ""}`}>
                  {on ? "✓" : new Date(`${d.day}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "narrow", timeZone: "UTC" })}
                </span>
              );
            })}
          </div>
          {st.days.length > 7 && <p className="mt-1.5 text-xs text-muted">{daysOn} hari terisi dalam 30 hari terakhir.</p>}
          {WAKTU_KEYS.map((w) => {
            const l = today.filter((r) => r.waktu === w);
            if (!l.length) return null;
            return (
              <div key={w} className="mt-4">
                <h3 className="text-xs font-bold text-muted">
                  {WAKTU_EMOJI[w]} {waktuOf(faith, w)}
                </h3>
                <ul className="mt-1.5 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
                  {l.map((r) => (
                    <Row key={r.id} {...rowProps(r)} />
                  ))}
                </ul>
              </div>
            );
          })}
          {total > 0 && done >= total && <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-center text-sm font-semibold text-success">Amalan hari ini lengkap. Semoga hajatmu dimudahkan ✨</p>}
          {later.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs font-bold text-muted">📅 Jadwal berikutnya</h3>
              <ul className="mt-1.5 divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
                {later.map((r) => (
                  <Row key={r.id} {...rowProps(r)} when={r.next ? hariOf(r.next, st.day) : "Sesuai kalender"} />
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-xs text-muted">Hari yang terlewat tidak mengulang dari nol. Lanjut saja besok.</p>
        </section>
      )}

      <section>
        <h2 className="text-lg font-bold text-heading">Punya hajat apa?</h2>
        <p className="text-sm text-muted">Pilih satu. Doa, amalan, waktu, dan jumlahnya langsung muncul.</p>
        {saran.length > 0 && (
          <ul className="mt-3 space-y-2">
            {saran.map((s) => {
              const on = pick?.k === s.hajat && pick.dream === s.dream;
              return (
                <li key={s.hajat}>
                  <button type="button" data-no-busy aria-pressed={on} onClick={() => choose(s.hajat, s.dream)} className={`flex w-full items-center gap-3 rounded-2xl p-3.5 text-left ${on ? "bg-brand text-white" : "bg-gold-soft/60 text-heading ring-1 ring-gold/40"}`}>
                    <span className="text-xl">{hajatOf(s.hajat)!.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-sm">{hajatOf(s.hajat)!.label}</b>
                      <span className={`line-clamp-1 text-xs ${on ? "text-white/80" : "text-muted"}`}>{s.from}</span>
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 -rotate-90" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <Pilihan faith={faith} pick={pick?.k ?? null} choose={choose} />
        <div ref={card} className="scroll-mt-20">
          {pick && (
            <div className="mt-3">
              <HajatCard key={`${faith}${pick.k}${pick.dream ?? ""}`} ctx={cx} keys={[pick.k]} id="pilih" tetap dream={pick.dream ? { id: pick.dream } : undefined} />
            </div>
          )}
        </div>
        {ai !== "off" && <Racik key={faith} ai={ai} ctx={cx} />}
      </section>

      <Rutin faith={faith} day={st.day} mine={mine} add={add} remind={remind} />
    </div>
  );
}

function Row({ r, own, faith, open, toggle, tick, drop, move, remind, belled, play, when }: { r: AmalanRow; own: OwnItem[]; faith: Faith; open: boolean; toggle: () => void; tick: (r: AmalanRow, s: string[]) => void; drop: (r: AmalanRow) => void; move: (r: AmalanRow, w: Waktu) => void; remind: (k: string) => void; belled: boolean; play?: () => void; /** Belum jadwalnya hari ini. */ when?: string }) {
  const done = isRowDone(r);
  const parts = partsOf(r.set_key);
  const title = titleFor(r.set_key, own);
  const why = r.dream ?? (r.hajat ? hajatOf(r.hajat)?.label : null);
  return (
    <li className={done ? "bg-success/5" : ""}>
      <div className="flex items-center gap-1 pr-2">
        {when ? (
          <span className="grid h-12 w-12 shrink-0 place-items-center text-xl">{emojiOf(r.set_key)}</span>
        ) : (
          <button type="button" data-no-busy role="checkbox" aria-checked={done} aria-label={`${title}, ${done ? "sudah" : "belum"}`} onClick={() => tick(r, done ? [] : (parts?.map((p) => p.k) ?? ["x"]))} className="grid h-14 w-12 shrink-0 place-items-center">
            <span className={`grid h-7 w-7 place-items-center rounded-full border-2 transition ${done ? "border-success bg-success text-white" : "border-gold/70 bg-white"}`}>{done && <Check className="h-4 w-4" strokeWidth={3} />}</span>
          </button>
        )}
        <button type="button" data-no-busy aria-expanded={open} onClick={toggle} className="min-w-0 flex-1 py-3 text-left">
          <b className={`line-clamp-2 text-sm ${done ? "text-muted" : "text-heading"}`}>{title}</b>
          <span className="line-clamp-1 text-xs text-muted">
            {when ?? (isSantai(r.set_key) ? "Saat perlu" : jumlahOf(r.set_key, r.target, own))}
            {why && ` · untuk ${why}`}
          </span>
        </button>
        {play && !when && !done && (
          <button type="button" data-no-busy onClick={play} aria-label={`Hitung ${title}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white">
            <Play className="h-4 w-4 fill-current" />
          </button>
        )}
        <button type="button" data-no-busy onClick={toggle} aria-label={`Rincian ${title}`} className="grid h-11 w-8 shrink-0 place-items-center text-muted">
          <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {parts && !when && (
        <div className="flex gap-1.5 px-3 pb-3">
          {parts.map((p) => {
            const on = r.slots.includes(p.k);
            return (
              <button key={p.k} type="button" data-no-busy aria-pressed={on} onClick={() => tick(r, on ? r.slots.filter((x) => x !== p.k) : [...r.slots, p.k])} className={`min-h-10 min-w-0 flex-1 rounded-xl px-0.5 text-xs font-semibold ${on ? "bg-success text-white" : "bg-paper text-heading ring-1 ring-line"}`}>
                {p.t}
              </button>
            );
          })}
        </div>
      )}
      {open && (
        <div className="px-4 pb-4">
          {r.dari && <p className="mb-2 rounded-xl bg-paper px-3 py-2 text-xs text-heading">{r.dari.t === "tantangan" ? "Tersambung dengan Tantanganmu. Cukup centang sekali, keduanya terisi." : r.dari.t === "kebiasaan" ? "Tersambung dengan Kebiasaanmu. Cukup centang sekali, keduanya terisi." : "Tercentang sendiri dari bacaan Al-Qur'an hari ini."}</p>}
          <AmalanDetail k={r.set_key} own={own} links={r.dari?.t !== "tantangan"} />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select value={r.waktu} aria-label="Waktu" onChange={(e) => move(r, e.target.value as Waktu)} className="input !w-auto !py-2 text-sm">
              {waktuKeys(faith).map((x) => (
                <option key={x} value={x}>
                  {WAKTU_EMOJI[x]} {waktuOf(faith, x)}
                </option>
              ))}
            </select>
            <button type="button" data-no-busy onClick={() => remind(r.set_key)} className="btn-ghost !py-2 text-sm">
              <Bell className="h-4 w-4" /> {belled ? "Ubah pengingat" : "Ingatkan"}
            </button>
            <button type="button" data-no-busy onClick={() => drop(r)} className="flex items-center gap-1 px-2 py-2 text-sm font-semibold text-muted">
              <X className="h-4 w-4" /> Lepas
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Semua hajat, dilipat supaya halaman tetap pendek. Bisa juga ditulis sendiri. */
function Pilihan({ faith, pick, choose }: { faith: Faith; pick: HajatKey | null; choose: (k: HajatKey) => void }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const found = q.trim().length > 2 ? matchHajat(q, faith, 4) : null;
  const l = hajatFor(faith);
  const MAIN: HajatKey[] = ["rezeki", "kendaraan", "rumah", "usaha", "utang", "jodoh", "sehat", "sedih"];
  const show = found?.length ? found.map((k) => hajatOf(k)!) : all ? l : MAIN.map((k) => hajatOf(k)!);
  return (
    <>
      <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={120} placeholder="Tulis hajatmu, misalnya: ingin punya motor" aria-label="Tulis hajatmu" className="input mt-3" />
      {found && !found.length && <p className="mt-2 text-sm text-muted">Belum ketemu yang pas. Pilih yang paling dekat di bawah ini.</p>}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {show.map((h) => (
          <button key={h.key} type="button" data-no-busy aria-pressed={pick === h.key} onClick={() => choose(h.key)} className={`flex min-h-14 items-center gap-2 rounded-2xl px-3 text-left text-sm font-semibold ${pick === h.key ? "bg-brand text-white" : "bg-white text-heading ring-1 ring-line"}`}>
            <span className="text-xl">{h.emoji}</span>
            <span className="leading-snug">{h.label}</span>
          </button>
        ))}
      </div>
      {!found?.length && (
        <button type="button" data-no-busy onClick={() => setAll(!all)} className="mt-2 py-2 text-sm font-semibold text-brand">
          {all ? "Tampilkan lebih sedikit" : `Lihat ${l.length - MAIN.length} hajat lainnya`}
        </button>
      )}
    </>
  );
}

/** Pro AI: cerita bebas menjadi susunan amalan. AI hanya memilih dari daftar yang bersumber, tidak menulis doa. */
function Racik({ ai, ctx }: { ai: RacikAccess; ctx: HajatCtx }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ pesan: string; butir: { key: string; w: Waktu; alasan: string }[] } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [off, setOff] = useState<string[]>([]);
  if (ai === "locked")
    return (
      <Link href="/beli/pro" className="mt-3 flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-sm ring-1 ring-line">
        <Sparkles className="h-4 w-4 shrink-0 text-brand" />
        <span className="min-w-0 flex-1 text-heading">
          <b className="block">Hajatmu lebih rumit?</b>
          <span className="text-muted">Ceritakan, lalu AI menyusunkan amalannya.</span>
        </span>
        <b className="shrink-0 text-xs text-brand">Pro AI ›</b>
      </Link>
    );
  const ask = async () => {
    setBusy(true);
    setRes(null);
    setOff([]);
    try {
      const r = await fetch("/api/ai/ikhtiar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, faith: ctx.faith }) });
      const j = (await r.json()) as { ai?: NonNullable<typeof res>; error?: string };
      if (j.ai) setRes(j.ai);
      else toast(j.error ?? "AI belum menjawab. Coba lagi.", "error");
    } catch {
      toast("Koneksi terputus. Coba lagi.", "error");
    }
    setBusy(false);
  };
  const chosen = res?.butir.filter((b) => !off.includes(b.key) && !ctx.mine.includes(b.key)) ?? [];
  const save = async () => {
    setBusy(true);
    const r = await addAmalan(chosen.map((b) => ({ key: b.key, w: b.w }))).catch(() => LOST);
    setBusy(false);
    if (!r.ok) return toast(r.error ?? "Belum tersimpan. Coba lagi.", "error");
    toast("Masuk ke Amalanku 🤲");
    setRes(null);
    setText("");
    router.refresh();
  };
  return (
    <div className="card mt-3 p-5">
      <h3 className="flex items-center gap-2 font-bold text-heading">
        <Sparkles className="h-4 w-4 text-brand" /> Ceritakan hajatmu
      </h3>
      <p className="mt-0.5 text-sm text-muted">AI memilihkan dari daftar doa dan amalan bersumber di sini. 1 kredit AI. Ceritanya tidak disimpan.</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={600} placeholder="Misalnya: usahaku sepi dua bulan, sewa ruko jatuh tempo, dan aku susah tidur." aria-label="Cerita hajatmu" className="input mt-3 min-h-24" />
      <button type="button" data-no-busy disabled={busy || text.trim().length < 10} onClick={ask} className="btn-ghost mt-2 w-full disabled:opacity-50">
        {busy && !res ? "Menyusun…" : "Susunkan amalanku"}
      </button>
      {res && (
        <div className="mt-4">
          <p className="text-sm text-heading">{res.pesan}</p>
          <ul className="mt-2 divide-y divide-line">
            {res.butir.map((b) => {
              const has = ctx.mine.includes(b.key);
              const on = has || !off.includes(b.key);
              return (
                <li key={b.key}>
                  <div className="flex items-start gap-3 py-3">
                    <button type="button" data-no-busy role="checkbox" aria-checked={on} aria-label={`Pilih ${titleFor(b.key)}`} disabled={has} onClick={() => setOff(on ? [...off, b.key] : off.filter((x) => x !== b.key))} className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 ${has ? "border-success bg-success text-white" : on ? "border-brand bg-brand text-white" : "border-line"}`}>
                      {on && <Check className="h-4 w-4" strokeWidth={3} />}
                    </button>
                    <button type="button" data-no-busy onClick={() => setOpen(open === b.key ? null : b.key)} className="min-w-0 flex-1 text-left">
                      <b className="block text-sm text-heading">
                        {emojiOf(b.key)} {titleFor(b.key)}
                      </b>
                      <span className="block text-xs text-muted">
                        {waktuOf(ctx.faith, b.w)} · {jumlahOf(b.key)}
                      </span>
                      <span className="mt-0.5 block text-sm text-ink">{b.alasan}</span>
                    </button>
                  </div>
                  {open === b.key && (
                    <div className="pb-4">
                      <AmalanDetail k={b.key} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" data-no-busy disabled={busy || !chosen.length} onClick={save} className="btn-primary mt-2 w-full disabled:opacity-50">
            Lakukan yang dipilih ({chosen.length})
          </button>
        </div>
      )}
    </div>
  );
}

/** Amalan rutin: puasa Senin Kamis, Dhuha, Tahajud, dan padanannya di agama lain. */
function Rutin({ faith, day, mine, add, remind }: { faith: Faith; day: string; mine: string[]; add: (x: NewAmalan) => void; remind: (k: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const l = deedsOf(faith).filter((d) => d.rutin);
  const soon = l
    .filter((d) => d.weekdays || d.hijri)
    .map((d) => ({ d, on: nextDay(d, day) }))
    .filter((x) => x.on)
    .sort((a, b) => a.on!.localeCompare(b.on!))[0];
  const show = all ? l : l.filter((d) => !d.hijri).slice(0, 7);
  return (
    <section>
      <h2 className="text-lg font-bold text-heading">{faith === "islam" ? "Amalan sunnah" : faith === "umum" ? "Latihan rutin" : `Amalan rutin ${FAITHS[faith]}`}</h2>
      <p className="text-sm text-muted">Waktu, jumlah, cara, dan sumbernya. Pilih yang sanggup kamu jaga.</p>
      {soon && (
        <p className="mt-3 rounded-2xl bg-brand/5 px-4 py-3 text-sm text-heading">
          {soon.d.emoji} Terdekat: <b>{soon.d.name}</b>, {hariOf(soon.on!, day).toLowerCase()}
        </p>
      )}
      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {show.map((d) => {
          const k = `a:${d.key}`;
          const has = mine.includes(k);
          return (
            <li key={k}>
              <button type="button" data-no-busy aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <span className="text-xl">{d.emoji}</span>
                <span className="min-w-0 flex-1">
                  <b className="line-clamp-2 text-sm text-heading">{d.name}</b>
                  <span className="mt-0.5 line-clamp-1 text-xs text-muted">{jadwalOf(d)}</span>
                </span>
                {has && <Check className="h-4 w-4 shrink-0 text-success" strokeWidth={3} />}
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition ${open === k ? "rotate-180" : ""}`} />
              </button>
              {open === k && (
                <div className="px-4 pb-5">
                  <AmalanDetail k={k} />
                  <div className="mt-4 flex gap-2">
                    {has ? (
                      <p className="flex flex-1 items-center gap-2 text-sm font-semibold text-success">
                        <Check className="h-4 w-4" strokeWidth={3} /> Sudah di Amalanku
                      </p>
                    ) : (
                      <button type="button" data-no-busy onClick={() => add({ key: k, w: d.waktu })} className="btn-primary flex-1">
                        <Plus className="h-4 w-4" /> Masukkan ke Amalanku
                      </button>
                    )}
                    <button type="button" data-no-busy onClick={() => remind(k)} className="btn-ghost">
                      <Bell className="h-4 w-4" /> Ingatkan
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!all && l.length > show.length && (
        <button type="button" data-no-busy onClick={() => setAll(true)} className="mt-2 py-2 text-sm font-semibold text-brand">
          Lihat {l.length - show.length} amalan lainnya
        </button>
      )}
    </section>
  );
}
