"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookHeart, Camera, Crown, Loader2, MapPin, MessageCircle, Music, Moon, Plus, Sparkles, Trash2, UserPlus, Users, X, Feather } from "lucide-react";
import { toast } from "@/components/toast";
import { askConfirm } from "@/components/confirm";
import { shrink } from "@/components/shop/image-upload";
import { Cropper } from "@/components/linimasa/cropper";
import { momentToAcara, momentToCv, addComment, checkIn, deleteComment, deleteMoment, markSeen, postMoment, react, requestFriend, respondFriend, saveAutoKinds, unfriend, uploadTlPhoto, type MomentInput } from "@/app/actions/linimasa";
import { suggestFromMoment, SUGGEST_LABEL, type Suggestions } from "@/lib/linimasa-suggest";
import type { LinimasaState } from "@/lib/linimasa-server";
import { AUTO_KINDS, FEELINGS, FRIEND_MAX, KIND_STYLE, MEDIA, REACTIONS, ago, feelingOf, osmTile, partOfDay, reactionEmoji, type MediaType, type Moment, type Person, type Place, type ReactionKey } from "@/lib/linimasa";
import { BackLayer } from "@/lib/back-layer";

type Tab = "linimasa" | "teman" | "saya";
type Sheet = null | "thought" | "photo" | "with" | "checkin" | "media" | "sleep" | "plus";

const initials = (n: string) => n.replace(/^@/, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

function Face({ p, size = 36, ring = false }: { p: Person | undefined; size?: number; ring?: boolean }) {
  if (p?.photo) return <img src={p.photo} alt="" className={`shrink-0 rounded-full bg-paper object-cover ${ring ? "ring-4 ring-white" : ""}`} style={{ width: size, height: size }} />;
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-brand font-bold text-white ${ring ? "ring-4 ring-white" : ""}`} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials(p?.name ?? "?")}
    </span>
  );
}

function dayLabel(iso: string) {
  const d = new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const t = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const y = new Date(Date.now() - 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  if (d === t) return "Hari ini";
  if (d === y) return "Kemarin";
  return new Date(iso).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function Linimasa({ st, tab, only, before, myName, ai }: { st: LinimasaState; tab: Tab; only: string | null; before: string | null; myName: string; ai: boolean }) {
  const router = useRouter();
  const me = st.meId ?? "";
  const people = useMemo(() => {
    const out: Record<string, Person> = { ...st.people, [me]: st.people[me] ?? { id: me, name: myName, username: null } };
    for (const [id, photo] of Object.entries(st.avatars ?? {})) if (out[id]) out[id] = { ...out[id], photo };
    return out;
  }, [st.people, st.avatars, me, myName]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [fan, setFan] = useState(false);
  const [sug, setSug] = useState<(Suggestions & { place: string | null }) | null>(null);
  const [moments, setMoments] = useState(st.moments);
  useEffect(() => setMoments(st.moments), [st.moments]);

  // Tandai "dilihat" sekali per buka (momen teman saja).
  useEffect(() => {
    const ids = st.moments.filter((m) => m.user_id !== me).map((m) => m.id);
    if (ids.length) void markSeen(ids);
  }, [st.moments, me]);

  const owner = only ? people[only] : people[me];
  const lastCheck = moments.find((m) => m.kind === "checkin" && m.user_id === (only ?? me));
  const coverUrl = st.covers[only ?? me];
  const mineView = !only || only === me;
  const refresh = () => router.refresh();

  function open(k: Exclude<Sheet, null>) {
    setFan(false);
    setSheet(st.full || k === "plus" ? k : "plus");
  }

  return (
    <div className="relative mx-auto max-w-2xl pb-28">
      {/* Sampul ala Path */}
      <div className="relative h-48 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-deep via-brand to-[#b8452f] sm:h-56">
        {coverUrl ? <img src={coverUrl} alt="" className="h-full w-full object-cover" /> : <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, #c6a15b 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, #fff 0 1.5px, transparent 2.5px)", backgroundSize: "38px 38px, 52px 52px" }} />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 flex items-end gap-3 text-white">
          {mineView ? <PhotoButton kind="avatar" full={st.full} onDone={refresh} onLocked={() => setSheet("plus")}><Face p={owner} size={64} ring /></PhotoButton> : <Face p={owner} size={64} ring />}
          <div className="min-w-0 flex-1 pb-1">
            <p className="truncate text-lg font-bold">{owner?.name ?? myName}</p>
            <p className="text-xs text-white/85">
              {lastCheck?.place_area || lastCheck?.place_name || "Linimasa"} · {partOfDay(new Date().toISOString())}
              {!only && <> · {st.friends.length} teman</>}
            </p>
          </div>
          {mineView && <PhotoButton kind="cover" full={st.full} onDone={refresh} onLocked={() => setSheet("plus")} />}
        </div>
      </div>

      {/* Sub-tab */}
      <div className="mt-3 flex gap-1 rounded-2xl bg-paper p-1 text-sm font-semibold">
        {(
          [
            ["linimasa", "Linimasa", 0],
            ["teman", "Teman", st.incoming.length],
            ["saya", "Momen saya", 0],
          ] as [Tab, string, number][]
        ).map(([k, label, n]) => (
          <Link key={k} href={k === "linimasa" ? "/tim/linimasa" : `/tim/linimasa?tab=${k}`} className={`flex-1 rounded-xl py-2 text-center transition ${tab === k && !only ? "bg-white text-brand shadow-sm" : "text-muted"}`}>
            {label}
            {n > 0 && <span className="ml-1 rounded-full bg-brand px-1.5 text-[11px] text-white">{n}</span>}
          </Link>
        ))}
      </div>

      {only && only !== me && (
        <p className="mt-3 text-sm text-muted">
          Momen {owner?.name}. <Link href="/tim/linimasa" className="font-semibold text-brand">Kembali ke Linimasa</Link>
        </p>
      )}

      {tab === "teman" ? (
        <Friends st={st} people={people} onChange={refresh} />
      ) : (
        <>
          {tab === "saya" && <MySettings st={st} ai={ai} onChange={refresh} />}
          {!st.full && tab === "linimasa" && (
            <div className="mt-4 rounded-2xl border border-gold/50 bg-gold-soft p-4 text-sm text-heading">
              <b>Akun Gratis:</b> Anda bisa melihat momen teman dan memberi reaksi. Bagikan momen, check-in, komentar, dan tambah teman dengan{" "}
              <Link href="/fitur-plus" className="font-bold text-brand underline">EClub Plus</Link>.
            </div>
          )}
          <Timeline moments={moments} setMoments={setMoments} people={people} me={me} full={st.full} />
          {moments.length === 0 && (
            <div className="mt-6 rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
              {st.friends.length === 0 && tab === "linimasa" ? (
                <>
                  Linimasa adalah ruang kecil untuk teman dekat (maks {FRIEND_MAX}).{" "}
                  <Link href="/tim/linimasa?tab=teman" className="font-semibold text-brand">Tambah teman</Link>
                  {st.full ? " lalu bagikan momen pertama lewat tombol +." : "."}
                </>
              ) : (
                "Belum ada momen. Tekan tombol + untuk membagikan momen pertama."
              )}
            </div>
          )}
          {st.hasMore && moments.length > 0 && (
            <div className="mt-4 text-center">
              <Link href={`/tim/linimasa?${new URLSearchParams({ ...(tab === "saya" ? { tab } : {}), ...(only && tab !== "saya" ? { user: only } : {}), before: moments[moments.length - 1].created_at })}`} className="btn-ghost text-sm">
                Muat momen lebih lama
              </Link>
            </div>
          )}
          {before && (
            <p className="mt-3 text-center text-xs">
              <Link href={tab === "saya" ? "/tim/linimasa?tab=saya" : "/tim/linimasa"} className="font-semibold text-brand">Kembali ke yang terbaru</Link>
            </p>
          )}
        </>
      )}

      {/* Tombol + ala Path: tekan, 6 pilihan mekar seperempat lingkaran */}
      <Fab open={fan} setOpen={setFan} pick={open} diary={mineView} />
      {sheet && <Composer kind={sheet} st={st} people={people} me={me} moments={moments} onClose={() => setSheet(null)} onDone={(s) => { setSheet(null); refresh(); if (s) setSug(s); }} />}
      {sug && <SuggestSheet s={sug} onClose={() => setSug(null)} />}
    </div>
  );
}

const FAN: { k: Exclude<Sheet, null | "plus">; label: string; Icon: typeof Camera; bg: string }[] = [
  { k: "photo", label: "Foto", Icon: Camera, bg: "bg-heading" },
  { k: "with", label: "Sama siapa", Icon: Users, bg: "bg-sky-600" },
  { k: "checkin", label: "Check-in", Icon: MapPin, bg: "bg-emerald-600" },
  { k: "media", label: "Dengar/baca/nonton", Icon: Music, bg: "bg-violet-600" },
  { k: "thought", label: "Pikiran", Icon: Feather, bg: "bg-brand-soft" },
  { k: "sleep", label: "Tidur/bangun", Icon: Moon, bg: "bg-indigo-700" },
];

function Fab({ open, setOpen, pick, diary }: { open: boolean; setOpen: (v: boolean) => void; pick: (k: Exclude<Sheet, null>) => void; diary: boolean }) {
  const R = 112;
  return (
    <div className="fixed bottom-[112px] right-5 z-40 lg:bottom-8 lg:right-10">
      {open && <BackLayer onBack={() => setOpen(false)} />}
      {open && <button type="button" aria-label="Tutup" className="fixed inset-0 -z-10 bg-black/25" onClick={() => setOpen(false)} />}
      {FAN.map((f, i) => {
        const a = (Math.PI / 2) * (i / (FAN.length - 1));
        const x = -Math.cos(a) * R;
        const y = -Math.sin(a) * R;
        return (
          <button
            key={f.k}
            type="button"
            title={f.label}
            aria-label={f.label}
            onClick={() => pick(f.k)}
            className={`absolute left-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full text-white shadow-lg transition-all duration-300 ${f.bg} ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
            style={{ transform: open ? `translate(${x}px, ${y}px) scale(1)` : "translate(0,0) scale(0.3)", transitionDelay: open ? `${i * 30}ms` : "0ms" }}
          >
            <f.Icon className="h-5 w-5" />
          </button>
        );
      })}
      {/* Pintasan Diary: hilang saat pilihan + mekar supaya tidak bertumpuk, dan saat melihat momen teman. */}
      {diary && !open && (
        <Link href="/diary" title="Diary" aria-label="Buka Diary rahasia" className="absolute bottom-full left-1 mb-3 grid h-12 w-12 place-items-center rounded-full bg-gold text-heading shadow-lg ring-4 ring-white transition active:scale-95">
          <BookHeart className="h-5 w-5" />
        </Link>
      )}
      <button type="button" onClick={() => setOpen(!open)} aria-label={open ? "Tutup" : "Bagikan momen"} className="relative grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-xl ring-4 ring-white transition active:scale-95">
        <Plus className={`h-7 w-7 transition-transform duration-300 ${open ? "rotate-[135deg]" : ""}`} />
      </button>
    </div>
  );
}

function sentence(m: Moment, people: Record<string, Person>) {
  const who = people[m.user_id]?.name ?? "Teman";
  const withNames = m.with_ids.map((id) => people[id]?.name ?? "teman").join(", ");
  const parts: React.ReactNode[] = [<b key="w" className="text-heading">{who}</b>];
  if (m.kind === "checkin") parts.push(<span key="c"> di <b className="text-heading">{m.place_name}</b></span>);
  if (m.kind === "media" && m.media_type) parts.push(<span key="m"> {MEDIA[m.media_type].verb.toLowerCase()} <b className="text-heading">{m.media_title}</b></span>);
  if (m.kind === "sleep") parts.push(<span key="s"> beristirahat 🌙</span>);
  if (m.kind === "wake") parts.push(<span key="s"> bangun ☀️</span>);
  if (m.kind === "photo") parts.push(<span key="p"> membagikan foto</span>);
  if (withNames) parts.push(<span key="x"> bersama <b className="text-heading">{withNames}</b></span>);
  const f = feelingOf(m.feeling);
  if (f) parts.push(<span key="f"> · merasa {f.emoji} {f.label}</span>);
  return parts;
}

function Timeline({ moments, setMoments, people, me, full }: { moments: Moment[]; setMoments: (f: (m: Moment[]) => Moment[]) => void; people: Record<string, Person>; me: string; full: boolean }) {
  let lastDay = "";
  return (
    <ol className="relative mt-4">
      <span aria-hidden className="absolute bottom-0 left-[27px] top-2 w-px bg-line" />
      {moments.map((m) => {
        const day = dayLabel(m.created_at);
        const head = day !== lastDay;
        lastDay = day;
        return (
          <li key={m.id} id={`m-${m.id}`} className="scroll-mt-24">
            {head && <p className="relative z-10 mb-2 ml-12 mt-5 text-[11px] font-bold uppercase tracking-wider text-muted">{day}</p>}
            <MomentCard m={m} people={people} me={me} full={full} setMoments={setMoments} />
          </li>
        );
      })}
    </ol>
  );
}

function MomentCard({ m, people, me, full, setMoments }: { m: Moment; people: Record<string, Person>; me: string; full: boolean; setMoments: (f: (m: Moment[]) => Moment[]) => void }) {
  const [picker, setPicker] = useState(false);
  const [showC, setShowC] = useState(m.comments.length > 0 && m.comments.length <= 2);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const style = KIND_STYLE[m.kind];
  const mine = m.reactions.find((r) => r.user_id === me)?.emoji;
  const counts = REACTIONS.map((r) => ({ ...r, n: m.reactions.filter((x) => x.emoji === r.key).length })).filter((r) => r.n > 0);
  const tile = m.lat !== null && m.lng !== null ? osmTile(m.lat, m.lng) : null;

  function patch(f: (x: Moment) => Moment) {
    setMoments((list) => list.map((x) => (x.id === m.id ? f(x) : x)));
  }
  function doReact(k: ReactionKey) {
    setPicker(false);
    const next = mine === k ? null : k;
    patch((x) => ({ ...x, reactions: [...x.reactions.filter((r) => r.user_id !== me), ...(next ? [{ user_id: me, emoji: next }] : [])] }));
    start(async () => {
      const r = await react(m.id, next);
      if (!r.ok) toast(r.error ?? "Gagal.", "error");
    });
  }
  function send() {
    const body = text.trim();
    if (!body) return;
    start(async () => {
      const r = await addComment(m.id, body);
      if (!r.ok || !r.id) return void toast(r.error ?? "Gagal.", "error");
      setText("");
      patch((x) => ({ ...x, comments: [...x.comments, { id: r.id!, user_id: me, body, created_at: new Date().toISOString() }] }));
    });
  }
  async function remove() {
    if (!(await askConfirm("Yakin hapus momen ini?", "Hapus"))) return;
    const r = await deleteMoment(m.id);
    if (!r.ok) return void toast(r.error ?? "Gagal.", "error");
    setMoments((list) => list.filter((x) => x.id !== m.id));
  }

  return (
    <div className="relative mb-3 flex gap-3">
      <div className="relative z-10 flex w-14 shrink-0 flex-col items-center">
        <span className={`grid h-9 w-9 place-items-center rounded-full text-base text-white shadow ring-4 ring-paper ${style.bg}`}>{m.kind === "media" && m.media_type ? MEDIA[m.media_type].emoji : style.icon}</span>
        <span className="mt-1 text-[10px] text-muted">{ago(m.created_at)}</span>
      </div>
      <div className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        {m.photo_url && <img src={m.photo_url} alt="" loading="lazy" className="max-h-[420px] w-full bg-paper object-cover" />}
        {tile && (
          <div className="relative h-28 overflow-hidden bg-[#e8e2da]">
            <img src={tile.url} alt="" loading="lazy" className="absolute h-64 w-64 max-w-none" style={{ left: `calc(50% - ${tile.fx * 256}px)`, top: `calc(50% - ${tile.fy * 256}px)` }} />
            <MapPin className="absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-full fill-brand text-white drop-shadow" />
            <span className="absolute bottom-0.5 right-1 rounded bg-white/80 px-1 text-[8px] text-muted">© OpenStreetMap</span>
          </div>
        )}
        <div className="p-3.5">
          <div className="flex items-start gap-2.5">
            <Face p={people[m.user_id]} size={30} />
            <p className="min-w-0 flex-1 text-sm leading-snug text-ink">
              {sentence(m, people)}
              {m.kind === "checkin" && m.place_area && <span className="block text-xs text-muted">{m.place_area}</span>}
            </p>
            {m.visibility === "private" && <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold text-muted">Hanya saya</span>}
          </div>
          {m.body && <p className={`mt-2 whitespace-pre-wrap text-[15px] leading-relaxed ${m.kind === "auto" ? "font-semibold text-heading" : "text-ink"}`}>{m.body}</p>}

          <div className="mt-3 flex items-center gap-2 text-xs text-muted">
            <div className="relative">
              <button type="button" onClick={() => setPicker((v) => !v)} className={`flex h-8 items-center gap-1 rounded-full border px-2.5 transition ${mine ? "border-gold bg-gold-soft" : "border-line hover:bg-paper"}`} aria-label="Beri reaksi">
                <span className="text-base leading-none">{mine ? reactionEmoji(mine) : "🙂"}</span>
                {counts.length > 0 && <span className="font-semibold text-heading">{m.reactions.length}</span>}
              </button>
              {picker && (
                <div className="absolute bottom-10 left-0 z-20 flex gap-1 rounded-full bg-heading px-2 py-1.5 shadow-xl">
                  {REACTIONS.map((r) => (
                    <button key={r.key} type="button" title={r.label} onClick={() => doReact(r.key)} className={`grid h-9 w-9 place-items-center rounded-full text-xl transition hover:scale-125 ${mine === r.key ? "bg-white/20" : ""}`}>
                      {r.emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {counts.length > 0 && <span className="truncate">{counts.map((c) => `${c.emoji}${c.n}`).join(" ")}</span>}
            <button type="button" onClick={() => setShowC((v) => !v)} className="ml-auto flex items-center gap-1 rounded-full px-2 py-1 hover:bg-paper">
              <MessageCircle className="h-4 w-4" /> {m.comments.length || ""}
            </button>
            {m.user_id === me && (
              <>
                <span title="Dilihat teman">👁 {m.seen}</span>
                <button type="button" onClick={remove} aria-label="Hapus momen" className="rounded-full p-1 hover:bg-paper hover:text-danger">
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {showC && (
            <div className="mt-2 space-y-2 border-t border-line pt-2">
              {m.comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2 text-sm">
                  <Face p={people[c.user_id]} size={24} />
                  <p className="min-w-0 flex-1 rounded-xl bg-paper px-2.5 py-1.5">
                    <b className="text-heading">{people[c.user_id]?.name ?? "Teman"}</b> {c.body}
                  </p>
                  {(c.user_id === me || m.user_id === me) && (
                    <button
                      type="button"
                      aria-label="Hapus komentar"
                      className="p-1 text-muted hover:text-danger"
                      onClick={async () => {
                        if (!(await askConfirm("Yakin hapus komentar ini?", "Hapus"))) return;
                        const r = await deleteComment(c.id);
                        if (r.ok) patch((x) => ({ ...x, comments: x.comments.filter((y) => y.id !== c.id) }));
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {full ? (
                <div className="flex gap-2">
                  <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} maxLength={500} placeholder="Tulis komentar…" className="input py-2 text-sm" />
                  <button type="button" onClick={send} disabled={pending || !text.trim()} className="btn-primary px-3 py-2 text-sm">
                    {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Kirim"}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted">Akun Gratis bisa memberi reaksi. Komentar khusus Plus.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Ganti sampul / foto profil Linimasa (Plus). Akun Gratis diarahkan ke penjelasan Plus. */
function PhotoButton({ kind, full, onDone, onLocked, children }: { kind: "cover" | "avatar"; full: boolean; onDone: () => void; onLocked: () => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<File | null>(null);
  return (
    <>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        if (ref.current) ref.current.value = "";
        if (f) setPick(f);
      }} />
      {pick && (
        <Cropper file={pick} kind={kind} onCancel={() => setPick(null)} onDone={async (cropped) => {
          setBusy(true);
          const fd = new FormData();
          fd.append("file", cropped);
          fd.append("kind", kind);
          const r = await uploadTlPhoto(fd);
          setBusy(false);
          if (r.error) return void toast(r.error, "error");
          setPick(null);
          onDone();
        }} />
      )}
      {kind === "avatar" ? (
        <button type="button" onClick={() => (full ? ref.current?.click() : onLocked())} className="relative shrink-0" aria-label="Ganti foto profil">
          {children}
          <span className="absolute bottom-0 right-0 grid h-6 w-6 place-items-center rounded-full bg-white text-heading shadow">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}</span>
        </button>
      ) : (
        <button type="button" onClick={() => (full ? ref.current?.click() : onLocked())} className="flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-xs font-semibold backdrop-blur hover:bg-white/30">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Camera className="h-3.5 w-3.5" /> Sampul</>}
        </button>
      )}
    </>
  );
}

function Friends({ st, people, onChange }: { st: LinimasaState; people: Record<string, Person>; onChange: () => void }) {
  const [u, setU] = useState("");
  const [pending, start] = useTransition();
  const run = (f: () => Promise<{ ok: boolean; error?: string; info?: string }>) =>
    start(async () => {
      const r = await f();
      if (!r.ok) toast(r.error ?? "Gagal.", "error");
      else {
        if (r.info) toast(r.info);
        onChange();
      }
    });
  return (
    <div className="mt-4 space-y-4">
      <section className="card p-4">
        <h2 className="flex items-center gap-2 font-bold text-heading"><UserPlus className="h-5 w-5 text-gold" /> Tambah teman</h2>
        <p className="mt-1 text-xs text-muted">Linimasa sengaja kecil: maks {FRIEND_MAX} teman dekat ({st.friends.length}/{FRIEND_MAX}). Cari pakai username EClub.</p>
        {st.full ? (
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (u.trim()) run(async () => { const r = await requestFriend(u); if (r.ok) setU(""); return r; }); }}>
            <input value={u} onChange={(e) => setU(e.target.value)} placeholder="@username" className="input" maxLength={40} />
            <button className="btn-primary" disabled={pending || !u.trim()}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Ajak"}</button>
          </form>
        ) : (
          <p className="mt-3 rounded-xl bg-gold-soft p-3 text-sm text-heading">Akun Gratis bisa <b>menerima</b> ajakan berteman, melihat momen, dan memberi reaksi. Mengajak teman khusus <Link href="/fitur-plus" className="font-bold text-brand underline">Plus</Link>.</p>
        )}
      </section>

      {st.incoming.length > 0 && (
        <section className="card border-gold/50 p-4">
          <h2 className="font-bold text-heading">Ajakan berteman ({st.incoming.length})</h2>
          <ul className="mt-2 divide-y divide-line">
            {st.incoming.map((id) => (
              <li key={id} className="flex items-center gap-3 py-2.5">
                <Face p={people[id]} />
                <span className="min-w-0 flex-1 text-sm"><b className="block text-heading">{people[id]?.name}</b>{people[id]?.username && <span className="text-xs text-muted">@{people[id]!.username}</span>}</span>
                <button type="button" className="btn-ghost px-3 py-1.5 text-sm" disabled={pending} onClick={() => run(() => respondFriend(id, false))}>Tolak</button>
                <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={pending} onClick={() => run(() => respondFriend(id, true))}>Terima</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-4">
        <h2 className="font-bold text-heading">Teman ({st.friends.length})</h2>
        {st.friends.length === 0 && <p className="mt-2 text-sm text-muted">Belum ada teman.</p>}
        <ul className="mt-1 divide-y divide-line">
          {st.friends.map((id) => (
            <li key={id} className="flex items-center gap-3 py-2.5">
              <Face p={people[id]} />
              <Link href={`/tim/linimasa?user=${id}`} className="min-w-0 flex-1 text-sm"><b className="block text-heading">{people[id]?.name}</b><span className="text-xs text-muted">Lihat momen</span></Link>
              <button type="button" className="text-xs text-muted hover:text-danger" disabled={pending} onClick={async () => { if (await askConfirm(`Berhenti berteman dengan ${people[id]?.name ?? "teman ini"}?`, "Ya")) run(() => unfriend(id)); }}>Berhenti berteman</button>
            </li>
          ))}
        </ul>
        {st.outgoing.length > 0 && (
          <p className="mt-2 text-xs text-muted">Menunggu diterima: {st.outgoing.map((id) => people[id]?.name ?? "…").join(", ")}</p>
        )}
      </section>
    </div>
  );
}

function MySettings({ st, ai, onChange }: { st: LinimasaState; ai: boolean; onChange: () => void }) {
  const [kinds, setKinds] = useState(st.autoKinds);
  const [pending, start] = useTransition();
  const [sum, setSum] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-4 space-y-3">
      <details className="card p-4" open={st.full && st.autoKinds.length === 0 && st.moments.length < 3}>
        <summary className="cursor-pointer font-bold text-heading">🏆 Momen otomatis dari capaian</summary>
        <p className="mt-1 text-xs text-muted">Pilih capaian yang otomatis muncul di Linimasa. Angka uang tidak pernah ditampilkan.{!st.full && " (Khusus Plus.)"}</p>
        <div className="mt-2 space-y-1.5">
          {AUTO_KINDS.map((a) => (
            <label key={a.key} className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={kinds.includes(a.key)} disabled={!st.full} onChange={(e) => setKinds((k) => (e.target.checked ? [...k, a.key] : k.filter((x) => x !== a.key)))} />
              <span><b className="text-heading">{a.label}</b> <span className="text-xs text-muted">· {a.hint}</span></span>
            </label>
          ))}
        </div>
        {st.full && (
          <button type="button" className="btn-primary mt-3 text-sm" disabled={pending} onClick={() => start(async () => { const r = await saveAutoKinds(kinds); if (!r.ok) toast(r.error ?? "Gagal.", "error"); else { toast("Tersimpan."); onChange(); } })}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan pilihan"}
          </button>
        )}
      </details>
      {ai && (
        <div className="card p-4">
          <p className="flex items-center gap-2 font-bold text-heading"><Sparkles className="h-4 w-4 text-gold" /> Rangkuman bulan ini <span className="rounded-full bg-gold-soft px-2 text-[10px] font-bold text-[#8A6414]">Pro AI</span></p>
          {sum ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{sum}</p> : <p className="mt-1 text-xs text-muted">AI merangkai cerita 30 hari terakhir dari momen Anda (1 sesi coach).</p>}
          {!st.pro ? (
            <Link href="/paket" className="btn-gold mt-3 text-sm"><Crown className="h-4 w-4" /> Buka dengan Pro AI</Link>
          ) : (
            <button type="button" className="btn-ghost mt-3 text-sm" disabled={busy} onClick={async () => {
              setBusy(true);
              const r = await fetch("/api/ai/linimasa", { method: "POST" }).then((x) => x.json()).catch(() => ({ error: "Koneksi terputus." }));
              setBusy(false);
              if (r.text) setSum(r.text);
              else toast(r.error ?? "Gagal.", "error");
            }}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : sum ? "Buat ulang" : "Buat rangkuman"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- Composer (lembar bawah) ---------------- */

function Composer({ kind, st, people, me, moments, onClose, onDone }: { kind: Exclude<Sheet, null>; st: LinimasaState; people: Record<string, Person>; me: string; moments: Moment[]; onClose: () => void; onDone: (s?: Suggestions & { place: string | null }) => void }) {
  const [body, setBody] = useState("");
  const [feeling, setFeeling] = useState<string | null>(null);
  const [withIds, setWithIds] = useState<string[]>([]);
  const [priv, setPriv] = useState(false);
  const [mediaType, setMediaType] = useState<MediaType>("dengar");
  const [mediaTitle, setMediaTitle] = useState("");
  const [photo, setPhoto] = useState<{ path: string; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // Check-in
  const [geo, setGeo] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [area, setArea] = useState<{ ref: string; name: string; city: string | null } | null>(null);
  const [place, setPlace] = useState<{ ref: string; name: string } | null>(null);
  const [geoErr, setGeoErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Cari tempat dari ketikan (tetap hanya dalam radius sekitar 1 km dari GPS).
  useEffect(() => {
    if (!geo || q.trim().length < 2) return setFound(null);
    const t = setTimeout(async () => {
      setSearching(true);
      const r = await fetch(`/api/linimasa/tempat?lat=${geo.lat}&lng=${geo.lng}&q=${encodeURIComponent(q.trim())}`).then((x) => x.json()).catch(() => ({ error: "x" }));
      setSearching(false);
      setFound(r.error ? [] : (r.places ?? []));
    }, 450);
    return () => clearTimeout(t);
  }, [q, geo]);

  const lastSleep = moments.find((m) => m.user_id === me && (m.kind === "sleep" || m.kind === "wake"));
  const sleeping = lastSleep?.kind === "sleep" && Date.now() - new Date(lastSleep.created_at).getTime() < 16 * 3600_000;

  useEffect(() => {
    if (kind !== "checkin") return;
    if (!navigator.geolocation) return setGeoErr("HP/browser ini tidak mendukung lokasi.");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const g = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: Math.round(pos.coords.accuracy) };
        setGeo(g);
        const r = await fetch(`/api/linimasa/tempat?lat=${g.lat}&lng=${g.lng}`).then((x) => x.json()).catch(() => ({ error: "Koneksi terputus." }));
        if (r.error) setGeoErr(r.error);
        else {
          setPlaces(r.places ?? []);
          setArea(r.area ?? null);
        }
      },
      (e) => setGeoErr(e.code === 1 ? "Izin lokasi ditolak. Buka pengaturan browser, izinkan Lokasi untuk eclub.co.id, lalu coba lagi." : "Lokasi belum terbaca. Nyalakan GPS lalu coba lagi."),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [kind]);

  async function submit(input?: Partial<MomentInput>) {
    setBusy(true);
    const common = { body, feeling, with_ids: withIds, visibility: priv ? ("private" as const) : ("friends" as const) };
    const r =
      kind === "checkin"
        ? geo && place
          ? await checkIn({ ...common, ...geo, ref: place.ref })
          : { ok: false, error: "Pilih tempat dulu." }
        : await postMoment({ ...common, kind: kind as MomentInput["kind"], media_type: mediaType, media_title: mediaTitle, photo_path: photo?.path ?? null, ...input });
    setBusy(false);
    if (!r.ok) return void toast(r.error ?? "Gagal.", "error");
    toast("Momen dibagikan.");
    const placeName = kind === "checkin" ? place?.name ?? null : null;
    const sg = suggestFromMoment(body, placeName);
    onDone(sg ? { ...sg, place: placeName } : undefined);
  }

  const title = kind === "plus" ? "Fitur Plus" : kind === "checkin" ? "Check-in di sekitar" : kind === "media" ? "Sedang dengar, baca, atau nonton?" : kind === "with" ? "Sedang bersama siapa?" : kind === "photo" ? "Bagikan foto" : kind === "sleep" ? (sleeping ? "Selamat pagi!" : "Mau tidur?") : "Apa yang sedang dipikirkan?";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-bold text-heading">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-full p-1.5 hover:bg-paper"><X className="h-5 w-5" /></button>
        </div>

        {kind === "plus" ? (
          <div className="text-sm text-ink">
            <p>Membagikan momen (foto, check-in, sama siapa, musik, pikiran, tidur/bangun), berkomentar, dan menambah teman khusus <b>EClub Plus</b>.</p>
            <p className="mt-2 text-muted">Akun Gratis tetap bisa melihat momen teman, memberi reaksi, dan menerima ajakan berteman.</p>
            <Link href="/fitur-plus" className="btn-gold mt-4 w-full"><Crown className="h-4 w-4" /> Lihat fitur Plus</Link>
          </div>
        ) : kind === "sleep" ? (
          <div className="grid gap-2">
            {sleeping ? (
              <button type="button" disabled={busy} className="btn bg-amber-500 py-4 text-base text-white" onClick={() => {
                const h = Math.round(((Date.now() - new Date(lastSleep!.created_at).getTime()) / 3600_000) * 10) / 10;
                void submit({ kind: "wake", body: body || `Tidur ${String(h).replace(".", ",")} jam. Siap mulai hari!` });
              }}>☀️ Saya sudah bangun</button>
            ) : (
              <button type="button" disabled={busy} className="btn bg-indigo-700 py-4 text-base text-white" onClick={() => void submit({ kind: "sleep", body: body || "Selamat tidur, sampai jumpa besok." })}>🌙 Saya mau tidur</button>
            )}
            <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={200} placeholder="Tambahkan kata-kata (boleh kosong)" className="input text-sm" />
            <button type="button" className="text-xs text-muted underline" onClick={() => void submit({ kind: sleeping ? "sleep" : "wake", body: body || (sleeping ? "Selamat tidur." : "Selamat pagi!") })}>{sleeping ? "Mau tidur lagi" : "Saya baru bangun"}</button>
          </div>
        ) : (
          <div className="space-y-3">
            {kind === "checkin" && (
              <div>
                {geoErr ? (
                  <p className="rounded-xl bg-red-50 p-3 text-sm text-danger">{geoErr}</p>
                ) : !places ? (
                  <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Mencari tempat di sekitar Anda…</p>
                ) : (
                  <>
                    <p className="mb-2 text-xs text-muted">Tempat dalam radius ±1 km dari lokasi asli Anda (GPS ±{geo?.acc} m), urut dari yang terdekat.</p>
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari tempat di sekitar (mis. masjid, kopi)…" maxLength={40} className="input mb-2 py-2 text-sm" />
                    {searching && <p className="mb-1 flex items-center gap-1 text-xs text-muted"><Loader2 className="h-3 w-3 animate-spin" /> Mencari…</p>}
                    <div className="max-h-64 space-y-1 overflow-y-auto">
                      {!found && area && (
                        <button type="button" onClick={() => setPlace({ ref: area.ref, name: area.name })} className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm ${place?.ref === area.ref ? "border-brand bg-brand/5" : "border-line"}`}>
                          <MapPin className="h-4 w-4 text-emerald-600" /> <span className="flex-1"><b className="text-heading">{area.name}</b>{area.city && <span className="text-muted"> · {area.city}</span>}</span> <span className="text-[11px] text-muted">wilayah</span>
                        </button>
                      )}
                      {(found ?? places).map((p) => (
                        <button key={p.ref} type="button" onClick={() => setPlace({ ref: p.ref, name: p.name })} className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm ${place?.ref === p.ref ? "border-brand bg-brand/5" : "border-line"}`}>
                          <span className="flex-1"><b className="text-heading">{p.name}</b> <span className="text-xs text-muted">· {p.type.replace(/_/g, " ")}</span></span>
                          <span className="text-[11px] text-muted">{p.dist >= 1000 ? `${(p.dist / 1000).toFixed(1).replace(".", ",")} km` : `${p.dist} m`}</span>
                        </button>
                      ))}
                      {found && found.length === 0 && !searching && <p className="text-sm text-muted">Tidak ketemu di sekitar sini. Coba kata lain, atau pilih wilayah.</p>}
                      {!found && places.length === 0 && !area && <p className="text-sm text-muted">Belum ada tempat bernama di sekitar sini.</p>}
                    </div>
                  </>
                )}
              </div>
            )}

            {kind === "photo" && (
              <div>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setBusy(true);
                  const small = await shrink(f, 1600);
                  const fd = new FormData();
                  fd.append("file", small);
                  const r = await uploadTlPhoto(fd);
                  setBusy(false);
                  if (r.path) setPhoto({ path: r.path, preview: URL.createObjectURL(small) });
                  else toast(r.error ?? "Gagal mengunggah.", "error");
                }} />
                {photo ? (
                  <img src={photo.preview} alt="" className="max-h-72 w-full rounded-2xl object-cover" />
                ) : (
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="grid h-40 w-full place-items-center rounded-2xl border-2 border-dashed border-line text-muted">
                    {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <span className="flex flex-col items-center text-sm font-semibold"><Camera className="mb-1 h-7 w-7" /> Ambil / pilih foto</span>}
                  </button>
                )}
              </div>
            )}

            {kind === "media" && (
              <>
                <div className="flex gap-1 rounded-xl bg-paper p-1 text-sm font-semibold">
                  {(Object.keys(MEDIA) as MediaType[]).map((k) => (
                    <button key={k} type="button" onClick={() => setMediaType(k)} className={`flex-1 rounded-lg py-1.5 ${mediaType === k ? "bg-white text-brand shadow-sm" : "text-muted"}`}>{MEDIA[k].emoji} {k[0].toUpperCase() + k.slice(1)}</button>
                  ))}
                </div>
                <input value={mediaTitle} onChange={(e) => setMediaTitle(e.target.value)} maxLength={120} placeholder={mediaType === "dengar" ? "Judul lagu / podcast · penyanyi" : mediaType === "baca" ? "Judul buku" : "Judul film / serial"} className="input" />
              </>
            )}

            {(kind === "with" || kind === "checkin" || kind === "photo") && st.friends.length > 0 && (
              <div>
                <p className="label">{kind === "with" ? "Pilih teman" : "Bersama teman (opsional)"}</p>
                <div className="flex flex-wrap gap-1.5">
                  {st.friends.map((id) => {
                    const on = withIds.includes(id);
                    return (
                      <button key={id} type="button" onClick={() => setWithIds((w) => (on ? w.filter((x) => x !== id) : w.length < 10 ? [...w, id] : w))} className={`rounded-full border px-3 py-1 text-sm ${on ? "border-sky-600 bg-sky-50 text-sky-700" : "border-line text-ink"}`}>
                        {people[id]?.name ?? "Teman"}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {kind === "with" && st.friends.length === 0 && <p className="text-sm text-muted">Belum ada teman. <Link href="/tim/linimasa?tab=teman" className="font-semibold text-brand">Tambah teman</Link> dulu.</p>}

            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={kind === "thought" ? 4 : 2} maxLength={500} placeholder={kind === "thought" ? "Tulis di sini…" : "Tambahkan cerita (opsional)"} className="input text-[15px]" autoFocus={kind === "thought"} />

            <div className="flex flex-wrap gap-1.5">
              {FEELINGS.map((f) => (
                <button key={f.key} type="button" onClick={() => setFeeling(feeling === f.key ? null : f.key)} className={`rounded-full border px-2.5 py-1 text-xs ${feeling === f.key ? "border-gold bg-gold-soft text-heading" : "border-line text-muted"}`}>
                  {f.emoji} {f.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> Hanya untuk saya (kenangan pribadi)
            </label>
            <button type="button" disabled={busy || (kind === "checkin" && !place)} onClick={() => void submit()} className="btn-primary w-full py-3">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Bagikan"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Setelah posting: tawarkan mencatat momen ke CV, Acara, Keuangan, atau Aktivitas. Tidak ada yang tersimpan tanpa tombol ditekan. */
function SuggestSheet({ s, onClose }: { s: Suggestions & { place: string | null }; onClose: () => void }) {
  const router = useRouter();
  const [done, setDone] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const note = encodeURIComponent(s.title);
  async function go(k: (typeof s.keys)[number]) {
    if (k === "uang") return router.push(`/keuangan?catat=${note}`);
    if (k === "aktivitas") return router.push("/tim");
    setBusy(k);
    const r = k === "cv" ? await momentToCv({ section: s.cv, title: s.title, place: s.place ?? undefined }) : await momentToAcara({ title: s.title, place: s.place ?? undefined });
    setBusy(null);
    if (!r.ok) return void toast(r.error ?? "Gagal.", "error");
    toast(k === "cv" ? "Masuk ke CV Saya." : "Masuk ke Acara.");
    setDone((d) => [...d, k]);
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <BackLayer onBack={onClose} />
      <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-lg font-bold text-heading">Catat juga kegiatan ini?</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-full p-1.5 hover:bg-paper"><X className="h-5 w-5" /></button>
        </div>
        <p className="mb-3 text-sm text-muted">Biar tercatat rapi dan saling terhubung. Tidak ada yang tersimpan sebelum Anda menekan tombolnya.</p>
        <div className="space-y-2">
          {s.keys.map((k) => {
            const L = SUGGEST_LABEL[k];
            const ok = done.includes(k);
            return (
              <button key={k} type="button" disabled={ok || busy === k} onClick={() => go(k)} className="flex w-full items-center gap-3 rounded-2xl bg-paper p-3 text-left ring-1 ring-line hover:bg-gold-soft/40 disabled:opacity-60">
                <span className="text-xl">{ok ? "✅" : L.icon}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-heading">{ok ? "Sudah dicatat" : L.label}</span><span className="block text-xs text-muted">{L.hint}</span></span>
                {busy === k && <Loader2 className="h-4 w-4 animate-spin" />}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={onClose} className="mt-3 w-full rounded-full py-2 text-sm font-semibold text-muted hover:bg-paper">Nanti saja</button>
      </div>
    </div>
  );
}
