"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Sparkles, Trash2, X, Zap } from "lucide-react";
import { applyMeetingPlan } from "@/app/actions/meeting";
import { toast } from "@/components/toast";
import { askConfirm } from "@/components/confirm";
import { KIND_META, type Proposal } from "@/lib/meeting-shared";
import { newKey, parseFollowups } from "@/lib/meeting-parse";
import { BackLayer } from "@/lib/back-layer";

type Opt = { id: string; name: string };
type PersonOpt = { id: string; name: string; u: string | null };
const DAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export type SheetProps = {
  ws: string;
  mid: string;
  me: string;
  today: string;
  level: string;
  people: PersonOpt[];
  attendees: string[];
  sections: Opt[];
  tasks: (Opt & { title: string })[];
  goals: Opt[];
  approval: boolean;
  manage: boolean;
  followup: string;
  ai: { on: boolean; pro: boolean; cost: number };
  /** Usulan dari penulis lain yang sedang diperiksa pengelola. */
  pending?: { id: string; data: Proposal }[];
  open?: boolean;
  label?: string;
};

/**
 * Lembar action plan: usulan dari pembaca Tindak lanjut (tanpa AI) atau dari AI (Pro AI).
 * Tiap usulan bisa diubah, dihapus, atau ditambah sendiri, lalu "Jadikan" sekaligus.
 */
export function ProposalSheet(props: SheetProps) {
  const { ws, mid, me, today, level, people, attendees, sections, tasks, goals, approval, manage, followup, ai, pending = [] } = props;
  const router = useRouter();
  const [open, setOpen] = useState(!!props.open);
  const [rows, setRows] = useState<Proposal[]>(() => pending.map((p) => ({ ...p.data, key: p.id, on: true })));
  const [busy, setBusy] = useState<"" | "ai" | "save">("");
  const [summary, setSummary] = useState("");
  const [err, setErr] = useState("");
  const reviewing = pending.length > 0;

  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const ctx = { today, me, people, sections, tasks, attendees, approval };
  const fromText = () => {
    const list = parseFollowups(followup, ctx);
    if (!list.length) {
      setErr('Kotak "Tindak lanjut" masih kosong. Tulis satu baris satu pekerjaan, mis. "@andi kirim proposal Jumat".');
      return;
    }
    setErr("");
    setRows((r) => [...r, ...list]);
  };
  const fromAi = async () => {
    setBusy("ai");
    setErr("");
    try {
      const res = await fetch("/api/ai/rapat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ws, mid }) });
      const j = (await res.json()) as { error?: string; proposals?: Proposal[]; summary?: string; topup?: boolean };
      if (!res.ok || !j.proposals) {
        setErr(j.error ?? "Gagal membuat action plan.");
        return;
      }
      setSummary(j.summary ?? "");
      setRows((r) => [...r, ...(j.proposals ?? [])]);
      if (!j.proposals.length) setErr("AI tidak menemukan pekerjaan baru di catatan ini.");
    } catch {
      setErr("Koneksi terputus. Coba lagi.");
    } finally {
      setBusy("");
    }
  };
  const blank = (kind: Proposal["kind"] = "task"): Proposal => ({ key: newKey(), on: true, kind, title: "", assignee: me, helpers: [], plan_date: today, due_date: today, section: "", repeat: "", days: [], items: "", date: today, start: "09:00", end: "", place: "", guests: attendees });
  const set = (key: string, patch: Partial<Proposal>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch, guessed: patch.guessed ?? r.guessed?.filter((g) => !Object.keys(patch).some((k) => GUESS_KEY[g] === k)) } : r)));
  const picked = rows.filter((r) => r.on);
  const newSecs = rows.filter((r) => r.kind === "section" && r.title.trim()).map((r) => r.title.trim());

  const save = async () => {
    if (!picked.length && !reviewing) return;
    const bad = picked.find((r) => !r.title.trim() && r.kind !== "item");
    if (bad) {
      setErr("Ada usulan yang judulnya masih kosong.");
      return;
    }
    if (reviewing && picked.length < rows.length && !(await askConfirm(`${rows.length - picked.length} usulan yang tidak dicentang akan ditolak. Lanjutkan?`, "Ya, lanjutkan"))) return;
    setBusy("save");
    setErr("");
    try {
      const res = await applyMeetingPlan(ws, mid, picked, pending.map((p) => p.id));
      if (!res.ok) {
        setErr(res.message);
        return;
      }
      toast(res.message);
      if (res.errors?.length) setErr(`Sebagian gagal: ${res.errors.join(" · ")}`);
      else {
        setRows([]);
        setOpen(false);
      }
      router.refresh();
    } catch {
      setErr("Gagal menyimpan. Coba lagi.");
    } finally {
      setBusy("");
    }
  };

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={reviewing ? "btn-gold text-sm" : "btn-primary w-full justify-center sm:w-auto"}>
        {reviewing ? `Periksa ${pending.length} usulan` : (props.label ?? "Susun action plan")}
      </button>
    );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => !busy && setOpen(false)}>
      <BackLayer onBack={() => !busy && setOpen(false)} />
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col rounded-t-3xl bg-paper shadow-xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-bold text-heading">{reviewing ? "Periksa usulan dari rapat" : "Action plan rapat"}</p>
            <p className="text-xs text-muted">{reviewing ? "Ubah bila perlu, lalu setujui. Yang tidak dicentang ditolak." : "Periksa & ubah usulannya, lalu jadikan tugas, tahapan, atau acara sekaligus."}</p>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white" aria-label="Tutup">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
          {!reviewing && (
            <div className="grid gap-2 sm:grid-cols-3">
              <button type="button" onClick={fromText} className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-white px-3 py-3 text-sm font-semibold text-heading hover:border-gold">
                <Zap className="h-4 w-4 text-gold" /> Buat dari Tindak lanjut
              </button>
              {ai.on && (
                <button
                  type="button"
                  onClick={ai.pro ? fromAi : () => router.push("/beli/pro")}
                  disabled={busy === "ai"}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-brand px-3 py-3 text-sm font-semibold text-white disabled:opacity-70"
                >
                  {busy === "ai" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {busy === "ai" ? "AI sedang membaca…" : ai.pro ? `Buatkan dengan AI${ai.cost ? ` · ${ai.cost} kredit` : ""}` : "AI action plan (Pro AI)"}
                </button>
              )}
              <button type="button" onClick={() => setRows((r) => [...r, blank()])} className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-white px-3 py-3 text-sm font-semibold text-muted hover:text-heading">
                <Plus className="h-4 w-4" /> Tambah sendiri
              </button>
            </div>
          )}
          {!reviewing && rows.length === 0 && (
            <div className="rounded-2xl bg-white p-4 text-xs text-muted">
              <b className="text-heading">Cara cepat tanpa AI:</b> tulis di kotak Tindak lanjut, satu baris satu pekerjaan.
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                <li>
                  <code>@andi kirim proposal Jumat</code> → tugas untuk Andi, tenggat Jumat
                </li>
                <li>
                  <code>[Promosi] @rina posting IG tiap Senin</code> → tugas rutin di {level.toLowerCase()} Promosi
                </li>
                <li>
                  <code>+ desain poster (bukti: foto)</code> → poin checklist untuk tugas di atasnya
                </li>
                <li>
                  <code>@budi cek stok ke tugas Belanja bulanan</code> → poin baru di tugas yang sudah ada
                </li>
                <li>
                  <code>rapat evaluasi Senin 10.00 di kantor</code> → acara + undangan
                </li>
                <li>
                  <code>{level.toLowerCase()} baru: Persiapan acara</code> → {level.toLowerCase()} baru
                </li>
              </ul>
            </div>
          )}
          {summary && (
            <p className="rounded-2xl border border-gold/40 bg-gold-soft/60 p-3 text-sm text-heading">
              <b>✨ Ringkasan AI:</b> {summary}
            </p>
          )}
          {rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 font-semibold text-heading">
                <input type="checkbox" checked={picked.length === rows.length} onChange={(e) => setRows((rs) => rs.map((r) => ({ ...r, on: e.target.checked })))} className="accent-brand" />
                Pilih semua
              </label>
              <span className="text-muted">
                {picked.length} dari {rows.length} dipilih
              </span>
              {!reviewing && (
                <button type="button" onClick={() => setRows((rs) => rs.filter((r) => !r.on))} className="ml-auto inline-flex items-center gap-1 font-semibold text-muted hover:text-danger">
                  <Trash2 className="h-3.5 w-3.5" /> Hapus yang dipilih
                </button>
              )}
            </div>
          )}
          {rows.map((r) => (
            <Card key={r.key} r={r} set={(p) => set(r.key, p)} drop={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} {...{ people, sections, tasks, goals, approval, level, newSecs }} />
          ))}
          {err && <p className="rounded-xl bg-danger/8 p-3 text-sm text-danger">{err}</p>}
        </div>

        <div className="border-t border-line bg-white px-4 py-3 sm:rounded-b-3xl sm:px-5">
          <button type="button" onClick={save} disabled={!!busy || (!picked.length && !reviewing)} className="btn-primary w-full justify-center disabled:opacity-50">
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {busy === "save" ? "Menyimpan…" : reviewing ? `Setujui ${picked.length} usulan` : manage ? `Jadikan ${picked.length} hasil rapat` : `Kirim ${picked.length} usulan ke pemilik/Pengelola`}
          </button>
          {!manage && !reviewing && <p className="mt-1.5 text-center text-[11px] text-muted">Anda penulis catatan rapat. Usulan akan dibuat setelah disetujui pemilik atau Pengelola.</p>}
        </div>
      </div>
    </div>
  );
}

const GUESS_KEY: Record<string, string> = { tenggat: "due_date", pengerjaan: "assignee", tanggal: "date", jam: "start" };

function Card({
  r, set, drop, people, sections, tasks, goals, approval, level, newSecs,
}: {
  r: Proposal;
  set: (p: Partial<Proposal>) => void;
  drop: () => void;
  people: PersonOpt[];
  sections: Opt[];
  tasks: Opt[];
  goals: Opt[];
  approval: boolean;
  level: string;
  newSecs: string[];
}) {
  const [more, setMore] = useState(!!(r.note || r.goal || r.important || r.need_approval || r.repeat));
  const g = (k: string) => r.guessed?.includes(k);
  const warn = "border-gold ring-2 ring-gold/30";
  const toggle = (list: string[] | undefined, id: string) => (list ?? []).includes(id) ? (list ?? []).filter((x) => x !== id) : [...(list ?? []), id];
  return (
    <div className={`rounded-2xl border bg-white p-3 sm:p-4 ${r.on ? "border-brand/25" : "border-line opacity-60"}`}>
      <div className="flex items-start gap-2">
        <input type="checkbox" checked={r.on} onChange={(e) => set({ on: e.target.checked })} className="mt-2.5 h-4 w-4 accent-brand" aria-label="Pilih" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex gap-2">
            <select value={r.kind} onChange={(e) => set({ kind: e.target.value as Proposal["kind"] })} className="input h-9 w-auto shrink-0 py-1 text-xs font-semibold" aria-label="Jenis">
              {(Object.keys(KIND_META) as Proposal["kind"][]).map((k) => (
                <option key={k} value={k}>
                  {KIND_META[k].emoji} {k === "section" ? `${level} baru` : KIND_META[k].label}
                </option>
              ))}
            </select>
            <button type="button" onClick={drop} className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:text-danger" aria-label="Hapus usulan">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          {r.kind !== "item" && (
            <input value={r.title} onChange={(e) => set({ title: e.target.value })} maxLength={r.kind === "section" ? 40 : 160} placeholder={r.kind === "section" ? `Nama ${level.toLowerCase()} baru` : r.kind === "agenda" ? "Nama acara" : "Nama tugas, mis. Kirim proposal ke klien"} className="input text-sm font-semibold" />
          )}
          {r.why && <p className="text-[11px] text-muted italic">💡 {r.why}</p>}

          {r.kind === "task" && (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="block">
                  <span className="text-[11px] text-muted">Dikerjakan {g("pengerjaan") && <b className="text-gold">· cek</b>}</span>
                  <select value={r.assignee ?? ""} onChange={(e) => set({ assignee: e.target.value })} className={`input py-1.5 text-sm ${g("pengerjaan") ? warn : ""}`}>
                    <option value="">Pilih…</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted">Mulai</span>
                  <input type="date" value={r.plan_date ?? ""} onChange={(e) => set({ plan_date: e.target.value })} className="input py-1.5 text-sm" />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted">Tenggat {g("tenggat") && <b className="text-gold">· ditebak</b>}</span>
                  <input type="date" value={r.due_date ?? ""} onChange={(e) => set({ due_date: e.target.value })} className={`input py-1.5 text-sm ${g("tenggat") ? warn : ""}`} />
                </label>
              </div>
              <div>
                <span className="text-[11px] text-muted">Ikut mengerjakan</span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {people
                    .filter((p) => p.id !== r.assignee)
                    .map((p) => {
                      const on = (r.helpers ?? []).includes(p.id);
                      return (
                        <button key={p.id} type="button" onClick={() => set({ helpers: toggle(r.helpers, p.id) })} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${on ? "bg-brand text-white" : "border border-line text-muted"}`}>
                          {on ? "✓ " : ""}
                          {p.name}
                        </button>
                      );
                    })}
                </div>
              </div>
              <label className="block">
                <span className="text-[11px] text-muted">{level}</span>
                <select value={r.section === "new:" ? "__new" : (r.section ?? "")} onChange={(e) => set({ section: e.target.value === "__new" ? "new:" : e.target.value })} className="input py-1.5 text-sm">
                  <option value="">Tanpa {level.toLowerCase()}</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      📌 {s.name}
                    </option>
                  ))}
                  {[...new Set([...newSecs, ...(r.section?.startsWith("new:") ? [r.section.slice(4)] : [])])]
                    .filter(Boolean)
                    .map((n) => (
                      <option key={n} value={`new:${n}`}>
                        ✨ {n} (baru)
                      </option>
                    ))}
                  <option value="__new">+ {level} baru…</option>
                </select>
                {r.section?.startsWith("new:") && (
                  <input value={r.section.slice(4)} onChange={(e) => set({ section: `new:${e.target.value.slice(0, 40)}` })} placeholder={`Nama ${level.toLowerCase()} baru`} className="input mt-1.5 py-1.5 text-sm" autoFocus={r.section === "new:"} />
                )}
              </label>
              <label className="block">
                <span className="text-[11px] text-muted">Checklist (satu baris satu poin) · # Judul grup · (bukti: foto) · (cc: @nama) · (deadline: +2 hari)</span>
                <textarea value={r.items ?? ""} onChange={(e) => set({ items: e.target.value })} rows={Math.min(8, Math.max(2, (r.items ?? "").split("\n").length + 1))} placeholder={"# Persiapan\nCetak banner (bukti: foto)\nKonfirmasi vendor (cc: @budi) (deadline: +2 hari)"} className="input text-sm" />
              </label>
              <button type="button" onClick={() => setMore((x) => !x)} className="text-xs font-semibold text-brand">
                {more ? "Sembunyikan detail" : "Detail lain: ulangi, penting, ACC, target, catatan ›"}
              </button>
              {more && (
                <div className="space-y-2 rounded-xl bg-paper p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-[11px] text-muted">Ulangi</span>
                      <select value={r.repeat ?? ""} onChange={(e) => set({ repeat: e.target.value as Proposal["repeat"] })} className="input py-1.5 text-sm">
                        <option value="">Sekali saja</option>
                        <option value="daily">🔁 Tiap hari</option>
                        <option value="days">🔁 Hari tertentu</option>
                        <option value="monthly">🔁 Tiap bulan</option>
                      </select>
                    </label>
                    {goals.length > 0 && (
                      <label className="block">
                        <span className="text-[11px] text-muted">Mendukung target</span>
                        <select value={r.goal ?? ""} onChange={(e) => set({ goal: e.target.value })} className="input py-1.5 text-sm">
                          <option value="">Tidak ada</option>
                          {goals.map((x) => (
                            <option key={x.id} value={x.id}>
                              🎯 {x.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  {r.repeat === "days" && (
                    <div className="flex flex-wrap gap-1.5">
                      {DAY_SHORT.map((d, i) => {
                        const on = (r.days ?? []).includes(i + 1);
                        return (
                          <button key={d} type="button" onClick={() => set({ days: on ? (r.days ?? []).filter((x) => x !== i + 1) : [...(r.days ?? []), i + 1].sort() })} className={`h-8 w-11 rounded-lg text-xs font-semibold ${on ? "bg-brand text-white" : "border border-line bg-white text-muted"}`}>
                            {d}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={!!r.important} onChange={(e) => set({ important: e.target.checked })} className="accent-brand" /> ⭐ Penting
                    </label>
                    {approval && (
                      <label className="flex items-center gap-1.5">
                        <input type="checkbox" checked={!!r.need_approval} onChange={(e) => set({ need_approval: e.target.checked })} className="accent-brand" /> 🟡 Perlu ACC atasan
                      </label>
                    )}
                  </div>
                  <textarea value={r.note ?? ""} onChange={(e) => set({ note: e.target.value })} rows={2} maxLength={2000} placeholder="Catatan / detail tugas (opsional)" className="input text-sm" />
                  <p className="text-[11px] text-muted">Bukti kerja & uang dari tugas mengikuti pengaturan aktivitas ini, sama seperti tugas biasa.</p>
                </div>
              )}
            </>
          )}

          {r.kind === "item" && (
            <>
              <label className="block">
                <span className="text-[11px] text-muted">Tambahkan ke tugas</span>
                <select value={r.task_id ?? ""} onChange={(e) => set({ task_id: e.target.value })} className="input py-1.5 text-sm">
                  <option value="">Pilih tugas yang sedang berjalan…</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] text-muted">Poin checklist baru (satu baris satu poin)</span>
                <textarea value={r.items ?? r.title} onChange={(e) => set({ items: e.target.value, title: e.target.value.split("\n")[0] ?? "" })} rows={2} placeholder="Cek harga minyak (cc: @rina) (bukti: foto)" className="input text-sm" />
              </label>
            </>
          )}

          {r.kind === "agenda" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <label className="col-span-3 block sm:col-span-1">
                  <span className="text-[11px] text-muted">Tanggal {g("tanggal") && <b className="text-gold">· ditebak</b>}</span>
                  <input type="date" value={r.date ?? ""} onChange={(e) => set({ date: e.target.value })} className={`input py-1.5 text-sm ${g("tanggal") ? warn : ""}`} />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted">Mulai {g("jam") && <b className="text-gold">· cek</b>}</span>
                  <input type="time" value={r.start ?? ""} onChange={(e) => set({ start: e.target.value })} className={`input py-1.5 text-sm ${g("jam") ? warn : ""}`} />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted">Selesai</span>
                  <input type="time" value={r.end ?? ""} onChange={(e) => set({ end: e.target.value })} className="input py-1.5 text-sm" />
                </label>
              </div>
              <input value={r.place ?? ""} onChange={(e) => set({ place: e.target.value })} maxLength={200} placeholder="Tempat atau link (Zoom/Meet)" className="input py-1.5 text-sm" />
              <div>
                <span className="text-[11px] text-muted">Diundang (dapat pengingat HP)</span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {people.map((p) => {
                    const on = (r.guests ?? []).includes(p.id);
                    return (
                      <button key={p.id} type="button" onClick={() => set({ guests: toggle(r.guests, p.id) })} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${on ? "bg-brand text-white" : "border border-line text-muted"}`}>
                        {on ? "✓ " : ""}
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          {r.kind === "section" && <p className="text-[11px] text-muted">Tugas lain di daftar ini bisa langsung dimasukkan ke {level.toLowerCase()} baru ini.</p>}
        </div>
      </div>
    </div>
  );
}
