import { SEBUTAN_AFFILIATE, SEBUTAN_MEMBER } from "./sebutan";

/** Grup WhatsApp khusus (SQL 129). Aman dipakai di client & server. */
export type WaGroupKind = "member" | "affiliate";
export type WaGroup = { kind: WaGroupKind; url: string; joined: boolean; snoozed: boolean; active: boolean };

export const WA_GROUP: Record<WaGroupKind, { name: string; title: string; body: string }> = {
  member: {
    name: SEBUTAN_MEMBER,
    title: `Selamat datang, ${SEBUTAN_MEMBER}!`,
    body: `Anda punya grup WhatsApp khusus bersama member ${SEBUTAN_MEMBER} lain. Tempat bertanya, saling menyemangati, dan tahu kabar baru lebih dulu.`,
  },
  affiliate: {
    name: SEBUTAN_AFFILIATE,
    title: `Grup khusus ${SEBUTAN_AFFILIATE}`,
    body: `Belajar cara mengajak yang enak, berbagi pengalaman, dan dapat bahan promosi bersama ${SEBUTAN_AFFILIATE} lain.`,
  },
};

/** Grup yang linknya sudah diisi admin (penanda publik, tanpa link). */
export function waGroupsOn(settings: Record<string, unknown>): WaGroupKind[] {
  const v = settings.wa_groups_on;
  return Array.isArray(v) ? v.filter((k): k is WaGroupKind => k === "member" || k === "affiliate") : [];
}

export const WA_GROUP_GRACE_DEFAULT = 30;
/** Masa tenggang setelah langganan habis (hari). 0 = tidak pernah dikeluarkan. */
export function waGroupGrace(v: unknown): number {
  const n = Number(v ?? WA_GROUP_GRACE_DEFAULT);
  return Number.isFinite(n) && n >= 0 ? Math.min(365, Math.floor(n)) : WA_GROUP_GRACE_DEFAULT;
}
