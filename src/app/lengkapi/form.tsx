"use client";

import { useState } from "react";
import { useActionState } from "@/lib/action-state";
import { completeOnboarding } from "@/app/actions/profile";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { PROVINCES, REGENCIES } from "@/lib/regions";
import { HEARD_FROM } from "@/lib/acquisition";

type Init = {
  username: string;
  whatsapp: string;
  birth_date: string;
  province: string;
  regency: string;
};

export function OnboardingForm({ init, next }: { init: Init; next: string }) {
  const [state, action] = useActionState(completeOnboarding, undefined);
  const [prov, setProv] = useState(init.province);
  const [reg, setReg] = useState(init.regency);
  const regs = REGENCIES.filter((r) => r[1] === prov);
  return (
    <>
      <form action={action} className="card mt-6 space-y-4 p-5 lg:p-7">
        <input type="hidden" name="next" value={next} />
        <div>
          <label className="label" htmlFor="username">
            Pilih username
          </label>
          <div className="flex items-center rounded-xl border border-line bg-white focus-within:border-brand">
            <span className="pl-3 text-muted">@</span>
            <input
              id="username"
              name="username"
              required
              minLength={3}
              maxLength={20}
              pattern="[a-zA-Z0-9_.]{3,20}"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              defaultValue={init.username}
              placeholder="namaanda"
              className="w-full rounded-xl bg-transparent px-2 py-2.5 text-sm text-heading outline-none"
            />
          </div>
          <p className="mt-1 text-xs text-muted">
            Dipakai teman untuk mengajak Anda ke Aktivitas dan Linimasa. 3-20 huruf kecil, angka, titik, atau garis bawah. Bisa diganti nanti di Profil.
          </p>
        </div>
        <div>
          <label className="label" htmlFor="whatsapp">
            Nomor WhatsApp
          </label>
          <input
            id="whatsapp"
            name="whatsapp"
            type="tel"
            inputMode="tel"
            required
            defaultValue={init.whatsapp}
            placeholder="081234567890"
            className="input"
          />
        </div>
        <input type="hidden" name="gender_asked" value="1" />
        <div>
          <span className="label">Jenis kelamin</span>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["L", "👨 Laki-laki"],
              ["P", "👩 Perempuan"],
            ].map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-3 py-2.5 text-sm font-medium text-heading has-[:checked]:border-brand has-[:checked]:bg-gold-soft/40">
                <input type="radio" name="gender" value={v} required className="h-4 w-4 accent-[#8b2220]" /> {l}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">Untuk tampilan avatar Teman Tumbuh Anda (bisa diganti nanti).</p>
        </div>
        <div>
          <label className="label" htmlFor="birth_date">
            Tanggal lahir <span className="font-normal text-muted">(ada hadiah ulang tahun 🎁)</span>
          </label>
          <input
            id="birth_date"
            name="birth_date"
            type="date"
            required
            defaultValue={init.birth_date}
            min="1920-01-01"
            max={new Date().toISOString().slice(0, 10)}
            className="input"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="province">
              Provinsi
            </label>
            <select
              id="province"
              name="province"
              required
              value={prov}
              onChange={(e) => {
                setProv(e.target.value);
                setReg("");
              }}
              className="input"
            >
              <option value="">Pilih provinsi</option>
              {PROVINCES.map(([c, n]) => (
                <option key={c} value={c}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="regency">
              Kota / kabupaten
            </label>
            <select
              id="regency"
              name="regency"
              required
              value={reg}
              onChange={(e) => setReg(e.target.value)}
              disabled={!prov}
              className="input disabled:opacity-50"
            >
              <option value="">
                {prov ? "Pilih kota/kabupaten" : "Pilih provinsi dulu"}
              </option>
              {regs.map(([c, , n]) => (
                <option key={c} value={c}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="heard_from">
            Tahu EClub dari mana? <span className="font-normal text-muted">(boleh dilewati)</span>
          </label>
          <select id="heard_from" name="heard_from" defaultValue="" className="input">
            <option value="">Pilih salah satu</option>
            {HEARD_FROM.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-start gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            name="wa_opt_in"
            defaultChecked
            className="mt-0.5 h-4 w-4 accent-[#8b2220]"
          />
          <span>
            Kirimi saya info pembayaran, jadwal, dan kabar event lewat WhatsApp. Bisa
            dimatikan kapan saja di Profil.
          </span>
        </label>
        <FormMessage state={state} />
        <SubmitButton className="btn-primary w-full py-3">
          Simpan & lanjut
        </SubmitButton>
      </form>
    </>
  );
}
