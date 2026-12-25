"use client";

import { useActionState } from "@/lib/action-state";
import { saveGoogleReview } from "@/app/actions/shop-profile";
import { SubmitButton } from "@/components/submit-button";
import { FormMessage } from "@/components/ui";

/** Tombol ke ulasan Google di halaman toko: cukup tempel link. */
export function GoogleReview({ maps }: { maps: string }) {
  const [state, action] = useActionState(saveGoogleReview, undefined);
  return (
    <details open={!maps} className="card mt-5 p-5 lg:p-6">
      <summary className="cursor-pointer font-bold text-heading">Ulasan di Google {maps ? <span className="ml-1 rounded-full bg-success/10 px-2 py-0.5 text-xs text-success">Aktif</span> : null}</summary>
      <p className="mt-2 text-sm text-muted">Sudah punya ulasan di Google Maps? Cukup tempel satu link, lalu tombol ke Google muncul di halaman toko Anda.</p>
      <form action={action} className="mt-4 space-y-4">
        <div>
          <label className="label" htmlFor="g_maps">Link toko di Google Maps</label>
          <input id="g_maps" name="maps_url" defaultValue={maps} maxLength={500} placeholder="https://maps.app.goo.gl/…" className="input" />
          <p className="mt-1 text-xs text-muted">Buka toko Anda di Google Maps › Bagikan › Salin link. Link ini sama dengan tombol Rute.</p>
        </div>
        <FormMessage state={state} />
        <SubmitButton>Simpan link Google</SubmitButton>
      </form>
    </details>
  );
}
