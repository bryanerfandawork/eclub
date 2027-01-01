"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardList, Loader2, Lock, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { addOrderTask, editOrderTask, orderTaskOptions, type NoTarget } from "@/app/actions/order-task";
import { TaskFields } from "@/components/team/forms";
import type { AiState } from "@/components/shop/ai-write";
import { levelName, type WsKind } from "@/lib/activity";
import { headText, HEAD_RE } from "@/lib/checklist";
import { todayJakarta } from "@/lib/format";
import { orderDetail, orderPoints, orderTitle, type OrderForTask, type TaskTarget } from "@/lib/order-task";
import { parseLine, PROOF_KINDS } from "@/lib/proof";
import { toast } from "@/components/toast";
import { useBackGuard } from "@/lib/use-back-guard";

const newRef = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
/** Pilihan terakhir diingat di HP ini, jadi pesanan berikutnya tinggal simpan. */
const LAST = "eclub_pesanan_tugas";
type Last = { ws?: string; section?: string; assignee?: string };
const readLast = (): Last => { try { return JSON.parse(localStorage.getItem(LAST) ?? "{}") as Last; } catch { return {}; } };

/** Tombol "Tambahkan ke Aktivitas" + isiannya. Setelah disimpan, layar kembali ke tempat semula. */
export function OrderTask({ order, ai, onOpen, onSaved, className = "btn-ghost w-full py-3" }: { order: OrderForTask; ai: AiState; onOpen?: (open: boolean) => void; onSaved?: () => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState<string[]>([]);
  const toggle = (v: boolean) => { onOpen?.(v); setOpen(v); };
  return (
    <>
      {made.map((m, i) => <p key={i} className="flex items-start gap-2 rounded-xl bg-success/10 px-3 py-2 text-left text-sm text-heading"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {m}</p>)}
      <button type="button" onClick={() => toggle(true)} className={className}><ClipboardList className="h-4 w-4" /> {made.length ? "Tambah tugas lagi" : "Tambahkan ke Aktivitas"}</button>
      {open && <TaskSheet order={order} ai={ai} onClose={() => toggle(false)} onSaved={(m) => { setMade((l) => [...l, m]); onSaved?.(); }} />}
    </>
  );
}

function TaskSheet({ order, ai, onClose, onSaved }: { order: OrderForTask; ai: AiState; onClose: () => void; onSaved: (msg: string) => void }) {
  const leave = useBackGuard(onClose);
  const [list, setList] = useState<TaskTarget[] | null>(null);
  const [why, setWhy] = useState<NoTarget>("owner");
  const [err, setErr] = useState("");
  const load = async () => {
    setErr("");
    const r = await orderTaskOptions(order.id).catch(() => ({ error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof orderTaskOptions>>);
    if (r.list) { setWhy(r.why ?? "owner"); setList(r.list); }
    else setErr(r.error ?? "Belum berhasil. Coba lagi.");
  };
  useEffect(() => {
    void load();
    // Cukup sekali saat isian dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 text-left backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Tambahkan ke Aktivitas">
      <div className="max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-4 sm:rounded-3xl sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div><h2 className="text-lg font-bold text-heading">Tambahkan ke Aktivitas</h2><p className="text-xs text-muted">Pesanan #{order.code} · {order.name}</p></div>
          <button type="button" onClick={leave} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        {err ? (
          <div className="space-y-3 py-4 text-center"><p className="text-sm text-danger">{err}</p><button type="button" onClick={load} className="btn-ghost">Coba lagi</button></div>
        ) : !list ? (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Membuka Aktivitas…</p>
        ) : !list.length ? (
          <div className="py-6 text-center text-sm text-muted">
            <p className="font-bold text-heading">{why === "not_member" ? "Anda belum jadi anggota Aktivitas bisnis ini" : "Belum ada Aktivitas yang terhubung"}</p>
            <p className="mt-1">{why === "owner" ? "Centang Aktivitas yang mengerjakan bisnis ini di Bisnisku › Terhubung. Cukup sekali." : why === "not_member" ? "Minta pemilik bisnis mengajak Anda ke Aktivitasnya. Setelah itu pesanan bisa ditambahkan dari sini." : "Minta pemilik bisnis menghubungkannya di Bisnisku › Terhubung."}</p>
            {why === "owner" && <Link href="/bisnis/terhubung" className="btn-primary mt-4 inline-flex">Buka Terhubung</Link>}
          </div>
        ) : (
          <TaskForm order={order} ai={ai} list={list} onDone={(m) => { onSaved(m); leave(); }} />
        )}
      </div>
    </div>
  );
}

function TaskForm({ order, ai, list, onDone }: { order: OrderForTask; ai: AiState; list: TaskTarget[]; onDone: (msg: string) => void }) {
  const today = todayJakarta();
  const [last] = useState(readLast);
  const [ws, setWs] = useState(() => list.find((w) => w.id === last.ws)?.id ?? list[0].id);
  const [into, setInto] = useState<"new" | "old">("new");
  const [points, setPoints] = useState<string[]>(() => orderPoints(order.items));
  const [tpl, setTpl] = useState("");
  const [due, setDue] = useState("");
  const [plan, setPlan] = useState(today);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef(newRef());
  const w = list.find((x) => x.id === ws) ?? list[0];
  const same = last.ws === w.id;
  const pickTemplate = (id: string) => {
    const t = w.templates.find((x) => x.id === id);
    if (!t) return;
    setPoints((p) => [...p.filter((x) => x.trim()), ...(t.items ?? []).map(String)]);
    setTpl(id);
  };
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const val = (k: string) => String(f.get(k) ?? "");
    const items = points.map((x) => x.trim()).filter(Boolean);
    if (into === "old" && !items.length) return setErr("Isi minimal satu poin.");
    setBusy(true);
    setErr("");
    const r = await addOrderTask(order.id, into === "old"
      ? { ref: ref.current, ws: w.id, task: val("task"), items, template: tpl }
      : { ref: ref.current, ws: w.id, section: val("section_id"), title: val("title"), description: val("description"), assignee: val("assignee"), helpers: f.getAll("helpers").map(String), plan, due, important: f.get("important") === "on", acc: f.get("need_approval") === "on", items, template: tpl },
    ).catch(() => ({ error: "Koneksi terputus. Tekan Simpan lagi, tugasnya tidak akan dobel." }) as Awaited<ReturnType<typeof addOrderTask>>);
    setBusy(false);
    if (!r.task) return setErr(r.error ?? "Belum tersimpan. Coba lagi.");
    if (into === "new") try { localStorage.setItem(LAST, JSON.stringify({ ws: w.id, section: val("section_id"), assignee: val("assignee") } satisfies Last)); } catch {}
    onDone(into === "old" ? `${items.length} poin masuk ke "${w.tasks.find((t) => t.id === val("task"))?.title ?? "tugas"}" di ${w.name}` : `Tugas "${val("title")}" masuk ke ${w.name}`);
  }
  const pill = (on: boolean) => `rounded-xl px-2 py-2 text-xs font-semibold ${on ? "bg-white text-heading shadow-soft" : "text-muted"}`;
  return (
    <form onSubmit={submit} className="space-y-3" data-no-busy>
      <label className="block">
        <span className="text-xs text-muted">Aktivitas *</span>
        <select value={w.id} onChange={(e) => { setWs(e.target.value); setTpl(""); setInto("new"); }} className="input text-sm">
          {list.map((x) => <option key={x.id} value={x.id}>{x.icon ? `${x.icon} ` : ""}{x.name}</option>)}
        </select>
      </label>
      {w.tasks.length > 0 && (
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-paper p-1">
          <button type="button" onClick={() => setInto("new")} className={pill(into === "new")}>Buat tugas baru</button>
          <button type="button" onClick={() => setInto("old")} className={pill(into === "old")}>Masuk ke tugas yang ada</button>
        </div>
      )}
      {into === "old" ? (
        <label className="block">
          <span className="text-xs text-muted">Tugas *</span>
          <select name="task" required defaultValue="" className="input text-sm">
            <option value="" disabled>Pilih tugas</option>
            {w.tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
          <span className="mt-0.5 block text-[11px] text-muted">Poin di bawah ditambahkan ke tugas itu, dengan judul #{order.code} · {order.name}.</span>
        </label>
      ) : (
        <>
          <label className="block">
            <span className="text-xs text-muted">Judul tugas * (bisa diubah)</span>
            <input name="title" required maxLength={160} defaultValue={orderTitle(order)} className="input text-sm" />
          </label>
          <TaskFields
            key={w.id}
            people={w.people}
            sections={w.sections.length ? w.sections : null}
            goals={[]}
            level={`Kartu ${levelName({ kind: w.kind as WsKind, act_type: w.act_type, level_label: w.level_label })}`}
            collab
            acc={w.acc}
            d={{ assignee_id: (same && w.people.find((p) => p.id === last.assignee)?.id) || (w.people.length === 1 ? w.people[0].id : null), section_id: (same && w.sections.find((s) => s.id === last.section)?.id) || (w.sections.length === 1 ? w.sections[0].id : null) }}
          />
          <div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="text-xs text-muted">Mulai dikerjakan</span><input type="date" value={plan} min={today} onChange={(e) => setPlan(e.target.value || today)} className="input text-sm" /></label>
              <label className="block"><span className="text-xs text-muted">Deadline *</span><input type="date" required value={due} min={plan} onChange={(e) => setDue(e.target.value)} className="input text-sm" /></label>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {([["Besok", 1], ["3 hari lagi", 3], ["1 minggu", 7], ["2 minggu", 14]] as const).map(([t, n]) => { const d = todayJakarta(n); return <button key={n} type="button" onClick={() => { setDue(d); if (plan > d) setPlan(d); }} className={`rounded-full border px-3 py-1.5 text-xs ${due === d ? "border-brand bg-brand/5 font-bold text-brand" : "border-line text-heading"}`}>{t}</button>; })}
            </div>
          </div>
        </>
      )}
      <Points points={points} setPoints={setPoints} />
      <div className="flex flex-wrap items-center gap-2">
        <TemplatePick w={w} onPick={pickTemplate} />
        <AiPoints ai={ai} order={order.id} onPoints={(x) => setPoints((p) => [...p.filter((y) => y.trim()), ...x])} />
      </div>
      {into === "new" && (
        <label className="block"><span className="text-xs text-muted">Detail</span><textarea name="description" rows={3} maxLength={2000} defaultValue={orderDetail(order)} className="input text-sm" /></label>
      )}
      {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
      <button disabled={busy} className="btn-primary w-full py-3 text-base disabled:opacity-60">{busy && <Loader2 className="h-5 w-5 animate-spin" />} Simpan ke Aktivitas</button>
    </form>
  );
}

/** Template checklist milik Aktivitas itu. Belum ada: ditunjukkan tempat membuatnya. */
function TemplatePick({ w, onPick }: { w: TaskTarget; onPick: (id: string) => void }) {
  if (!w.templates.length) return <p className="w-full text-xs text-muted">📋 Belum ada template. Buka satu tugas di {w.name}, isi poinnya, lalu simpan sebagai template. Setelah itu bisa dipilih di sini.</p>;
  return (
    <select value="" onChange={(e) => onPick(e.target.value)} className="input w-auto max-w-full flex-1 py-2 text-sm" aria-label="Ambil poin dari template">
      <option value="">📋 Ambil poin dari template…</option>
      {w.templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.items?.length ?? 0} poin)</option>)}
    </select>
  );
}

/** Tugas yang sudah dibuat dari pesanan: ubah judul atau tambah poin, juga dari template (SQL 159). */
export function TaskEdit({ order, task, ws, title }: { order: string; task: string; ws: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-paper hover:text-brand" aria-label={`Ubah tugas ${title}`}><Pencil className="h-4 w-4" /></button>
      {open && <EditSheet order={order} task={task} ws={ws} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

function EditSheet({ order, task, ws, title, onClose }: { order: string; task: string; ws: string; title: string; onClose: () => void }) {
  const leave = useBackGuard(onClose);
  const router = useRouter();
  const [name, setName] = useState(title);
  const [points, setPoints] = useState<string[]>([]);
  const [tpl, setTpl] = useState("");
  const [w, setW] = useState<TaskTarget | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { orderTaskOptions(order).then((r) => setW(r.list?.find((x) => x.id === ws) ?? null)).catch(() => {}); }, [order, ws]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await editOrderTask(order, task, { title: name, items: points, template: tpl }).catch(() => ({ error: "Koneksi terputus. Coba lagi." }) as Awaited<ReturnType<typeof editOrderTask>>);
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "Belum tersimpan. Coba lagi.");
    toast("Tugas diperbarui ✓");
    leave();
    router.refresh();
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 text-left backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Ubah tugas">
      <form onSubmit={save} data-no-busy className="max-h-[92dvh] w-full max-w-lg animate-rise space-y-3 overflow-y-auto rounded-t-3xl bg-white p-4 sm:rounded-3xl sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-heading">Ubah tugas</h2>
          <button type="button" onClick={leave} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper" aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        <label className="block"><span className="text-xs text-muted">Judul tugas *</span><input value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} className="input text-sm" /></label>
        <Points points={points} setPoints={setPoints} label="Poin tambahan" />
        {w && <TemplatePick w={w} onPick={(id) => { const t = w.templates.find((x) => x.id === id); if (t) { setPoints((p) => [...p.filter((x) => x.trim()), ...(t.items ?? []).map(String)]); setTpl(id); } }} />}
        {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{err}</p>}
        <button disabled={busy} className="btn-primary w-full py-3 disabled:opacity-60">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Simpan</button>
      </form>
    </div>
  );
}

/** Daftar poin yang bisa diubah. Pengaturan dari template (bukti, CC, deadline) tetap ikut dan ditampilkan sebagai keterangan. */
function Points({ points, setPoints, label = "Poin yang dikerjakan" }: { label?: string; points: string[]; setPoints: React.Dispatch<React.SetStateAction<string[]>> }) {
  return (
    <div>
      <p className="text-xs text-muted">{label} ({points.filter((x) => x.trim() && !HEAD_RE.test(x)).length})</p>
      <ul className="mt-1 space-y-1.5">
        {points.map((x, i) => {
          const head = HEAD_RE.test(x);
          const m = parseLine(x);
          const tail = head ? "" : x.trim().slice(m.title.length);
          const set = (v: string) => setPoints((l) => l.map((y, k) => (k === i ? (head ? `# ${v}` : v + tail) : y)));
          const info = [m.kind ? `bukti ${PROOF_KINDS[m.kind].label.toLowerCase()}` : "", m.cc ? "ada CC" : "", m.due !== null ? (m.due ? `deadline +${m.due} hari` : "deadline hari itu") : ""].filter(Boolean).join(" · ");
          return (
            <li key={i} className="flex items-center gap-1.5">
              <span className="w-5 shrink-0 text-center text-muted" aria-hidden>{head ? "▾" : "☐"}</span>
              <span className="min-w-0 flex-1">
                <input value={head ? headText(x) : tail ? m.title : x} onChange={(e) => set(e.target.value)} maxLength={160 - tail.length} className={`input py-2 text-sm ${head ? "font-bold" : ""}`} aria-label={`Poin ${i + 1}`} placeholder="Tulis poinnya" />
                {info && <span className="block text-[11px] text-muted">{info}</span>}
              </span>
              <button type="button" onClick={() => setPoints((l) => l.filter((_, k) => k !== i))} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:text-danger" aria-label={`Hapus poin ${i + 1}`}><Trash2 className="h-4 w-4" /></button>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => setPoints((l) => [...l, ""])} className="mt-1.5 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand"><Plus className="h-3.5 w-3.5" /> Tambah poin</button>
    </div>
  );
}

/** Pro AI: langkah kerja disusun dari isi pesanan. Paket lain melihat tombolnya terkunci. */
function AiPoints({ ai, order, onPoints }: { ai: AiState; order: string; onPoints: (x: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (ai === "off") return null;
  if (ai === "locked") return <Link href="/paket" className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-muted hover:text-brand"><Lock className="h-3.5 w-3.5" /> Langkah kerja disusun AI · Pro AI</Link>;
  const ask = async () => {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/ai/pesanan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ order }) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { points?: string[]; error?: string } | null;
    setBusy(false);
    if (!d?.points) return setErr(d?.error ?? "Koneksi terputus. Coba lagi.");
    onPoints(d.points);
  };
  return (
    <div>
      <button type="button" disabled={busy} onClick={ask} className="flex min-h-10 items-center gap-1.5 rounded-full bg-gold-soft px-4 text-xs font-bold text-brand-deep disabled:opacity-60">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-gold" />} {busy ? "Menyusun langkah…" : "Susun langkah kerja (1 kredit)"}</button>
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
    </div>
  );
}
