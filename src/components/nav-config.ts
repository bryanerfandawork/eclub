import {
  Award,
  Download,
  CloudUpload,
  BellRing,
  BarChart3,
  BookOpen,
  Radar,
  Heart,
  CalendarCheck2,
  CalendarDays,
  CalendarClock,
  Crosshair,
  Target,
  FolderKanban,
  ClipboardCheck,
  PieChart,
  Gem,
  Gift,
  Compass,
  Signpost,
  Sparkles,
  HandHeart,
  TrendingUp,
  GraduationCap,
  Home,
  Gamepad2,
  LayoutDashboard,
  MessagesSquare,
  Newspaper,
  Route,
  User,
  Users,
  Wallet,
  type LucideIcon,
  Landmark,
  Receipt,
  Store,
  IdCard,
  ScanLine,
  Boxes,
  Calculator,
  BookHeart,
  MoonStar,
  Sun,
  Timer,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Tombol utama di tengah menu bawah HP (dibuat menonjol). */
  primary?: boolean;
  soon?: boolean;
  /** Hanya tampil bila member punya / tergabung di ruang kerja tim (atau Plus). */
  team?: boolean;
  /** Hanya tampil bila fitur AI dinyalakan. */
  ai?: boolean;
};

/** Menu bawah HP. Mimpi (Goals) ada di Home & Hari ini, dan tetap di Menu / sidebar. */
export const mobileNav: NavItem[] = [
  { label: "Taman", href: "/dashboard", icon: Gamepad2 },
  { label: "Aktivitas", href: "/tim/linimasa", icon: FolderKanban },
  { label: "Hari ini", href: "/today", icon: CalendarCheck2, primary: true },
  { label: "Belajar", href: "/learn", icon: BookOpen },
  { label: "Profil", href: "/profile", icon: User },
];

export const sidebarNav: { section: string; items: NavItem[] }[] = [
  {
    section: "Utama",
    items: [
      { label: "Hari ini", href: "/today", icon: CalendarCheck2 },
      { label: "Panduan Hari", href: "/panduan-hari", icon: Sun },
      { label: "Pomodoro", href: "/fokus", icon: Timer },
      { label: "Pengingat", href: "/pengingat", icon: BellRing },
      { label: "Asisten Pro AI", href: "/asisten", icon: Sparkles, ai: true },
      { label: "Taman", href: "/dashboard", icon: Gamepad2 },
      { label: "Langkah Awal", href: "/journey", icon: Route },
    ],
  },
  {
    section: "Bisnisku",
    items: [
      { label: "Ringkasan bisnis", href: "/bisnis", icon: Store },
      { label: "Kasir", href: "/bisnis/kasir", icon: ScanLine },
      { label: "Stok & produk", href: "/bisnis/stok", icon: Boxes },
      { label: "Laporan usaha", href: "/bisnis/laporan", icon: BarChart3 },
      { label: "Kalkulator HPP", href: "/keuangan/hpp", icon: Calculator },
    ],
  },
  {
    section: "1 · Mimpi",
    items: [
      { label: "Mimpi Saya", href: "/goals", icon: Gem },
      { label: "My Life", href: "/my-life", icon: Heart },
    ],
  },
  {
    section: "2 · Kondisi Saat Ini",
    items: [
      { label: "Cek Posisi", href: "/posisi", icon: Compass },
      { label: "Keuangan", href: "/keuangan", icon: Wallet },
      { label: "Peta Income", href: "/income", icon: TrendingUp },
      { label: "Kekayaan Bersih", href: "/keuangan/kekayaan", icon: Landmark },
      { label: "Tagihan & Piutang", href: "/keuangan/tagihan", icon: Receipt },
    ],
  },
  {
    section: "3 · Potensi Diri",
    items: [
      { label: "Potensi Diri", href: "/potensi", icon: Sparkles },
      { label: "Tes Jalur Rezeki", href: "/jalur-rezeki", icon: Signpost },
      { label: "Tes Gaya Diri", href: "/gaya-diri", icon: PieChart },
      {
        label: "8 Wheel Entrepreneur",
        href: "/assessment/8-wheel-entrepreneur",
        icon: Radar,
      },
    ],
  },
  {
    section: "4 · Action Plan",
    items: [
      { label: "Target", href: "/target", icon: Crosshair },
      { label: "Tantangan & Kebiasaan", href: "/tantangan", icon: Target },
      { label: "Aktivitas", href: "/tim/linimasa", icon: FolderKanban, team: true },
      { label: "Acara", href: "/tim/acara", icon: CalendarClock },
      { label: "Ikhtiar Langit", href: "/amalan", icon: MoonStar },
    ],
  },
  {
    section: "5 · Evaluasi",
    items: [
      { label: "Jurnal Syukur", href: "/kebiasaan", icon: HandHeart },
      { label: "Diary", href: "/diary", icon: BookHeart },
      { label: "Evaluasi", href: "/evaluasi", icon: ClipboardCheck },
    ],
  },
  {
    section: "Belajar",
    items: [
      { label: "Learning Center", href: "/learn", icon: GraduationCap },
      { label: "Artikel", href: "/artikel", icon: Newspaper },
      { label: "Mentoring", href: "/mentoring", icon: Users },
      { label: "Event EClub", href: "/event", icon: CalendarDays },
      { label: "Bahan siap pakai", href: "/bahan", icon: Download },
      { label: "Komunitas", href: "/komunitas", icon: MessagesSquare },
      { label: "Sertifikat", href: "/sertifikat", icon: Award },
    ],
  },
  {
    section: "Akun",
    items: [
      { label: "Kartu Member", href: "/kartu", icon: IdCard },
      { label: "Ajak Teman · Komisi", href: "/affiliate", icon: Gift },
      { label: "Backup & Restore", href: "/backup", icon: CloudUpload },
      { label: "Profil & Pengaturan", href: "/profile", icon: User },
    ],
  },
];

/** Tampilan sederhana untuk member yang bergabung lewat undangan tim (belum menyusun mimpi). */
export const simpleMobileNav: NavItem[] = [
  { label: "Taman", href: "/dashboard", icon: Gamepad2 },
  { label: "Aktivitas", href: "/tim/linimasa", icon: FolderKanban },
  { label: "Hari ini", href: "/today", icon: CalendarCheck2, primary: true },
  { label: "Langkah Awal", href: "/journey", icon: Route },
  { label: "Profil", href: "/profile", icon: User },
];

export const simpleSidebarNav: { section: string; items: NavItem[] }[] = [
  {
    section: "Pekerjaan",
    items: [
      { label: "Hari ini", href: "/today", icon: CalendarCheck2 },
      { label: "Panduan Hari", href: "/panduan-hari", icon: Sun },
      { label: "Tantangan & Kebiasaan", href: "/tantangan", icon: Target },
      { label: "Pengingat", href: "/pengingat", icon: BellRing },
      { label: "Taman", href: "/dashboard", icon: Gamepad2 },
      { label: "Ikhtiar Langit", href: "/amalan", icon: MoonStar },
      { label: "Aktivitas", href: "/tim/linimasa", icon: FolderKanban },
      { label: "Acara", href: "/tim/acara", icon: CalendarClock },
    ],
  },
  {
    section: "Kenali EClub",
    items: [
      { label: "Langkah Awal & Lengkapi Diri", href: "/journey", icon: Route },
      { label: "Learning Center", href: "/learn", icon: GraduationCap },
    ],
  },
  {
    section: "Akun",
    items: [
      { label: "Kartu Member", href: "/kartu", icon: IdCard },
      { label: "Backup & Restore", href: "/backup", icon: CloudUpload },
      { label: "Profil & Pengaturan", href: "/profile", icon: User },
    ],
  },
];

/**
 * Tampilan Sederhana untuk akun Gratis (Ridha, 11 Des 2026): hanya fitur dasar, supaya orang awam tidak bingung.
 * Plus, Pro AI, Trial Plus, dan admin tetap melihat menu lengkap (sidebarNav). Fitur lain tidak dihapus:
 * halamannya tetap bisa dibuka dan dikenalkan lewat tombol "Lihat fitur Plus" (/fitur-plus).
 * `member: true` = hanya tampil bila tergabung / diundang ke Aktivitas orang lain.
 */
export type LiteItem = NavItem & { member?: boolean };

export function liteMobileNav(member: boolean): NavItem[] {
  return member
    ? [
        { label: "Mimpi", href: "/goals", icon: Gem },
        { label: "Aktivitas", href: "/tim/linimasa", icon: FolderKanban },
        { label: "Hari ini", href: "/today", icon: CalendarCheck2, primary: true },
        { label: "Keuangan", href: "/keuangan", icon: Wallet },
        { label: "Profil", href: "/profile", icon: User },
      ]
    : [
        { label: "Mimpi", href: "/goals", icon: Gem },
        { label: "Keuangan", href: "/keuangan", icon: Wallet },
        { label: "Hari ini", href: "/today", icon: CalendarCheck2, primary: true },
        { label: "Belajar", href: "/learn", icon: GraduationCap },
        { label: "Profil", href: "/profile", icon: User },
      ];
}

export const liteSidebarNav: { section: string; items: LiteItem[] }[] = [
  {
    section: "Menu",
    items: [
      { label: "Hari ini", href: "/today", icon: CalendarCheck2 },
      { label: "Panduan Hari", href: "/panduan-hari", icon: Sun },
      { label: "Pomodoro", href: "/fokus", icon: Timer },
      { label: "Pengingat", href: "/pengingat", icon: BellRing },
      { label: "Taman", href: "/dashboard", icon: Gamepad2 },
      { label: "Mimpi Saya", href: "/goals", icon: Gem },
      { label: "Keuangan", href: "/keuangan", icon: Wallet },
    ],
  },
  {
    section: "Action Plan",
    items: [
      { label: "Target", href: "/target", icon: Crosshair },
      { label: "Tantangan & Kebiasaan", href: "/tantangan", icon: Target },
      { label: "Aktivitas", href: "/tim/linimasa", icon: FolderKanban },
      { label: "Ikhtiar Langit", href: "/amalan", icon: MoonStar },
    ],
  },
  {
    section: "Lainnya",
    items: [
      { label: "Evaluasi", href: "/evaluasi", icon: ClipboardCheck },
      { label: "Diary", href: "/diary", icon: BookHeart },
      { label: "Cek Posisi", href: "/posisi", icon: Compass },
      { label: "Tes Jalur Rezeki", href: "/jalur-rezeki", icon: Signpost },
      { label: "Langkah Awal", href: "/journey", icon: Route },
      { label: "Belajar", href: "/learn", icon: GraduationCap },
      { label: "Komunitas", href: "/komunitas", icon: MessagesSquare },
      { label: "Profil", href: "/profile", icon: User },
    ],
  },
];
