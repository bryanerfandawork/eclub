/**
 * Pembaca kotak "Tindak lanjut" tanpa AI (Plus): setiap baris jadi usulan tugas/acara/tahapan.
 *
 *   @andi kirim proposal Jumat               → tugas untuk Andi, tenggat Jumat
 *   @andi @budi siapkan booth besok penting  → Andi + Budi ikut mengerjakan, tandai penting
 *   [Promosi] @rina posting IG tiap Senin    → tugas rutin di tahapan Promosi (dibuat baru bila belum ada)
 *   + desain poster (bukti: foto)            → poin checklist untuk tugas di atasnya ("+ # Konten" = judul grup)
 *   @rina cek stok ke tugas Belanja bulanan  → poin baru di tugas yang sudah ada
 *   tahapan baru: Persiapan acara            → tahapan / area kerja baru
 *   rapat evaluasi Senin 10.00 di kantor     → acara (peserta rapat ikut diundang)
 */
import type { Proposal } from "./meeting-shared";

export type ParseCtx = {
  today: string;
  me: string;
  people: { id: string; u: string | null; name: string }[];
  sections: { id: string; name: string }[];
  tasks: { id: string; title: string }[];
  /** Peserta rapat (diundang ke acara). */
  attendees: string[];
  approval?: boolean;
};

const DAYS: Record<string, number> = { senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6, minggu: 7, ahad: 7 };
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
const DAY_RE = "senin|selasa|rabu|kamis|jum'?at|sabtu|minggu|ahad";

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const isoDay = (d: string) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const pad = (n: number) => String(n).padStart(2, "0");
let seq = 0;
export const newKey = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Cari tanggal di teks. Mengembalikan tanggal + teks tanpa kata tanggal. */
export function findDate(text: string, today: string): { date: string | null; rest: string } {
  let t = ` ${text} `;
  let date: string | null = null;
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => string | null) => {
    if (date) return;
    const m = t.match(re);
    if (!m) return;
    const d = fn(m);
    if (d) {
      date = d;
      t = t.replace(m[0], " ");
    }
  };
  take(/\s(?:pada |tgl\.? |tanggal )?hari ini\s/i, () => today);
  take(/\s(?:pada )?besok(?: pagi| siang| sore| malam)?\s/i, () => addDays(today, 1));
  take(/\s(?:pada )?lusa\s/i, () => addDays(today, 2));
  take(/\s(?:dalam |paling lambat )?(\d{1,3}) hari(?: lagi| ke depan)?\s/i, (m) => addDays(today, Number(m[1])));
  take(/\s(?:dalam |paling lambat )?(\d{1,2}) minggu(?: lagi| ke depan)?\s/i, (m) => addDays(today, Number(m[1]) * 7));
  take(/\sminggu depan\s/i, () => addDays(today, 7));
  take(/\sakhir bulan\s/i, () => {
    const [y, mo] = today.split("-").map(Number);
    return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
  });
  take(/\sakhir minggu\s/i, () => addDays(today, 7 - isoDay(today) || 7));
  take(/\s(?:tgl\.?|tanggal)?\s?(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\s/i, (m) => {
    const [y0] = today.split("-").map(Number);
    let y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : y0;
    const d = `${y}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
    if (Number(m[2]) > 12 || Number(m[1]) > 31) return null;
    if (!m[3] && d < today) y++;
    return `${y}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  });
  take(/\s(?:tgl\.?|tanggal)?\s?(\d{1,2}) (jan|feb|mar|apr|mei|may|jun|jul|agu|agt|aug|sep|okt|oct|nov|des|dec)[a-z]*(?: (\d{4}))?\s/i, (m) => {
    const [y0] = today.split("-").map(Number);
    let y = m[3] ? Number(m[3]) : y0;
    const mo = MONTHS[m[2].toLowerCase().slice(0, 3)];
    if (!mo) return null;
    if (!m[3] && `${y}-${pad(mo)}-${pad(Number(m[1]))}` < today) y++;
    return `${y}-${pad(mo)}-${pad(Number(m[1]))}`;
  });
  take(/\s(?:tgl\.?|tanggal) (\d{1,2})\s/i, (m) => {
    const [y, mo] = today.split("-").map(Number);
    let d = `${y}-${pad(mo)}-${pad(Number(m[1]))}`;
    if (d < today) d = mo === 12 ? `${y + 1}-01-${pad(Number(m[1]))}` : `${y}-${pad(mo + 1)}-${pad(Number(m[1]))}`;
    return d;
  });
  take(new RegExp(`\\s(?:hari |pada |sebelum |paling lambat )?(${DAY_RE})( depan)?\\s`, "i"), (m) => {
    const want = DAYS[m[1].toLowerCase().replace("'", "")] ?? DAYS[m[1].toLowerCase()];
    if (!want) return null;
    let diff = (want - isoDay(today) + 7) % 7;
    if (diff === 0) diff = 7;
    if (m[2]) diff += diff < 7 ? 7 : 0;
    return addDays(today, diff);
  });
  return { date, rest: t.replace(/\s+/g, " ").trim() };
}

/** Jam: "10.00", "jam 9", "13:30-15:00", "pukul 10 s/d 12". */
export function findTime(text: string): { start: string | null; end: string | null; rest: string } {
  let t = ` ${text} `;
  const hm = "(\\d{1,2})(?:[.:](\\d{2}))?";
  const re = new RegExp(`\\s(?:jam|pukul|pkl\\.?)?\\s?${hm}(?:\\s?(?:wib|pagi|siang|sore|malam))?\\s?(?:-|–|s\\/d|sd|sampai)\\s?(?:jam|pukul)?\\s?${hm}(?:\\s?wib)?\\s`, "i");
  const one = new RegExp(`\\s(?:(?:jam|pukul|pkl\\.?)\\s?${hm}|(\\d{1,2})[.:](\\d{2}))(?:\\s?(wib|pagi|siang|sore|malam))?\\s`, "i");
  const fix = (h: string, m?: string, part?: string) => {
    let hh = Number(h);
    if (part && /sore|malam/i.test(part) && hh < 12) hh += 12;
    if (part && /siang/i.test(part) && hh < 6) hh += 12;
    if (hh > 23 || Number(m ?? 0) > 59) return null;
    return `${pad(hh)}:${pad(Number(m ?? 0))}`;
  };
  let m = t.match(re);
  if (m) {
    t = t.replace(m[0], " ");
    return { start: fix(m[1], m[2]), end: fix(m[3], m[4]), rest: t.replace(/\s+/g, " ").trim() };
  }
  m = t.match(one);
  if (m) {
    t = t.replace(m[0], " ");
    const start = m[1] ? fix(m[1], m[2], m[5]) : fix(m[3], m[4], m[5]);
    return { start, end: null, rest: t.replace(/\s+/g, " ").trim() };
  }
  return { start: null, end: null, rest: text };
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Cocokkan nama ke daftar (persis, mengandung, atau kata yang sama). */
function matchName<T extends { name?: string; title?: string }>(q: string, list: T[]): T | undefined {
  const n = norm(q);
  if (!n) return undefined;
  const label = (x: T) => norm(x.name ?? x.title ?? "");
  return (
    list.find((x) => label(x) === n) ??
    list.find((x) => label(x).includes(n) || n.includes(label(x))) ??
    list.find((x) => {
      const w = new Set(label(x).split(" ").filter((y) => y.length > 2));
      const hits = n.split(" ").filter((y) => w.has(y)).length;
      return hits >= Math.max(1, Math.ceil(w.size / 2));
    })
  );
}

/** "@budi" / "@BudiSantoso" → id anggota. */
function personOf(tag: string, people: ParseCtx["people"]) {
  const t = tag.toLowerCase();
  return (
    people.find((p) => p.u && p.u.toLowerCase() === t) ??
    people.find((p) => p.name.replace(/\s+/g, "").toLowerCase() === t) ??
    people.find((p) => p.name.toLowerCase().split(/\s+/)[0] === t) ??
    people.find((p) => (p.u ?? "").toLowerCase().startsWith(t) || p.name.toLowerCase().replace(/\s+/g, "").startsWith(t))
  );
}

/** Tulisan CC untuk poin checklist: @username, atau id bila tidak punya username. */
export const ccTag = (id: string, people: ParseCtx["people"]) => {
  const u = people.find((x) => x.id === id)?.u;
  return u ? `@${u}` : id;
};

const AGENDA_RE = /^(rapat|meeting|acara|kunjungan|jadwalkan|agendakan|kopdar|pertemuan|kajian|presentasi|sosialisasi|pelatihan|workshop|survei lokasi|survey lokasi|temu)\b/i;
const SECTION_RE = /^(?:buat\s+)?(tahapan|area(?: kerja)?|bagian|divisi|mata kuliah|kelompok)\s+baru\s*:?\s*(.+)$/i;
const ADD_TO_RE = /\s(?:ke|di|untuk)\s+tugas\s+["“]?(.+?)["”]?\s*$/i;

function flags(text: string) {
  let t = ` ${text} `;
  const out: { important: boolean; acc: boolean; repeat: Proposal["repeat"]; days: number[]; proof: string | null } = { important: false, acc: false, repeat: "", days: [], proof: null };
  if (/\s(!penting|penting|urgent|segera|prioritas)\s/i.test(t)) {
    out.important = true;
    t = t.replace(/\s(!penting|penting|urgent|segera|prioritas)\s/gi, " ");
  }
  if (/\s(perlu acc|wajib acc|harus acc|\(acc\)|pakai acc)\s/i.test(t)) {
    out.acc = true;
    t = t.replace(/\s(perlu acc|wajib acc|harus acc|\(acc\)|pakai acc)\s/gi, " ");
  }
  const rep = t.match(new RegExp(`\\s(?:tiap|setiap)\\s+((?:(?:${DAY_RE})(?:\\s*(?:,|dan|&)\\s*)?)+)\\s`, "i"));
  if (rep) {
    out.repeat = "days";
    out.days = [...new Set((rep[1].toLowerCase().match(new RegExp(DAY_RE, "g")) ?? []).map((d) => DAYS[d.replace("'", "")] ?? DAYS[d]).filter(Boolean))];
    t = t.replace(rep[0], " ");
  } else if (/\s(?:tiap|setiap) hari\s/i.test(t)) {
    out.repeat = "daily";
    t = t.replace(/\s(?:tiap|setiap) hari\s/i, " ");
  } else if (/\s(?:tiap|setiap) minggu\s/i.test(t)) {
    out.repeat = "days";
    t = t.replace(/\s(?:tiap|setiap) minggu\s/i, " ");
  } else if (/\s(?:tiap|setiap) bulan\s/i.test(t)) {
    out.repeat = "monthly";
    t = t.replace(/\s(?:tiap|setiap) bulan\s/i, " ");
  }
  const pr = t.match(/\s\(?bukti:?\s+(foto|video|dokumen|file|link|catatan|angka|lokasi)\)?\s/i);
  if (pr) {
    out.proof = pr[1].toLowerCase() === "file" ? "dokumen" : pr[1].toLowerCase();
    t = t.replace(pr[0], " ");
  }
  return { ...out, rest: t.replace(/\s+/g, " ").trim() };
}

const clean = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, "")
    .replace(/^(?:tolong|mohon|harap)\s+/i, "")
    .replace(/^./, (c) => c.toUpperCase())
    .slice(0, 160);

/** Baca seluruh isi kotak Tindak lanjut jadi daftar usulan. */
export function parseFollowups(text: string, ctx: ParseCtx): Proposal[] {
  const out: Proposal[] = [];
  const newSections = new Map<string, string>();
  const sectionRef = (name: string) => {
    const hit = matchName(name, ctx.sections);
    if (hit) return hit.id;
    const key = name.trim().slice(0, 40);
    if (!newSections.has(key.toLowerCase())) {
      newSections.set(key.toLowerCase(), key);
      out.push({ key: newKey(), on: true, kind: "section", title: key });
    }
    return `new:${newSections.get(key.toLowerCase())}`;
  };
  let last: Proposal | null = null;

  for (const raw of text.split(/\n/)) {
    if (!raw.trim()) continue;
    // Poin checklist untuk usulan di atasnya: baris diawali "+", atau menjorok ke dalam.
    const sub = raw.match(/^\s*\+\s*(.+)$/) ?? (last && /^(\s{2,}|\t)/.test(raw) ? raw.match(/^\s*(?:[-•*]|\d+[.)])?\s*(.+)$/) : null);
    if (sub && last && (last.kind === "task" || last.kind === "item")) {
      last.items = [last.items, sub[1].trim()].filter(Boolean).join("\n");
      continue;
    }
    let line = raw.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim();
    if (!line) continue;

    const sec = line.match(SECTION_RE);
    if (sec) {
      sectionRef(sec[2]);
      last = null;
      continue;
    }

    // [Nama tahapan] di depan.
    let section = "";
    const br = line.match(/^\[([^\]]{1,40})\]\s*/);
    if (br) {
      section = sectionRef(br[1]);
      line = line.slice(br[0].length);
    }

    // @mention
    const tags = [...line.matchAll(/@([\p{L}0-9_.]{2,30})/gu)].map((m) => m[1].replace(/\.+$/, ""));
    const ids = [...new Set(tags.map((t) => personOf(t, ctx.people)?.id).filter((x): x is string => !!x))];
    line = line.replace(/@([\p{L}0-9_.]{2,30})/gu, " ").replace(/\s+/g, " ").trim();
    const guessed: string[] = [];

    if (AGENDA_RE.test(line)) {
      const tm = findTime(line);
      const dt = findDate(tm.rest, ctx.today);
      let rest = dt.rest;
      let place = "";
      const at = rest.match(/\s(?:di|lokasi|tempat)\s+(.+)$/i);
      if (at) {
        place = at[1].trim();
        rest = rest.slice(0, at.index).trim();
      }
      const p: Proposal = {
        key: newKey(),
        on: true,
        kind: "agenda",
        title: clean(rest) || "Rapat lanjutan",
        date: dt.date ?? ctx.today,
        start: tm.start ?? "09:00",
        end: tm.end ?? "",
        place,
        guests: ids.length ? ids : ctx.attendees,
        guessed: [...(dt.date ? [] : ["tanggal"]), ...(tm.start ? [] : ["jam"])],
      };
      out.push(p);
      last = null;
      continue;
    }

    const f = flags(line);
    const dt = findDate(f.rest, ctx.today);
    let rest = dt.rest;

    // "... ke tugas Belanja bulanan" → poin di tugas yang sudah ada.
    const to = rest.match(ADD_TO_RE);
    const target = to ? matchName(to[1], ctx.tasks) : undefined;
    if (to && target) {
      rest = rest.slice(0, to.index).trim();
      const p: Proposal = {
        key: newKey(),
        on: true,
        kind: "item",
        title: clean(rest),
        task_id: target.id,
        items: rest ? `${clean(rest)}${f.proof ? ` (bukti: ${f.proof})` : ""}${ids[0] ? ` (cc: ${ccTag(ids[0], ctx.people)})` : ""}` : "",
      };
      out.push(p);
      last = p;
      continue;
    }

    const assignee = ids[0] ?? ctx.me;
    if (!ids[0]) guessed.push("pengerjaan");
    const due = dt.date ?? addDays(ctx.today, 7);
    if (!dt.date) guessed.push("tenggat");
    const title = clean(rest) || "Tindak lanjut rapat";
    const p: Proposal = {
      key: newKey(),
      on: true,
      kind: "task",
      title,
      assignee,
      helpers: ids.slice(1),
      plan_date: due < ctx.today ? due : ctx.today,
      due_date: due,
      important: f.important,
      need_approval: f.acc && !!ctx.approval,
      section,
      repeat: f.repeat,
      days: f.repeat === "days" ? (f.days.length ? f.days : [isoDay(due)]) : [],
      items: f.proof ? `${title} (bukti: ${f.proof})` : "",
      guessed,
    };
    out.push(p);
    last = p;
  }
  return out;
}
