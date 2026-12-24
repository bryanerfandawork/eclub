import { adminWaGroupRemoved } from "@/app/actions/wa-group";
import { getSettings } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { WA_GROUP, waGroupGrace, type WaGroupKind } from "@/lib/wa-group";
import { WaGroupsForm } from "./form";

export const metadata = { title: "Admin · Grup WA" };

type Lapsed = { user_id: string; kind: WaGroupKind; name: string | null; whatsapp: string | null; lapsed_at: string; sure: boolean };
type Data = { groups: Record<WaGroupKind, { url: string; joined: number }>; lapsed: Lapsed[] };

export default async function AdminWaGroups() {
  const grace = waGroupGrace((await getSettings()).wa_group_grace_days);
  let data: Data = { groups: { member: { url: "", joined: 0 }, affiliate: { url: "", joined: 0 } }, lapsed: [] };
  if (!isDemoMode) {
    const supabase = await createClient();
    const { data: d, error } = await supabase.rpc("admin_wa_groups");
    if (error) return <section className="card p-6 text-sm text-muted">Halaman ini aktif setelah SQL 129 dijalankan.</section>;
    data = d as Data;
  }
  const rows = data.lapsed.map((r) => ({ ...r, days: Math.floor((Date.now() - Date.parse(r.lapsed_at)) / 86_400_000) }));
  const due = grace ? rows.filter((r) => r.days >= grace) : [];
  const waiting = grace ? rows.filter((r) => r.days < grace) : rows;
  const tgl = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

  const list = (items: typeof rows, isDue: boolean) => (
    <ul className="mt-3 divide-y divide-line">
      {items.map((r) => (
        <li key={r.user_id + r.kind} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <span className="min-w-0">
            <b className="text-heading">{r.name || "Member"}</b> · {r.whatsapp ? <a href={`https://wa.me/${r.whatsapp}`} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">+{r.whatsapp}</a> : "tanpa nomor WA"}
            <span className="block text-xs text-muted">
              Grup {WA_GROUP[r.kind].name} · langganan habis {tgl(r.lapsed_at)}
              {!isDue && grace > 0 && ` · sisa ${grace - r.days} hari`}
              {!r.sure && " · belum tentu ada di grup, cek nomornya dulu"}
            </span>
          </span>
          <form action={adminWaGroupRemoved}>
            <input type="hidden" name="user_id" value={r.user_id} />
            <input type="hidden" name="kind" value={r.kind} />
            <button className={isDue ? "btn-primary px-4 py-2 text-xs" : "btn-ghost px-4 py-2 text-xs"}>Sudah dikeluarkan</button>
          </form>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          [`Di grup ${WA_GROUP.member.name}`, data.groups.member.joined],
          [`Di grup ${WA_GROUP.affiliate.name}`, data.groups.affiliate.joined],
          ["Waktunya dikeluarkan", due.length],
        ].map(([l, v]) => (
          <div key={String(l)} className="card p-4">
            <p className="text-xs text-muted">{l}</p>
            <p className="mt-1 text-2xl font-bold text-heading">{v}</p>
          </div>
        ))}
      </div>

      <section className="card p-5">
        <h2 className="font-bold text-heading">Link grup</h2>
        <p className="mt-1 text-sm text-muted">Link hanya diberikan ke yang berhak: member yang aktif Plus atau Pro AI. Grup affiliate juga mengikuti masa Plus. Link komunitas untuk semua orang diatur di Pengaturan.</p>
        <WaGroupsForm member={data.groups.member.url} affiliate={data.groups.affiliate.url} grace={grace} />
      </section>

      <section className="card p-5">
        <h2 className="font-bold text-heading">Waktunya dikeluarkan ({due.length})</h2>
        <p className="mt-1 text-sm text-muted">Buka info grup di WhatsApp, cari nomornya, keluarkan, lalu tekan Sudah dikeluarkan di sini. Kalau nanti aktif lagi, ajakan bergabung muncul lagi untuknya.</p>
        {due.length ? list(due, true) : <p className="mt-3 text-sm text-muted">{grace ? "Belum ada." : "Masa tenggang 0, jadi semua dibiarkan di grup."}</p>}
      </section>

      {waiting.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold text-heading">{grace ? "Masih masa tenggang" : "Langganan sudah habis"} ({waiting.length})</h2>
          <p className="mt-1 text-sm text-muted">{grace ? "Biarkan dulu. Mereka sedang diajak aktif lagi lewat WhatsApp." : "Tetap di grup sesuai pengaturan Anda."}</p>
          {list(waiting, false)}
        </section>
      )}
    </div>
  );
}
