import { PublicShell } from "@/components/public-shell";
import { getMe } from "@/lib/me";
import { isDemoMode } from "@/lib/supabase/config";

export default async function AjakTumbuhLayout({ children }: { children: React.ReactNode }) {
  const member = isDemoMode ? false : !!(await getMe()).user;
  return <PublicShell member={member}>{children}</PublicShell>;
}
