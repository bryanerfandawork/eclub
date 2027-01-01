import Link from "next/link";
import { Go } from "@/components/go";
import { ChevronRight, UserCheck } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { BizPitch } from "@/components/shop/biz-pitch";
import { NeedSql } from "@/components/shop/need-sql";
import { Schedule, type Person } from "@/components/shift/schedule";
import { GraceSetting } from "@/components/shift/grace";
import { OneStart } from "@/components/shift/one-start";
import { ROLE_LABEL, TIER_LABEL, getTeamPeople } from "@/lib/biz-team";
import { hariSingkat, rupiah } from "@/lib/format";
import { getMe } from "@/lib/me";
import { GeoSettings } from "@/components/geo/settings";
import { getGeoRule } from "@/lib/work-geo-server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { GRACE_DEFAULT, clockAt, diffText, diffTone, durText, lateText, overdue } from "@/lib/shift";
import { getRoster, getShiftPlans, getShifts, getShopActivities } from "@/lib/shift-server";
import { addDays, localNow, shopZone } from "@/lib/shop-profile";
import { canShop, getMyShop } from "@/lib/shop-server";

export const metadata = { title: "Shift · Bisnisku" };

export default async function ShiftBisnisPage() {
  const [{ ready, shop, access }, account, me] = await Promise.all([getMyShop(), getAccount(), getMe()]);
  if (!ready) return <NeedSql n="056" />;
  if (!shop) return <Go to="/bisnis" />;
  const owner = access.owner;
  if (!owner && !canShop(access, "laporan")) return <Go to="/shift" />;
  if (owner && !(account.plan === "plus" || isAdmin(account.role))) return <BizPitch />;
  const zone = shopZone(shop.province);
  const today = localNow(zone.tz).date;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const [plans, roster, shifts, team, acts, geo, geoLimit] = await Promise.all([getShiftPlans(shop.id), getRoster(shop.id, today, week[6]), getShifts({ shopId: shop.id, limit: 40 }), owner ? getTeamPeople(shop.id) : Promise.resolve([]), owner ? getShopActivities(shop.id, shop.workspace_id) : Promise.resolve([]), owner ? getGeoRule("shop", shop.id) : Promise.resolve(null), getLimit("work_geo")]);
  const geoPaid = geoLimit !== 0 || isAdmin(account.role);
  if (!plans) return <NeedSql n="135" />;
  const live = shifts.filter((s) => !s.ended_at);
  const past = shifts.filter((s) => s.ended_at);
  const waiting = roster.filter((r) => r.day === today && !shifts.some((s) => s.work_date === today && s.plan_id === r.plan_id && s.user_id === r.user_id));
  const people: Person[] = [
    ...(me.user ? [{ id: me.user.id, name: me.row?.full_name || "Saya", hint: "Pemilik" }] : []),
    ...(team ?? []).filter((p) => p.user_id !== me.user?.id).map((p) => ({ id: p.user_id, name: p.full_name || p.username || "Anggota", hint: [p.roles.map((r) => ROLE_LABEL[r] ?? r).join(", ") || p.ws_names[0] || "Tim", TIER_LABEL[p.tier]].filter(Boolean).join(" · ") })),
  ];
  return (
    <>
      <PageHeader eyebrow={shop.name} title="Shift tim" desc="Kasir, stok, dapur, siapa pun yang bekerja. Jam masuk, uang laci, penjualan, stok, dan tugasnya tercatat per shift." action={<Link href="/shift" className="btn-ghost">Shift saya</Link>} />
      <section className="card mb-5 p-5">
        <h2 className="flex items-center gap-2 font-bold text-heading"><UserCheck className="h-4 w-4 text-gold" /> Hari ini</h2>
        {live.length + waiting.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{plans.length ? "Tidak ada yang sedang bertugas." : "Buat jadwal pertama di bawah. Cukup nama, jam, dan orangnya."}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line text-sm">
            {live.map((s) => (
              <li key={s.id}><Link href={`/bisnis/shift/${s.id}`} className="flex items-center gap-3 py-2.5">
                <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-success" />
                <span className="min-w-0 flex-1"><b className="text-heading">{s.user_name}</b> <span className="text-muted">{s.plan_name}{s.duty ? ` · ${s.duty}` : ""}</span><span className="block text-xs text-muted">Mulai {clockAt(s.started_at, zone.tz)} · {durText(s.started_at)}{s.late_min > 0 ? <span className="font-semibold text-danger"> · {lateText(s.late_min)}</span> : null}{s.place ? ` · 📍 ${s.place}` : ""}{overdue(s) ? <span className="font-semibold text-danger"> · jadwal selesai {clockAt(s.plan_end!, zone.tz)}, belum ditutup</span> : null}</span></span>
                <ChevronRight className="h-4 w-4 text-muted" />
              </Link></li>
            ))}
            {waiting.map((r) => {
              const p = plans.find((x) => x.id === r.plan_id);
              return <li key={r.plan_id + r.user_id} className="flex items-center gap-3 py-2.5"><span className="h-2.5 w-2.5 shrink-0 rounded-full bg-line" /><span className="min-w-0 flex-1"><b className="text-heading">{r.name}</b> <span className="text-muted">{p?.name}{r.duty ? ` · ${r.duty}` : ""}</span><span className="block text-xs text-muted">Jadwal {p?.start_time.slice(0, 5).replace(":", ".")}, belum mulai</span></span></li>;
            })}
          </ul>
        )}
      </section>
      {owner && plans.length + shifts.length > 0 && <OneStart list={acts} />}
      {owner && <Schedule plans={plans} people={people} roster={roster} week={week} today={today} />}
      {owner && geo && <div className="mt-5"><GeoSettings kind="shop" id={shop.id} rule={geo.rule} known={geo.known} paid={geoPaid} people={people.filter((p) => p.id !== me.user?.id).map((p) => ({ id: p.id, name: p.name }))} /></div>}
      {owner && <GraceSetting value={shop.pos?.shift_grace ?? GRACE_DEFAULT} />}
      <section className="card mt-5 p-5">
        <h2 className="font-bold text-heading">Riwayat shift</h2>
        {past.length === 0 ? <p className="mt-2 text-sm text-muted">Shift yang selesai muncul di sini, lengkap dengan rinciannya.</p> : (
          <ul className="mt-2 divide-y divide-line text-sm">
            {past.map((s) => (
              <li key={s.id}><Link href={`/bisnis/shift/${s.id}`} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1"><b className="text-heading">{s.user_name}</b> <span className="text-muted">{s.plan_name}</span><span className="block text-xs text-muted">{hariSingkat(s.work_date)}, {clockAt(s.started_at, zone.tz)}–{clockAt(s.ended_at!, zone.tz)} · {durText(s.started_at, s.ended_at)}{s.late_min > 0 ? ` · ${lateText(s.late_min)}` : ""}</span></span>
                <span className="shrink-0 text-right">{!!s.summary?.orders && <b className="block text-heading">{rupiah(s.summary.sales)}</b>}{s.opening_cash != null && <span className={`block text-xs font-semibold ${diffTone(s.counted_cash == null ? null : s.counted_cash - (s.expected_cash ?? 0))}`}>{diffText(s.counted_cash == null ? null : s.counted_cash - (s.expected_cash ?? 0))}</span>}</span>
                <ChevronRight className="h-4 w-4 text-muted" />
              </Link></li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
