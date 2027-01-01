import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { AskAi } from "@/components/ai/ask-ai";
import { BasisSwitch, IncomeNotes } from "@/components/finance/income-notes";
import { IncomeMap } from "@/app/(app)/income/client";
import { getDreams } from "@/lib/data";
import { getJalur } from "@/lib/jalur/server";
import { getDiscResult } from "@/lib/disc/server";
import type { Factor } from "@/lib/disc/score";
import { DEFAULT_EXPENSES, EMPTY_PROFILE, recommend } from "@/lib/income";
import { getFinanceHint, getIncomeProfile } from "@/lib/income-server";
import { getIncomeNow, getNoteMonths, getNotePrefs } from "@/lib/income-notes-server";
import { isEmergency } from "@/lib/types";
import { getMyWorkspaces, wsIcon } from "@/lib/team";
import { getDealSummaries } from "@/lib/project-money-server";
import { getBooks } from "@/lib/finance-server";
import { getAccount, getLimit, isAdmin } from "@/lib/plans";
import { PAY_LABEL } from "@/lib/project-money";
import { rupiah } from "@/lib/format";

const GENERIC = ["Reseller / dropship produk", "Makanan beku / katering online", "Jasa kelola media sosial", "Kelas online kecil", "Produk digital (template, ebook)"];

/**
 * Peta Income (31 Des 2026: bagian dari Keuangan, terisi dari catatan) dan daftar ide penghasilan.
 * mode "kondisi" = halaman /income · "rencana" = lipatan Ide penghasilan di /target (tanpa judul halaman).
 */
export async function IncomePage({ mode, targets = [] }: { mode: "kondisi" | "rencana"; /** Nama target yang sudah ada. */ targets?: string[] }) {
  const [saved, dreams, disc, hint, recoLimit, wsList, books, acc, now, notes, prefs, jalur] = await Promise.all([
    getIncomeProfile(),
    getDreams(),
    getDiscResult(),
    getFinanceHint(),
    getLimit("income_reco"),
    getMyWorkspaces(),
    getBooks(),
    getAccount(),
    getIncomeNow(),
    getNoteMonths().catch(() => ({ months: [], full: [] })),
    getNotePrefs(),
    getJalur(),
  ]);
  // Kesibukan ↔ Aktivitas: ringkasan project (pemilik) atau buku usaha yang terhubung.
  const deals = mode === "kondisi" ? await getDealSummaries(wsList.filter((w) => w.role === "owner" && w.kind === "project").map((w) => w.id)) : {};
  const workspaces = wsList
    .filter((w) => !w.archived)
    .map((w) => {
      const d = deals[w.id];
      const book = books.find((b) => b.workspace_id === w.id && b.status === "active");
      const info =
        d && d.status !== "none"
          ? `Nilai ${rupiah(d.value)} · laba ${rupiah(d.net)} · ${d.closed ? "selesai" : PAY_LABEL[d.status].toLowerCase()}${d.left > 0 && !d.closed ? ` (sisa ${rupiah(d.left)})` : ""}.`
          : book
            ? `Keuangan usaha tercatat di buku "${book.name}".`
            : w.role !== "owner"
              ? `Anda ikut di sini · ${w.mine} tugas untuk Anda.`
              : null;
      const href = w.kind === "project" && w.role === "owner" ? `/tim/${w.id}?tab=keuangan` : book ? `/keuangan?b=${book.id}` : `/tim/${w.id}`;
      return { id: w.id, name: w.name, kind: w.kind, icon: wsIcon(w), info, href };
    });
  const initial = saved ?? { ...EMPTY_PROFILE, expenses: DEFAULT_EXPENSES.map((name) => ({ name, amount: 0 })) };
  const nat = disc?.result?.natural;
  const order = nat?.values ? (Object.entries(nat.values) as [Factor, number][]).sort((a, b) => b[1] - a[1]).map(([f]) => f) : [];
  const discLite = nat?.primary ? { primary: nat.primary, secondary: order.find((f) => f !== nat.primary) ?? null } : null;
  const ideas = recoLimit !== 0 ? recommend(initial, discLite, jalur?.result.rank).massive.map((x) => x.name) : GENERIC;
  const real = now && now.basis !== "estimate" ? { sources: now.sources, expenses: now.expenses } : null;
  // Peta dari catatan tampil begitu ada satu catatan uang masuk; sebelum itu taksiran tetap di depan.
  const trend = recoLimit !== 0 || isAdmin(acc.role);
  const hasNotes = notes.months.some((m) => m.income > 0);
  const top = hasNotes ? (
    <div>
      <IncomeNotes months={trend ? notes.months : notes.months.slice(-1)} kinds={prefs.kinds} canTag={prefs.ready} trend={trend} />
      {notes.full.length > 0 && prefs.ready && <BasisSwitch fromNotes={prefs.fromNotes} used={notes.full.length} />}
      {now?.basis === "running" && <p className="mt-2 text-xs text-muted">Hitungan sementara dari bulan ini. Setelah satu bulan penuh tercatat, angkanya makin tepat.</p>}
    </div>
  ) : undefined;
  const map = (
    <IncomeMap
      mode={mode}
      initial={initial}
      isNew={!saved}
      dreams={dreams.map((d) => ({ id: d.id, title: d.title, target_amount: d.target_amount, saved_amount: d.saved_amount, target_date: d.target_date, status: d.status }))}
      hint={hint}
      emergency={(() => {
        const e = dreams.find(isEmergency);
        return e ? { id: e.id, target: e.target_amount ?? 0, saved: e.saved_amount } : null;
      })()}
      ideas={ideas}
      workspaces={workspaces}
      canCreateWs={acc.plan === "plus" || isAdmin(acc.role)}
      now={real}
      top={mode === "kondisi" ? top : undefined}
      onHasTarget={targets.map((t) => t.toLowerCase())}
    />
  );
  if (mode === "rencana") return map;
  return (
    <>
      <Link href="/keuangan" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-heading">
        <ArrowLeft className="h-4 w-4" /> Keuangan
      </Link>
      <PageHeader
        eyebrow="Keuangan"
        title="Peta Income"
        desc="Uang Anda datang dari mana, berapa sisanya, dan kurang berapa untuk mimpi. Terisi sendiri dari catatan Keuangan. Kekurangannya bisa langsung dijadikan target."
        action={<AskAi q="Jelaskan Peta Income saya dengan bahasa sederhana, lalu sarankan satu langkah berikutnya.">Jelaskan peta saya</AskAi>}
      />
      {map}
    </>
  );
}
