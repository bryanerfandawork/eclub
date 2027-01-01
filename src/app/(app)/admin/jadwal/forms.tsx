"use client";

import { useActionState } from "@/lib/action-state";
import { adminAddSlots, adminSaveEvent, adminSaveMentoring } from "@/app/actions/schedule";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";
import { useState } from "react";
import { EVENT_PAGE_NAMES } from "@/lib/event-offer";
import { PROVINCES, REGENCIES } from "@/lib/regions";

export function SlotForm() {
  const [state, action] = useActionState<FormState, FormData>(adminAddSlots, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label className="label">Tanggal</label>
        <input type="date" name="date" required className="input" />
      </div>
      <div className="sm:col-span-1 lg:col-span-2">
        <label className="label">Jam (WIB), pisahkan koma</label>
        <input name="times" required className="input" placeholder="10:00, 13:00, 19:30" />
      </div>
      <div>
        <label className="label">Durasi (menit)</label>
        <input name="duration" inputMode="numeric" defaultValue="60" className="input" />
      </div>
      <div>
        <label className="label">Mentor</label>
        <input name="mentor" className="input" placeholder="Nama mentor" />
      </div>
      <div>
        <label className="label">Topik</label>
        <input name="topic" className="input" defaultValue="Mentoring bisnis 1-on-1" />
      </div>
      <div>
        <label className="label">Harga umum (Rp)</label>
        <input name="price" inputMode="numeric" defaultValue="499000" className="input" />
      </div>
      <div>
        <label className="label">Harga member Plus (Rp)</label>
        <input name="plus_price" inputMode="numeric" defaultValue="399000" className="input" />
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <label className="label">Link meeting (Zoom/Google Meet, opsional)</label>
        <input name="meet_link" className="input" placeholder="https://meet.google.com/..." />
      </div>
      <div className="flex items-end">
        <SubmitButton className="btn-primary w-full">Tambah slot</SubmitButton>
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export type MentoringInit = { active: boolean; hours: number[]; duration_min: number; mentor: string; meet_link: string | null; price: number; plus_price: number; intro_price: number | null; intro_until: string | null };

/** Jadwal mentoring yang terbuka otomatis setiap hari (SQL 174). */
export function DailyMentoringForm({ c }: { c: MentoringInit }) {
  const [state, action] = useActionState<FormState, FormData>(adminSaveMentoring, {});
  const until = c.intro_until ? new Date(Date.parse(c.intro_until) - 1000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) : "";
  const field = (name: string, label: string, value: string | number, extra?: React.InputHTMLAttributes<HTMLInputElement>, hint?: string) => (
    <div>
      <label className="label" htmlFor={`m-${name}`}>{label}</label>
      <input id={`m-${name}`} name={name} defaultValue={value} className="input" {...extra} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="flex items-center gap-2 text-sm font-semibold text-heading sm:col-span-2 lg:col-span-4">
        <input type="checkbox" name="active" defaultChecked={c.active} className="h-4 w-4 accent-brand" /> Buka jadwal otomatis setiap hari
      </label>
      {field("hours", "Jam mulai (WIB)", c.hours.join(", "), undefined, "13 berarti 13.00. Pisahkan dengan koma.")}
      {field("duration", "Durasi (menit)", c.duration_min, { inputMode: "numeric" })}
      {field("mentor", "Mentor", c.mentor)}
      {field("meet_link", "Link Zoom atau Google Meet", c.meet_link ?? "", { placeholder: "https://" })}
      {field("price", "Harga normal (Rp)", c.price, { inputMode: "numeric" })}
      {field("plus_price", "Harga member Plus (Rp)", c.plus_price, { inputMode: "numeric" })}
      {field("intro_price", "Harga perkenalan (Rp)", c.intro_price ?? "", { inputMode: "numeric" }, "Kosong berarti tidak ada harga coret.")}
      {field("intro_until", "Perkenalan sampai tanggal", until, { type: "date" }, "Sesudah itu harganya kembali normal sendiri.")}
      <div className="sm:col-span-2 lg:col-span-4">
        <SubmitButton className="btn-primary">Simpan jadwal harian</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export type EventInit = {
  id: string; title: string; description: string | null; speaker: string | null; starts_at: string; duration_min: number; price: number; plus_price: number;
  capacity: number | null; meet_link: string | null; recording_url: string | null; regency: string | null; location: string | null;
  early_price?: number | null; early_until?: string | null; guided_price?: number | null; guided_capacity?: number | null; slug?: string | null;
  bonus_solo?: string | null; bonus_guided?: string | null; bonus_days?: number | null; guided_mentoring?: boolean; materials_url?: string | null;
};
const wib = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString();

/** Jadwal berikutnya: isi sama, tanggal digeser per 4 minggu (hari yang sama) sampai lewat hari ini. Link dan rekaman diisi baru. */
function nextBatch(e: EventInit): EventInit {
  const w = 28 * 86_400_000;
  const n = Math.max(1, Math.ceil((Date.now() - Date.parse(e.starts_at)) / w)) * w;
  const geser = (iso: string) => new Date(Date.parse(iso) + n).toISOString();
  return { ...e, starts_at: geser(e.starts_at), early_until: e.early_until ? geser(e.early_until) : null, meet_link: null, recording_url: null };
}

/** init = isi awal. copy = disimpan sebagai acara baru, bukan mengubah yang lama. */
export function EventForm({ init, copy }: { init?: EventInit; copy?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(adminSaveEvent, {});
  const [prov, setProv] = useState(init?.regency?.slice(0, 2) ?? "");
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {init && !copy && <input type="hidden" name="id" value={init.id} />}
      <div className="sm:col-span-2">
        <label className="label">Judul</label>
        <input name="title" required defaultValue={init?.title} className="input" placeholder="Webinar: Menemukan Spark" />
      </div>
      <div>
        <label className="label">Tanggal</label>
        <input type="date" name="date" required defaultValue={init ? wib(init.starts_at).slice(0, 10) : undefined} className="input" />
      </div>
      <div>
        <label className="label">Jam (WIB)</label>
        <input type="time" name="time" defaultValue={init ? wib(init.starts_at).slice(11, 16) : "19:00"} className="input" />
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <label className="label">Deskripsi</label>
        <textarea name="description" defaultValue={init?.description ?? ""} rows={2} className="input" />
      </div>
      <div>
        <label className="label">Pembicara</label>
        <input name="speaker" defaultValue={init?.speaker ?? ""} className="input" />
      </div>
      <div>
        <label className="label">Durasi (menit)</label>
        <input name="duration" inputMode="numeric" defaultValue={init?.duration_min ?? 90} className="input" />
      </div>
      <div>
        <label className="label">Harga umum (Rp, 0 = gratis)</label>
        <input name="price" inputMode="numeric" defaultValue={init?.price ?? 0} className="input" />
      </div>
      <div>
        <label className="label">Harga member Plus dan Pro AI (Rp)</label>
        <input name="plus_price" inputMode="numeric" defaultValue={init?.plus_price ?? 0} className="input" />
      </div>
      <div>
        <label className="label">Kuota kursi (kosong = bebas)</label>
        <input name="capacity" defaultValue={init?.capacity ?? ""} inputMode="numeric" className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Link acara (Zoom/Meet)</label>
        <input name="meet_link" defaultValue={init?.meet_link ?? ""} className="input" placeholder="https://..." />
      </div>
      <div>
        <label className="label">Link rekaman (setelah acara)</label>
        <input name="recording_url" defaultValue={init?.recording_url ?? ""} className="input" placeholder="https://youtube.com/..." />
      </div>
      <div>
        <label className="label">Provinsi (event offline)</label>
        <select value={prov} onChange={(e) => setProv(e.target.value)} className="input">
          <option value="">Online / semua kota</option>
          {PROVINCES.map(([c, n]) => (
            <option key={c} value={c}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Kota / kabupaten</label>
        <select name="regency" defaultValue={init?.regency ?? ""} disabled={!prov} className="input disabled:opacity-50">
          <option value="">-</option>
          {REGENCIES.filter((r) => r[1] === prov).map(([c, , n]) => (
            <option key={c} value={c}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label">Lokasi / alamat</label>
        <input name="location" defaultValue={init?.location ?? ""} className="input" placeholder="Misal: Hotel X, Jl. Asia Afrika, Bandung" />
      </div>
      <input type="hidden" name="offer" value="1" />
      <div className="sm:col-span-2 lg:col-span-4">
        <label className="label">Halaman penjualan</label>
        <select name="slug" defaultValue={init?.slug ?? ""} className="input">
          <option value="">Tidak ada, cukup di daftar event</option>
          {EVENT_PAGE_NAMES.map(([s, n]) => <option key={s} value={s}>{n}</option>)}
        </select>
        <p className="mt-1 text-xs text-muted">Halaman Nyala Lagi otomatis memakai jadwal terdekat yang masih ada kursinya. Isi materi di halaman itu dibuat untuk pelatihan 2,5 jam bersama Bryan.</p>
      </div>
      <div>
        <label className="label">Harga awal (Rp, kosong = tidak ada)</label>
        <input name="early_price" inputMode="numeric" defaultValue={init?.early_price ?? ""} className="input" />
      </div>
      <div>
        <label className="label">Harga awal berlaku sampai</label>
        <input type="date" name="early_until" defaultValue={init?.early_until ? wib(new Date(Date.parse(init.early_until) - 1000).toISOString()).slice(0, 10) : ""} className="input" />
      </div>
      <div>
        <label className="label">Harga paket Didampingi (Rp, kosong = tidak ada)</label>
        <input name="guided_price" inputMode="numeric" defaultValue={init?.guided_price ?? ""} className="input" />
      </div>
      <div>
        <label className="label">Kuota Didampingi</label>
        <input name="guided_capacity" inputMode="numeric" defaultValue={init?.guided_capacity ?? ""} className="input" />
      </div>
      {init && init.bonus_days !== undefined && <input type="hidden" name="bonus_ready" value="1" />}
      <div>
        <label className="label">Bonus paket Mandiri</label>
        <select name="bonus_solo" defaultValue={init?.bonus_solo ?? ""} className="input">
          <option value="">Tidak ada</option>
          <option value="plus">EClub Plus 1 bulan</option>
          <option value="pro">EClub Pro AI 1 bulan</option>
        </select>
      </div>
      <div>
        <label className="label">Syarat: aktif berapa hari</label>
        <input name="bonus_days" inputMode="numeric" defaultValue={init?.bonus_days ?? 7} className="input" />
        <p className="mt-1 text-xs text-muted">Dihitung mulai hari acara. 0 = langsung. Berlaku untuk bonus Plus di kedua paket.</p>
      </div>
      <div>
        <label className="label">Bonus paket Didampingi</label>
        <select name="bonus_guided" defaultValue={init?.bonus_guided ?? ""} className="input">
          <option value="">Tidak ada</option>
          <option value="plus">EClub Plus 1 bulan</option>
          <option value="pro">EClub Pro AI 1 bulan</option>
        </select>
      </div>
      {init?.guided_mentoring !== undefined && (
        <label className="flex items-center gap-2 text-sm">
          <input type="hidden" name="mentoring_ready" value="1" />
          <input type="checkbox" name="guided_mentoring" defaultChecked={init.guided_mentoring} className="h-4 w-4 accent-brand" /> Didampingi mendapat 1 sesi mentoring 1-on-1
        </label>
      )}
      <div>
        <label className="label">Link bahan peserta</label>
        <input name="materials_url" defaultValue={init?.materials_url ?? ""} className="input" placeholder="Folder Google Drive" />
        <p className="mt-1 text-xs text-muted">Boleh kosong. Untuk bahan tambahan di luar Bahan siap pakai. Hanya terlihat oleh peserta.</p>
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-4">
        <input type="checkbox" name="notify_city" className="h-4 w-4 accent-brand" /> Kabari member yang tinggal di kota ini lewat WhatsApp setelah disimpan
      </label>
      <div className="sm:col-span-2 lg:col-span-4">
        <SubmitButton className="btn-primary">{copy ? "Buat jadwal baru" : init ? "Simpan perubahan" : "Simpan event"}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export const NextBatchForm = ({ e }: { e: EventInit }) => <EventForm init={nextBatch(e)} copy />;
