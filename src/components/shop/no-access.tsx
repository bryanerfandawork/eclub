import Link from "next/link";
import { Lock } from "lucide-react";

/** Operator membuka menu di luar perannya (SQL 098). */
export function NoAccess({ what }: { what: string }) {
  return (
    <div className="card p-6 text-sm text-muted">
      <p className="flex items-center gap-2 font-bold text-heading"><Lock className="h-4 w-4 text-brand" /> {what} bukan bagian peran Anda</p>
      <p className="mt-1">Minta pemilik bisnis menambah peran Anda di Bisnisku › Tim.</p>
      <Link href="/bisnis" className="mt-3 inline-block font-semibold text-brand">Kembali ke Bisnisku</Link>
    </div>
  );
}
