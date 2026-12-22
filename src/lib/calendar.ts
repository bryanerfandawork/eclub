import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ICAL from "ical.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Agenda } from "./agenda-shared";

/* ------------------------------------------------------------------ */
/* 1. EClub → kalender lain: berkas .ics untuk dilanggan (subscribe).  */
/* ------------------------------------------------------------------ */

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\;");
const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dateOnly = (iso: string, addDays = 0) => new Date(Date.parse(iso) + 7 * 3600_000 + addDays * 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
/** Baris iCal maksimal 75 karakter (dilipat). */
const fold = (line: string) => {
  const out: string[] = [];
  let s = line;
  while (s.length > 74) {
    out.push(s.slice(0, 74));
    s = " " + s.slice(74);
  }
  out.push(s);
  return out.join("\r\n");
};

export function buildIcs(list: (Agenda & { note?: string; link?: string })[], site: string) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//EClub//Acara//ID", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:EClub", "X-WR-TIMEZONE:Asia/Jakarta", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const a of list) {
    lines.push("BEGIN:VEVENT", `UID:${a.id}@eclub.co.id`, `DTSTAMP:${stamp(a.updated_at)}`, `LAST-MODIFIED:${stamp(a.updated_at)}`);
    if (a.all_day) lines.push(`DTSTART;VALUE=DATE:${dateOnly(a.starts_at)}`, `DTEND;VALUE=DATE:${dateOnly(a.starts_at, 1)}`);
    else lines.push(`DTSTART:${stamp(a.starts_at)}`, `DTEND:${stamp(a.ends_at ?? new Date(Date.parse(a.starts_at) + 3600_000).toISOString())}`);
    lines.push(`SUMMARY:${esc(a.title)}`);
    if (a.location) lines.push(`LOCATION:${esc(a.location)}`);
    const link = `${site}${a.link ?? `/tim/acara/${a.id}`}`;
    const desc = [a.note, a.description, `Buka di EClub: ${link}`].filter(Boolean).join("\n\n");
    lines.push(`DESCRIPTION:${esc(desc)}`, `URL:${link}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/* ------------------------------------------------------------------ */
/* 2. Kalender lain → EClub: baca alamat rahasia iCal (Google, dll.)   */
/* ------------------------------------------------------------------ */

/** Hanya https dan bukan alamat lokal/IP (supaya server tidak dipakai mengintip jaringan dalam). */
export function safeCalendarUrl(raw: string): string | null {
  let v = raw.trim();
  if (v.startsWith("webcal://")) v = "https://" + v.slice(9);
  try {
    const u = new URL(v);
    if (u.protocol !== "https:") return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^[\d.]+$/.test(h) || h.includes(":")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** IP lokal/privat (IPv4 + IPv6) yang tidak boleh dihubungi server. */
function privateIp(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^::ffff:/, "");
  if (isIP(v) === 4) {
    const [a, b] = v.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

/**
 * Ambil kalender dengan aman (audit 13 Des): tiap pengalihan (redirect) dicek ulang dengan safeCalendarUrl,
 * dan nama domain tidak boleh mengarah ke IP lokal/privat. Maks. 3 pengalihan.
 */
async function fetchSafe(start: string): Promise<Response> {
  let url = start;
  for (let hop = 0; hop <= 3; hop++) {
    const ok = safeCalendarUrl(url);
    if (!ok) throw new Error("Alamat kalender tidak aman atau tidak valid.");
    const addrs = await lookup(new URL(ok).hostname, { all: true }).catch(() => []);
    if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error("Alamat kalender tidak bisa dibuka.");
    const res = await fetch(ok, { signal: AbortSignal.timeout(12_000), headers: { "user-agent": "EClub-Calendar/1.0" }, redirect: "manual", cache: "no-store" });
    if (res.status < 300 || res.status >= 400) return res;
    const loc = res.headers.get("location");
    if (!loc) return res;
    url = new URL(loc, ok).toString();
  }
  throw new Error("Alamat kalender terlalu banyak dialihkan.");
}

type Occ = { uid: string; title: string; description: string | null; location: string | null; starts_at: string; ends_at: string | null; all_day: boolean };

/** Ambil & urai kalender: acara mulai kemarin s.d. 90 hari ke depan (acara berulang diuraikan), maks. 300. */
export async function fetchCalendar(url: string): Promise<Occ[]> {
  const res = await fetchSafe(url);
  if (!res.ok) throw new Error(res.status === 404 ? "Alamat kalender tidak ditemukan (mungkin sudah diganti). Salin ulang alamat rahasianya." : `Kalender tidak bisa dibuka (kode ${res.status}).`);
  const text = await res.text();
  if (text.length > 3_000_000) throw new Error("Kalender terlalu besar.");
  if (!text.includes("BEGIN:VCALENDAR")) throw new Error("Alamat ini bukan kalender iCal. Pakai \"Alamat rahasia dalam format iCal\".");
  const root = new ICAL.Component(ICAL.parse(text));
  for (const tz of root.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(tz);
  const from = Date.now() - 86_400_000;
  const to = Date.now() + 90 * 86_400_000;
  const vevents = root.getAllSubcomponents("vevent");
  // Perubahan satu kejadian dari acara berulang (RECURRENCE-ID) ditempel ke acara induknya.
  const masters = new Map<string, InstanceType<typeof ICAL.Event>>();
  const exceptions: InstanceType<typeof ICAL.Event>[] = [];
  for (const v of vevents) {
    const ev = new ICAL.Event(v);
    if (v.getFirstPropertyValue("status") === "CANCELLED" && !ev.isRecurrenceException()) continue;
    if (ev.isRecurrenceException()) exceptions.push(ev);
    else masters.set(ev.uid, ev);
  }
  for (const ex of exceptions) masters.get(ex.uid)?.relateException(ex);

  const out: Occ[] = [];
  const push = (uid: string, ev: InstanceType<typeof ICAL.Event>, s: InstanceType<typeof ICAL.Time>, e: InstanceType<typeof ICAL.Time> | null) => {
    const allDay = s.isDate;
    const start = allDay ? new Date(Date.UTC(s.year, s.month - 1, s.day) - 7 * 3600_000) : s.toJSDate();
    const end = allDay || !e ? null : e.toJSDate();
    const t = start.getTime();
    if (t < from || t > to) return;
    out.push({
      uid: uid.slice(0, 300),
      title: (ev.summary || "(Tanpa judul)").slice(0, 120),
      description: ev.description ? String(ev.description).slice(0, 1000) : null,
      location: ev.location ? String(ev.location).slice(0, 200) : null,
      starts_at: start.toISOString(),
      ends_at: end && end.getTime() > t ? end.toISOString() : null,
      all_day: allDay,
    });
  };
  for (const ev of masters.values()) {
    if (out.length >= 300) break;
    if (!ev.startDate) continue;
    if (!ev.isRecurring()) {
      push(ev.uid, ev, ev.startDate, ev.endDate);
      continue;
    }
    const it = ev.iterator();
    for (let n = 0, next = it.next(); next && n < 500 && out.length < 300; n++, next = it.next()) {
      const t = next.toJSDate().getTime();
      if (t > to) break;
      if (t < from - 86_400_000) continue;
      const d = ev.getOccurrenceDetails(next);
      if (d.item.component.getFirstPropertyValue("status") === "CANCELLED") continue;
      push(`${ev.uid}#${next.toString()}`, d.item, d.startDate, d.endDate);
    }
  }
  return out;
}

/**
 * Sinkronkan kalender seseorang ke tabel acara (dengan service role).
 * - Acara baru: dibuat (sumber "import", pengingat bawaan 1 jam).
 * - Sudah ada & belum diubah di EClub: diperbarui mengikuti kalender asal.
 * - Hilang dari kalender asal & belum diubah di EClub: dihapus.
 */
export async function syncCalendar(admin: SupabaseClient, userId: string, url: string) {
  try {
    const list = await fetchCalendar(url);
    const { data: existing } = await admin.from("agenda").select("id, ext_uid, edited").eq("owner_id", userId).eq("source", "import").gte("starts_at", new Date(Date.now() - 86_400_000).toISOString());
    const have = new Map(((existing ?? []) as { id: string; ext_uid: string | null; edited: boolean }[]).map((r) => [r.ext_uid ?? "", r]));
    const seen = new Set(list.map((o) => o.uid));
    const fresh = list.filter((o) => !have.get(o.uid)?.edited);
    for (let i = 0; i < fresh.length; i += 100) {
      const rows = fresh.slice(i, i + 100).map((o) => ({ owner_id: userId, source: "import", ext_uid: o.uid, title: o.title, description: o.description, location: o.location, starts_at: o.starts_at, ends_at: o.ends_at, all_day: o.all_day }));
      const { error } = await admin.from("agenda").upsert(rows, { onConflict: "owner_id,ext_uid", ignoreDuplicates: false });
      if (error) throw new Error("Gagal menyimpan acara dari kalender.");
    }
    const gone = [...have.values()].filter((r) => r.ext_uid && !seen.has(r.ext_uid) && !r.edited).map((r) => r.id);
    if (gone.length) await admin.from("agenda").delete().in("id", gone);
    await admin.from("calendar_links").update({ last_import_at: new Date().toISOString(), last_error: null }).eq("user_id", userId);
    return { ok: true as const, count: list.length };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Kalender tidak bisa dibaca.";
    await admin.from("calendar_links").update({ last_import_at: new Date().toISOString(), last_error: msg.slice(0, 200) }).eq("user_id", userId);
    return { ok: false as const, error: msg };
  }
}
