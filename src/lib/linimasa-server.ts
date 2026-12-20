import "server-only";
import { cache } from "react";
import { isDemoMode } from "./supabase/config";
import { createClient } from "./supabase/server";
import { getMe } from "./me";
import { getAccount, isAdmin } from "./plans";
import type { Moment, Person } from "./linimasa";

export type LinimasaState = {
  /** false = SQL 102 belum dijalankan. */
  ready: boolean;
  meId: string | null;
  /** Plus/Pro/Trial/admin: posting, komentar, tambah teman. */
  full: boolean;
  pro: boolean;
  people: Record<string, Person>;
  friends: string[];
  incoming: string[];
  outgoing: string[];
  autoKinds: string[];
  covers: Record<string, string>;
  /** Foto profil Linimasa (SQL 103). */
  avatars: Record<string, string>;
  moments: Moment[];
  hasMore: boolean;
};

const PAGE = 30;
const COLS = "id, user_id, kind, body, feeling, media_type, media_title, place_name, place_area, lat, lng, with_ids, photo_path, auto_kind, visibility, created_at";

type Row = Omit<Moment, "photo_url" | "reactions" | "comments" | "seen"> & { photo_path: string | null };

/** Linimasa: semua teman (atau satu orang bila `only` diisi), terbaru dulu. Semua dibaca dalam 2 gelombang paralel. */
export const getLinimasa = cache(async (only?: string, before?: string): Promise<LinimasaState> => {
  const account = await getAccount();
  const full = account.tier !== "free" || isAdmin(account.role);
  const empty: LinimasaState = { ready: false, meId: null, full, pro: account.tier === "pro" || isAdmin(account.role), people: {}, friends: [], incoming: [], outgoing: [], autoKinds: [], covers: {}, avatars: {}, moments: [], hasMore: false };
  if (isDemoMode) return { ...empty, ready: true };
  const { user } = await getMe();
  if (!user) return empty;
  const supabase = await createClient();
  const [fr, st] = await Promise.all([
    supabase.from("tl_friends").select("user_id, friend_id, status").or(`user_id.eq.${user.id},friend_id.eq.${user.id}`).limit(400),
    supabase.from("tl_settings").select("auto_kinds, cover_path").eq("user_id", user.id).maybeSingle(),
  ]);
  if (fr.error) return { ...empty, meId: user.id };
  const rows = (fr.data ?? []) as { user_id: string; friend_id: string; status: string }[];
  const other = (r: { user_id: string; friend_id: string }) => (r.user_id === user.id ? r.friend_id : r.user_id);
  const friends = rows.filter((r) => r.status === "accepted").map(other);
  const incoming = rows.filter((r) => r.status === "pending" && r.friend_id === user.id).map((r) => r.user_id);
  const outgoing = rows.filter((r) => r.status === "pending" && r.user_id === user.id).map((r) => r.friend_id);
  const authors = only && (only === user.id || friends.includes(only)) ? [only] : [user.id, ...friends];

  let q = supabase.from("tl_moments").select(COLS).in("user_id", authors).order("created_at", { ascending: false }).limit(PAGE + 1);
  if (before) q = q.lt("created_at", before);
  const ids = [user.id, ...friends, ...incoming, ...outgoing];
  const [mo, ppl, cov] = await Promise.all([
    q,
    supabase.rpc("tl_people", { p_ids: ids }),
    supabase.rpc("tl_covers", { p_ids: [user.id, ...friends] }),
  ]);
  const list = ((mo.data ?? []) as Row[]).slice(0, PAGE);
  const mIds = list.map((m) => m.id);
  const mine = list.filter((m) => m.user_id === user.id).map((m) => m.id);
  const paths = [...list.map((m) => m.photo_path), ...((cov.data ?? []) as { cover_path: string | null; avatar_path?: string | null }[]).flatMap((c) => [c.cover_path, c.avatar_path ?? null])].filter((p): p is string => !!p);
  const [re, co, se, signed] = await Promise.all([
    mIds.length ? supabase.from("tl_reactions").select("moment_id, user_id, emoji").in("moment_id", mIds).limit(3000) : Promise.resolve({ data: [] }),
    mIds.length ? supabase.from("tl_comments").select("id, moment_id, user_id, body, created_at").in("moment_id", mIds).order("created_at").limit(1000) : Promise.resolve({ data: [] }),
    mine.length ? supabase.from("tl_seen").select("moment_id").in("moment_id", mine).limit(5000) : Promise.resolve({ data: [] }),
    paths.length ? supabase.storage.from("linimasa").createSignedUrls(paths, 3600) : Promise.resolve({ data: [] }),
  ]);
  const url = new Map<string, string>();
  for (const s of (signed.data ?? []) as { path: string | null; signedUrl: string }[]) if (s.path && s.signedUrl) url.set(s.path, s.signedUrl);
  const people: Record<string, Person> = {};
  for (const p of (ppl.data ?? []) as { id: string; full_name: string | null; username: string | null }[]) people[p.id] = { id: p.id, name: p.full_name || (p.username ? `@${p.username}` : "Teman"), username: p.username };
  const covers: Record<string, string> = {};
  const avatars: Record<string, string> = {};
  for (const c of (cov.data ?? []) as { user_id: string; cover_path: string | null; avatar_path?: string | null }[]) {
    if (c.cover_path && url.has(c.cover_path)) covers[c.user_id] = url.get(c.cover_path)!;
    if (c.avatar_path && url.has(c.avatar_path)) avatars[c.user_id] = url.get(c.avatar_path)!;
  }
  const reacts = (re.data ?? []) as { moment_id: string; user_id: string; emoji: Moment["reactions"][number]["emoji"] }[];
  const comms = (co.data ?? []) as ({ moment_id: string } & Moment["comments"][number])[];
  const seen = (se.data ?? []) as { moment_id: string }[];
  const moments: Moment[] = list.map(({ photo_path, ...m }) => ({
    ...m,
    lat: m.lat === null ? null : Number(m.lat),
    lng: m.lng === null ? null : Number(m.lng),
    with_ids: m.with_ids ?? [],
    photo_url: photo_path ? (url.get(photo_path) ?? null) : null,
    reactions: reacts.filter((r) => r.moment_id === m.id).map(({ user_id, emoji }) => ({ user_id, emoji })),
    comments: comms.filter((c) => c.moment_id === m.id).map(({ id, user_id, body, created_at }) => ({ id, user_id, body, created_at })),
    seen: seen.filter((s) => s.moment_id === m.id).length,
  }));
  const s = st.data as { auto_kinds: string[] | null } | null;
  return { ...empty, ready: true, meId: user.id, people, friends, incoming, outgoing, autoKinds: s?.auto_kinds ?? [], covers, avatars, moments, hasMore: (mo.data ?? []).length > PAGE };
});

export type Flashback = { id: string; kind: string; body: string | null; media_title: string | null; place_name: string | null; created_at: string; ago: "tahun" | "bulan" };

/** Kilas balik untuk Hari ini (satu RPC ringan). Kosong bila SQL 102 belum dijalankan. */
export async function getFlashback(): Promise<Flashback[]> {
  if (isDemoMode) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("tl_flashback");
  if (error) return [];
  return (data ?? []) as Flashback[];
}

export type TlInvite = { id: string; name: string; username: string | null };

/** Ajakan berteman yang menunggu jawaban saya (untuk kartu di Hari ini). Ringan: 2 kueri kecil. */
export async function getTlInvites(): Promise<TlInvite[]> {
  if (isDemoMode) return [];
  const { user } = await getMe();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("tl_friends").select("user_id").eq("friend_id", user.id).eq("status", "pending").order("created_at", { ascending: false }).limit(5);
  if (error || !data?.length) return [];
  const ids = data.map((r) => r.user_id as string);
  const { data: ppl } = await supabase.rpc("tl_people", { p_ids: ids });
  const map = new Map(((ppl ?? []) as { id: string; full_name: string | null; username: string | null }[]).map((p) => [p.id, p]));
  return ids.map((id) => ({ id, name: map.get(id)?.full_name || map.get(id)?.username || "Seseorang", username: map.get(id)?.username ?? null }));
}
