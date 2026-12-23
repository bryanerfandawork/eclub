"use client";

import Link from "next/link";
import { useState } from "react";
import { removeRoute, saveRoute } from "@/app/actions/ws-money";
import type { FormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";
import { useActionState } from "@/lib/action-state";
import { safe } from "@/lib/safe-action";
import type { BookRoute } from "@/lib/ws-money";

type Opt = { id: string; name: string };

/** QRIS usaha yang uangnya masuk ke kantong pribadi (SQL 121). Tiap orang hanya bisa menautkan kantong pribadinya sendiri. */
export function RoutesCard({ book, bookName, owner, routes, pockets, personal, allowed }: { book: string; bookName: string; owner: boolean; routes: BookRoute[] | null; pockets: Opt[]; personal: Opt[]; allowed: boolean }) {
  const [add, setAdd] = useState(false);
  return (
    <div id={`qris-${book}`} className="mt-4 scroll-mt-24 border-t border-line pt-4">
      <h3 className="text-sm font-bold text-heading">📲 QRIS yang masuk ke rekening pribadi</h3>
      <p className="mt-0.5 text-xs text-muted">Tim melaporkan uang masuk, Anda tinggal ACC atau tolak. Setelah di-ACC, uangnya tercatat di kantong pribadi Anda dan di {bookName}.</p>
      {routes === null ? (
        <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-xs text-muted">Bagian ini aktif setelah SQL 121 dijalankan.</p>
      ) : (
        <>
          {routes.length > 0 && (
            <ul className="mt-3 space-y-2">
              {routes.map((r) => (
                <RouteRow key={r.id} r={r} owner={owner} pockets={pockets} personal={personal} />
              ))}
            </ul>
          )}
          {!allowed ? (
            <Link href="/fitur-plus" className="mt-2 inline-block text-xs font-semibold text-brand">
              🔒 Fitur Plus · Lihat fitur Plus ›
            </Link>
          ) : add ? (
            <RouteForm book={book} pockets={pockets} personal={personal} close={() => setAdd(false)} />
          ) : (
            <button type="button" onClick={() => setAdd(true)} className="mt-3 w-full rounded-xl border border-dashed border-line py-3 text-sm font-semibold text-brand hover:border-gold">
              + Hubungkan QRIS ke kantong pribadi saya
            </button>
          )}
          <p className="mt-2 text-[11px] text-muted">QRIS-nya masuk ke rekening orang lain? Kalau dia pengelola buku ini, minta dia menghubungkan dari akunnya. Kalau tidak, buat kantong biasa di atas dan pilih &quot;Tidak, hanya dicatat&quot;.</p>
        </>
      )}
    </div>
  );
}

function RouteRow({ r, owner, pockets, personal }: { r: BookRoute; owner: boolean; pockets: Opt[]; personal: Opt[] }) {
  const [edit, setEdit] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(safe(removeRoute), {});
  return (
    <li className="rounded-2xl border border-line p-3">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-heading">{r.name}</span>
          <span className="block text-xs text-muted">{r.mine ? `Masuk ke ${r.personal_name ?? "kantong yang sudah dihapus"} (pribadi Anda)` : `Masuk ke rekening ${r.holder}`}</span>
          {!r.live && <span className="block text-xs font-semibold text-danger">Tidak aktif. {r.mine ? "Pilih ulang kantong pribadinya." : `Minta ${r.holder} memperbaruinya.`}</span>}
        </span>
        {r.mine && !edit && (
          <button type="button" onClick={() => setEdit(true)} className="rounded-lg px-2 py-1 text-xs font-semibold text-brand hover:bg-paper">
            Ubah
          </button>
        )}
        {(r.mine || owner) && (
          <form action={action} data-confirm={`Lepas ${r.name}? Tim tidak bisa memilihnya lagi. Catatan lama tetap ada.`} data-confirm-ok="Ya, lepas">
            <input type="hidden" name="id" value={r.id} />
            <button className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-paper hover:text-danger">Lepas</button>
          </form>
        )}
      </div>
      <FormMessage state={state} />
      {edit && <RouteForm book={r.book_id} r={r} pockets={pockets} personal={personal} close={() => setEdit(false)} />}
    </li>
  );
}

function RouteForm({ book, r, pockets, personal, close }: { book: string; r?: BookRoute; pockets: Opt[]; personal: Opt[]; close: () => void }) {
  const [state, action] = useActionState<FormState, FormData>(safe(saveRoute), {});
  if (state?.message)
    return (
      <div className="mt-3">
        <FormMessage state={state} />
        <button type="button" onClick={close} className="btn-ghost mt-2 w-full py-2 text-sm">
          Tutup
        </button>
      </div>
    );
  return (
    <form action={action} className="mt-3 space-y-3 rounded-2xl bg-paper p-3.5">
      <input type="hidden" name="book" value={book} />
      {r && <input type="hidden" name="id" value={r.id} />}
      <label className="block">
        <span className="text-xs font-medium text-muted">Nama QRIS (ini yang dilihat tim)</span>
        <input name="name" required maxLength={40} defaultValue={r?.name} className="input mt-1" placeholder="Misal: QRIS Toko" />
      </label>
      <label className="block">
        <span className="text-xs font-medium text-muted">Uangnya masuk ke kantong pribadi mana?</span>
        <select name="personal" required defaultValue={r?.personal_id ?? (personal.length === 1 ? personal[0].id : "")} className="input mt-1">
          <option value="" disabled>
            Pilih kantong pribadi
          </option>
          {personal.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {pockets.length > 1 ? (
        <label className="block">
          <span className="text-xs font-medium text-muted">Pemasukannya ditulis di kantong usaha mana?</span>
          <select name="pocket" required defaultValue={r?.pocket_id ?? pockets[0].id} className="input mt-1">
            {pockets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-[11px] text-muted">Hanya untuk catatan. Saldo kantong usaha ini baru naik saat Anda menekan Setor ke usaha.</span>
        </label>
      ) : (
        <input type="hidden" name="pocket" value={pockets[0]?.id ?? ""} />
      )}
      <div className="flex gap-2">
        <SubmitButton className="btn-primary flex-1">{r ? "Simpan" : "Hubungkan"}</SubmitButton>
        <button type="button" onClick={close} className="btn-ghost">
          Batal
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
