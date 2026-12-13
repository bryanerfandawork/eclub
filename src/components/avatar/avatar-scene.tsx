import type { ReactNode } from "react";

const HILLS = {
  pagi: ["#F3D7A8", "#E9C38A", "#D9AE6E"],
  siang: ["#F1DFB8", "#E3C995", "#D2B276"],
  sore: ["#E8A784", "#D88B6C", "#B96F57"],
  malam: ["#4A2024", "#3A181B", "#2A1114"],
} as const;

/** Latar "dunia" di belakang Teman Tumbuh: bukit berlapis + panggung batu, seperti adegan game. */
export function AvatarScene({ sky = "pagi", children, height = 190 }: { sky?: keyof typeof HILLS; children: ReactNode; height?: number }) {
  const [h1, h2, h3] = HILLS[sky];
  return (
    <div className="relative flex w-full justify-center" style={{ height }}>
      <svg aria-hidden viewBox="0 0 300 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] w-full">
        <defs>
          <radialGradient id={`plat-${sky}`} cx="50%" cy="30%" r="70%">
            <stop offset="0" stopColor="#F6E6C4" />
            <stop offset=".6" stopColor="#D9B877" />
            <stop offset="1" stopColor="#9C7A40" />
          </radialGradient>
        </defs>
        <path d="M0 70 Q60 30 120 60 T240 50 T300 55 V120 H0 Z" fill={h1} opacity=".7" />
        <path d="M0 85 Q70 55 150 80 T300 72 V120 H0 Z" fill={h2} opacity=".8" />
        <path d="M0 100 Q90 82 170 98 T300 92 V120 H0 Z" fill={h3} />
        <ellipse cx="150" cy="104" rx="62" ry="11" fill="#000" opacity=".18" />
        <ellipse cx="150" cy="100" rx="58" ry="10" fill={`url(#plat-${sky})`} />
        <ellipse cx="138" cy="97" rx="22" ry="3" fill="#fff" opacity=".35" />
      </svg>
      <div className="relative z-10 self-end pb-[6%]">{children}</div>
    </div>
  );
}
