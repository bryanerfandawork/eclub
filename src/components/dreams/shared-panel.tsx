import Link from "next/link";
import { CheckCircle2, Circle, Lock, Users, X } from "lucide-react";
import { removeFromDream, respondDream, toggleSharedAction } from "@/app/actions/shared-dreams";
import { compactRupiah, monthsUntil, rupiah } from "@/lib/format";
import type { SharedView } from "@/lib/shared-dreams";
import { ContribForm, InviteForm, SharedActionForm } from "./shared-forms";
import { AskAi } from "@/components/ai/ask-ai";

type PocketOpt = { id: string; name: string };

const when = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

/** Patungan adil: sisa target dibagi jumlah orang dan sisa bulan. */
export function fairShare(v: SharedView) {
  const people = v.members.filter((m) => m.status !== "pending").length || 1;
  const remaining = Math.max(0, (v.dream.target_amount ?? 0) - v.dream.saved_amount);
  const months = monthsUntil(v.dream.target_date);
  if (!v.dream.target_amount || !months || !remaining) return null;
  return { people, perPerson: Math.ceil(remaining / people / months) };
}

/** Kartu "Mimpi bersama": anggota & setoran masing-masing, ajak teman, catat setoran, riwayat. */
export function SharedPanel({ v, dreamId, me, canInvite, limit, pockets, isPro }: { v: SharedView | null; dreamId: string; me: string; canInvite: boolean; limit: number | null; pockets: PocketOpt[]; isPro: boolean }) {
  const isOwner = !v || v.role === "owner";
  const members = v?.members ?? [];
  const joined = members.filter((m) => m.status !== "pending");
  const shared = members.length > 1;
  const counted = members.filter((m) => m.status !== "owner").reduce((s, m) => s + m.total, 0);
  const ownerTotal = v ? Math.max(0, v.dream.saved_amount - counted) : 0;
  const fair = v ? fairShare(v) : null;
  const invited = members.filter((m) => m.status !== "owner").length;

  return (
    <section id="bersama" className="card scroll-mt-20 p-5 lg:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-heading">
          <Users className="h-5 w-5 text-gold" /> Mimpi bersama
        </h2>
        {shared && <span className="text-xs text-muted">{joined.length} orang</span>}
      </div>
      {!shared && <p className="mt-1 text-sm text-muted">Liburan bareng sahabat, jalan-jalan sekeluarga, atau beli hadiah patungan? Ajak teman lewat username. Masing-masing catat setoran & di mana uangnya disimpan.</p>}

      {shared && (
        <ul className="mt-3 divide-y divide-line">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 py-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold-soft text-xs font-bold text-heading">{m.name.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-heading">
                  {m.name} {m.user_id === me && <span className="font-normal text-muted">(Anda)</span>}
                </p>
                <p className="text-xs text-muted">{m.status === "owner" ? "Pemilik mimpi" : m.status === "pending" ? "Menunggu diterima" : m.username ? `@${m.username}` : "Anggota"}</p>
              </div>
              <span className="text-sm font-bold text-heading">{m.status === "pending" ? "-" : compactRupiah(m.status === "owner" ? ownerTotal : m.total)}</span>
              {m.status !== "owner" && (isOwner || m.user_id === me) && (
                <form action={removeFromDream} data-confirm={m.user_id === me ? "Yakin keluar dari mimpi ini? Setoran Anda tetap tercatat." : `Keluarkan ${m.name} dari mimpi ini?`}>
                  <input type="hidden" name="dream_id" value={dreamId} />
                  <input type="hidden" name="user_id" value={m.user_id} />
                  <button className="rounded-lg p-1 text-muted hover:text-danger" aria-label="Keluarkan">
                    <X className="h-4 w-4" />
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {fair && joined.length > 1 && (
        <p className="mt-3 rounded-xl bg-gold-soft px-3 py-2 text-sm text-heading">
          🤝 Patungan adil: <b>{rupiah(fair.perPerson)}</b>/orang/bulan ({fair.people} orang) supaya tercapai tepat waktu.
        </p>
      )}
      {isPro && shared && (
        <AskAi className="mt-3" q={`Bantu atur rencana patungan mimpi bersama "${v?.dream.title}": target ${rupiah(v?.dream.target_amount ?? 0)}, sudah terkumpul ${rupiah(v?.dream.saved_amount ?? 0)}, ${joined.length} orang. Setoran per orang: ${joined.map((m) => `${m.name} ${rupiah(m.status === "owner" ? ownerTotal : m.total)}`).join(", ")}. Sarankan pembagian yang adil, jadwal setor, dan cara menjaga semangat bersama.`}>
          Saran patungan AI
        </AskAi>
      )}

      {isOwner &&
        (canInvite && (limit == null || invited < limit) ? (
          <InviteForm dreamId={dreamId} />
        ) : !canInvite ? (
          <Link href="/fitur-plus" className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-gold px-3 py-2.5 text-sm font-semibold text-heading hover:bg-gold-soft">
            <Lock className="h-4 w-4 text-gold" /> Ajak teman ke mimpi ini dengan Plus
          </Link>
        ) : (
          <p className="mt-3 text-xs text-muted">Sudah {invited} teman (batas paket Anda).</p>
        ))}

      {shared && v && v.role !== "pending" && (
        <>
          <h3 className="mt-5 text-sm font-bold text-heading">Catat setoran saya</h3>
          <ContribForm dreamId={dreamId} pockets={pockets} canTake={(members.find((m) => m.user_id === me)?.total ?? 0) > 0} />
          {v.contribs.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-bold text-heading">Riwayat setoran</h3>
              <ul className="mt-2 space-y-2">
                {v.contribs.slice(0, 15).map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <b className="text-heading">{c.name}</b> {c.amount > 0 ? "menabung" : "mengambil"}
                      {c.place && <span className="text-muted"> · di {c.place}</span>}
                      {c.note && <span className="block truncate text-xs text-muted">“{c.note}”</span>}
                    </span>
                    <span className="shrink-0 text-right">
                      <b className={c.amount > 0 ? "text-success" : "text-danger"}>{c.amount > 0 ? "+" : "−"}{compactRupiah(Math.abs(c.amount))}</b>
                      <span className="block text-[11px] text-muted">{when(c.created_at)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

/** Halaman mimpi milik teman (saya anggota atau baru diajak). */
export function SharedDreamPage({ v, me, pockets, isPro }: { v: SharedView; me: string; pockets: PocketOpt[]; isPro: boolean }) {
  const d = v.dream;
  const owner = v.members.find((m) => m.status === "owner");
  const pct = d.target_amount ? Math.min(100, Math.round((d.saved_amount / d.target_amount) * 100)) : 0;
  const done = v.actions.filter((a) => a.done).length;
  return (
    <>
      <Link href="/goals" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-heading">
        ‹ Mimpi saya
      </Link>
      <section className="relative animate-rise overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-lift lg:p-8">
        <div className="pointer-events-none absolute -right-20 -bottom-24 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-gold">🤝 Mimpi bersama · {d.category}</span>
        <h1 className="mt-3 max-w-2xl text-2xl font-bold tracking-tight lg:text-3xl">{d.title}</h1>
        <p className="mt-1 text-sm text-white/70">Dibuat oleh {owner?.name ?? "teman"}</p>
        {d.why && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">“{d.why}”</p>}
        {d.target_amount ? (
          <div className="mt-6 max-w-xl">
            <div className="mb-2 flex flex-wrap items-end justify-between gap-x-3">
              <span className="text-2xl font-bold">{rupiah(d.saved_amount)}</span>
              <span className="text-sm text-white/60">dari {rupiah(d.target_amount)}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(pct, 2)}%` }} />
            </div>
          </div>
        ) : null}
      </section>

      {v.role === "pending" ? (
        <section className="card mt-6 p-5 text-center">
          <p className="font-bold text-heading">{owner?.name ?? "Teman Anda"} mengajak Anda mewujudkan mimpi ini bersama.</p>
          <p className="mt-1 text-sm text-muted">Setelah ikut, Anda bisa mencatat setoran sendiri, melihat siapa sudah menabung berapa, dan mencentang langkah bersama. Gratis.</p>
          <div className="mt-4 flex justify-center gap-2">
            <form action={respondDream}>
              <input type="hidden" name="dream_id" value={d.id} />
              <input type="hidden" name="accept" value="1" />
              <button className="btn-gold">Terima & ikut</button>
            </form>
            <form action={respondDream}>
              <input type="hidden" name="dream_id" value={d.id} />
              <input type="hidden" name="accept" value="0" />
              <button className="btn-ghost">Tolak</button>
            </form>
          </div>
        </section>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-5 lg:gap-6">
          <section className="card p-5 lg:col-span-3 lg:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-heading">Langkah bersama</h2>
              <span className="text-xs text-muted">{done}/{v.actions.length} selesai</span>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {v.actions.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-2.5">
                  <form action={toggleSharedAction} data-cheer={a.done ? undefined : "mimpi"}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="dream_id" value={d.id} />
                    <button className="grid place-items-center" aria-label={a.done ? "Tandai belum" : "Tandai selesai"}>
                      {a.done ? <CheckCircle2 className="h-[22px] w-[22px] text-success" /> : <Circle className="h-[22px] w-[22px] text-line" strokeWidth={2.2} />}
                    </button>
                  </form>
                  <span className={`flex-1 text-[15px] ${a.done ? "text-muted line-through" : "text-ink"}`}>
                    {a.title}
                    {a.done && a.done_by && <span className="ml-1 text-xs text-muted no-underline">· {a.done_by}</span>}
                  </span>
                </li>
              ))}
            </ul>
            {v.actions.length === 0 && <p className="mt-2 text-sm text-muted">Belum ada langkah. Mis. “Cari tiket promo”, “Booking penginapan”.</p>}
            <SharedActionForm dreamId={d.id} />
          </section>
          <div className="lg:col-span-2">
            <SharedPanel v={v} dreamId={d.id} me={me} canInvite={false} limit={0} pockets={pockets} isPro={isPro} />
          </div>
        </div>
      )}
    </>
  );
}
