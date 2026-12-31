import { heldBalance } from "@/lib/pockets";
import { BookLinksForm } from "@/components/team/task-money";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { archiveBook, removeBookMember, respondBook, restoreBook } from "@/app/actions/finance-books";
import { PageHeader } from "@/components/ui";
import { BOOK_EMOJI, bookKindLabel, ROLE_LABEL, type Book } from "@/lib/finance";
import { getBooks, getPockets } from "@/lib/finance-server";
import { rupiah } from "@/lib/format";
import { getMe } from "@/lib/me";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { isDemoMode } from "@/lib/supabase/config";
import { start } from "@/lib/warm";
import { createClient } from "@/lib/supabase/server";
import { BookSettings, InviteForm, MemberAccess, NewBookForm } from "./client";

export const metadata = { title: "Buku Keuangan Bersama" };

type Person = { user_id: string; full_name: string | null; username: string | null; role: Book["role"]; status: "invited" | "active"; pocket_ids: string[] | null };

export default async function BukuPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const sp = await searchParams;
  const [books, pockets, acc, me, bizLimit, fundLimit] = await Promise.all([getBooks(), getPockets(), getAccount(), isDemoMode ? Promise.resolve({ user: null, row: null }) : getMe(), getLimit("fin_books"), getLimit("fin_fund")]);
  const plus = acc.plan === "plus" || isAdmin(acc.role);
  const active = books.filter((b) => b.status === "active");
  const invites = books.filter((b) => b.status === "invited");
  const supabase = isDemoMode ? null : await createClient();
  const people = new Map<string, Person[]>();
  let workspaces: { id: string; name: string; note?: string }[] = [];
  const links = new Map<string, string[]>();
  let archived: { id: string; kind: Book["kind"]; name: string }[] = [];
  if (supabase) {
    // Empat bahan yang tidak saling menunggu berangkat bersamaan.
    const memQ = start(supabase.from("workspace_members").select("role, workspaces(id, name, kind, archived)").eq("user_id", me.user?.id ?? "").eq("status", "active").in("role", ["owner", "admin"]));
    const linkQ = start(supabase.from("ws_fin_links").select("workspace_id, book_id"));
    const archQ = start(supabase.from("fin_books").select("id, kind, name").eq("owner_id", me.user?.id ?? "").eq("archived", true).order("created_at"));
    const res = await Promise.all(active.map((b) => supabase.rpc("fin_book_people", { p_book: b.id })));
    active.forEach((b, i) => people.set(b.id, (res[i].data ?? []) as Person[]));
    // Aktivitas yang boleh saya hubungkan (SQL 070): milik saya / saya Pengelola, plus tim di bawahnya (Aktivitas Induk).
    const { data: mem } = await memQ;
    const lead = ((mem ?? []) as unknown as { workspaces: { id: string; name: string; kind: string; archived: boolean } | null }[])
      .map((m) => m.workspaces)
      .filter((w): w is { id: string; name: string; kind: string; archived: boolean } => !!w && w.kind !== "project" && !w.archived);
    workspaces = lead.map((w) => ({ id: w.id, name: w.name }));
    const kidsRes = await Promise.all(lead.map((w) => supabase.rpc("ws_children", { p_parent: w.id })));
    kidsRes.forEach((r, i) => {
      const kids = ((r.data as { children?: { id: string; name: string; status: string; archived?: boolean; kind?: string }[] } | null)?.children ?? []).filter((c) => c.status === "active" && !c.archived && c.kind !== "project");
      for (const c of kids) if (!workspaces.some((w) => w.id === c.id)) workspaces.push({ id: c.id, name: c.name, note: `Tim di bawah ${lead[i].name}` });
    });
    const { data: lk } = await linkQ;
    for (const l of (lk ?? []) as { workspace_id: string; book_id: string }[]) links.set(l.book_id, [...(links.get(l.book_id) ?? []), l.workspace_id]);
    const { data: arch } = await archQ;
    archived = (arch ?? []) as typeof archived;
  }
  const ownBiz = active.filter((b) => b.mine && b.kind === "business").length;
  const ownBooks = active.filter((b) => b.mine).length;
  const ownFund = active.filter((b) => b.mine && b.kind === "fund").length;

  return (
    <>
      <Link href="/keuangan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ChevronLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader
        eyebrow="Keuangan · Bersama"
        title="Usaha, keluarga & kas bersama"
        desc="Punya lebih dari satu usaha? Buat buku untuk masing-masing. Kelola uang keluarga bersama pasangan, catat uang titipan (kas kantor, arisan, iuran, infaq), atau ajak staf keuangan mencatat transaksi usaha."
      />

      {books.length === 0 && <div className="card p-6 text-sm text-muted">Fitur ini aktif setelah pembaruan database (SQL 029) dijalankan.</div>}

      {invites.map((b) => (
        <section key={b.id} className="mb-4 rounded-2xl border border-gold bg-gold-soft/50 p-4">
          <p className="text-sm text-heading">
            {BOOK_EMOJI[b.kind]} <b>{b.owner_name ?? "Seseorang"}</b> mengajak Anda mengelola <b>{b.name}</b> sebagai <b>{ROLE_LABEL[b.role]}</b>.
          </p>
          <p className="mt-1 text-xs text-muted">{b.role === "manager" ? "Anda bisa melihat dan mencatat semua kantong di buku ini." : "Anda bisa mencatat transaksi di kantong yang diizinkan pemilik."} Keuangan Pribadi Anda tetap rahasia.</p>
          <form action={respondBook} className="mt-3 flex gap-2">
            <input type="hidden" name="book_id" value={b.id} />
            <button name="accept" value="1" className="btn-primary py-2">Terima</button>
            <button name="accept" value="0" className="btn-ghost py-2">Tolak</button>
          </form>
        </section>
      ))}

      {books.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
          {active.map((b) => {
            const list = pockets.filter((p) => p.book_id === b.id);
            const ppl = people.get(b.id) ?? [];
            return (
              <section key={b.id} id={b.id} className="card scroll-mt-24 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-muted">{bookKindLabel(b)}{!b.mine && ` · milik ${b.owner_name ?? "orang lain"}`}</p>
                    <h2 className="truncate text-lg font-bold text-heading">
                      {BOOK_EMOJI[b.kind]} {b.name}
                    </h2>
                  </div>
                  <Link href={`/keuangan?b=${b.id}`} className="btn-ghost shrink-0 py-1.5 text-sm">
                    Buka
                  </Link>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {list.length} kantong · saldo {rupiah(heldBalance(list))}
                </p>
                {b.workspace_id && (
                  <Link href={`/tim/${b.workspace_id}`} className="mt-2 inline-flex items-center gap-1 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-brand">
                    👥 Terhubung ke Aktivitas
                  </Link>
                )}

                <h3 className="mt-4 text-sm font-bold text-heading">Anggota</h3>
                <ul className="mt-2 divide-y divide-line">
                  {ppl.map((p) => (
                    <li key={p.user_id} className="py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-heading">
                            {p.full_name ?? "Anggota"} {p.user_id === me.user?.id && <span className="font-normal text-muted">(Anda)</span>}
                          </span>
                          <span className="block text-xs text-muted">
                            {p.username ? `@${p.username} · ` : ""}
                            {ROLE_LABEL[p.role]}
                            {p.status === "invited" && " · menunggu diterima"}
                            {p.role === "recorder" && (p.pocket_ids ? ` · ${p.pocket_ids.length} kantong` : " · semua kantong")}
                          </span>
                        </span>
                        {p.role !== "owner" && (b.mine || p.user_id === me.user?.id) && (
                          <form action={removeBookMember} data-confirm={p.user_id === me.user?.id ? "Yakin keluar dari buku ini?" : p.status === "invited" ? "Batalkan undangan ini?" : "Yakin keluarkan anggota ini dari buku?"} data-confirm-ok={p.user_id === me.user?.id ? "Ya, keluar" : p.status === "invited" ? "Ya, batalkan" : "Ya, keluarkan"}>
                            <input type="hidden" name="book_id" value={b.id} />
                            <input type="hidden" name="user_id" value={p.user_id} />
                            <button className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-paper hover:text-danger">
                              {p.user_id === me.user?.id ? "Keluar" : p.status === "invited" ? "Batalkan" : "Keluarkan"}
                            </button>
                          </form>
                        )}
                      </div>
                      {b.mine && p.role !== "owner" && <MemberAccess bookId={b.id} person={p} pockets={list} />}
                    </li>
                  ))}
                </ul>

                {b.mine &&
                  (b.owner_plus ? (
                    <InviteForm bookId={b.id} kind={b.kind} pockets={list} />
                  ) : (
                    <Link href="/paket" className="mt-3 block rounded-xl bg-gold-soft/60 p-3 text-sm text-heading">
                      Ajak pasangan atau staf keuangan mengelola buku ini dengan <b>EClub Plus</b>. Yang diajak boleh akun gratis. <span className="font-semibold text-brand">Lihat Plus ›</span>
                    </Link>
                  ))}
                {b.kind !== "family" && (b.role === "owner" || b.role === "manager") && (
                  <details className="mt-3 rounded-2xl bg-paper p-3" id={`aktivitas-${b.id}`}>
                    <summary className="cursor-pointer text-sm font-semibold text-heading">
                      🔗 Aktivitas yang memakai buku ini{(links.get(b.id) ?? []).length ? ` (${(links.get(b.id) ?? []).length})` : ""}
                    </summary>
                    <p className="mt-1 mb-2 text-xs text-muted">Boleh lebih dari satu, mis. kantor pusat + toko. Saat tugas selesai, tim mengisi uang masuk/keluar ke buku ini tanpa bisa melihat saldo. Atur wajib/tidaknya di Aktivitas › Pengaturan.</p>
                    {workspaces.length || (links.get(b.id) ?? []).length ? (
                      <BookLinksForm book={b.id} linked={links.get(b.id) ?? []} choices={[...workspaces, ...(links.get(b.id) ?? []).filter((x) => !workspaces.some((w) => w.id === x)).map((x) => ({ id: x, name: "Aktivitas lain" }))]} />
                    ) : (
                      <Link href="/tim" className="text-xs font-semibold text-brand">Belum punya aktivitas. Buat di menu Aktivitas ›</Link>
                    )}
                  </details>
                )}
                {b.mine && <BookSettings book={b} />}
                {/* Buku terakhir milik sendiri tidak bisa diarsipkan: EClub otomatis membuat "Usaha saya" lagi bila tidak ada buku sama sekali. */}
                {b.mine && ownBooks > 1 && (
                  <form action={archiveBook} className="mt-2 text-right">
                    <input type="hidden" name="id" value={b.id} />
                    <button className="text-xs font-semibold text-muted hover:text-danger">Arsipkan buku ini</button>
                  </form>
                )}
              </section>
            );
          })}
          <NewBookForm plus={plus} ownBiz={ownBiz} ownFund={ownFund} bizLimit={bizLimit} fundLimit={fundLimit} initial={sp.new === "fund" || sp.new === "family" ? sp.new : "business"} />
          {archived.length > 0 && (
            <section className="card p-5">
              <h2 className="font-bold text-heading">Buku diarsipkan</h2>
              <p className="mt-0.5 text-xs text-muted">Catatannya masih tersimpan. Pulihkan untuk memakainya lagi.{!plus && " Paket gratis: maksimal 1 usaha & 1 kas bersama aktif."}</p>
              <ul className="mt-2 divide-y divide-line">
                {archived.map((a) => {
                  const blocked = !plus && (a.kind === "family" || active.some((b) => b.mine && b.kind === a.kind));
                  return (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="min-w-0 truncate text-ink">{BOOK_EMOJI[a.kind]} {a.name}</span>
                      {blocked ? (
                        <Link href="/paket" className="shrink-0 text-xs font-semibold text-brand">Pulihkan dengan Plus ›</Link>
                      ) : (
                        <form action={restoreBook}>
                          <input type="hidden" name="id" value={a.id} />
                          <button className="btn-ghost shrink-0 py-1.5 text-xs">Pulihkan</button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}

      <details className="card mt-6 p-5 text-sm">
        <summary className="cursor-pointer font-bold text-heading">🔒 Siapa bisa melihat apa?</summary>
        <ul className="mt-3 space-y-2 text-muted">
          <li><b className="text-heading">Pribadi</b> tetap rahasia. Buku Pribadi tidak pernah bisa dilihat siapa pun, termasuk pasangan dan tim.</li>
          <li><b className="text-heading">Pengelola</b> melihat dan mencatat semua kantong, dan bisa menambah kantong. Cocok untuk pasangan atau partner usaha.</li>
          <li><b className="text-heading">Pencatat</b> hanya mencatat di kantong yang Anda izinkan, dan setiap catatannya masuk ke lonceng Anda. Cocok untuk staf keuangan atau kasir.</li>
          <li>Hanya <b className="text-heading">pemilik buku</b> yang bisa mengundang, mengubah akses, dan mengarsipkan.</li>
        </ul>
      </details>
    </>
  );
}
