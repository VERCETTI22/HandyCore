import type { Metadata } from "next";
import { Manrope } from "next/font/google";

// The public site loads Latin only; the admin panel is in Russian.
const manrope = Manrope({ subsets: ["latin", "cyrillic"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Админка", template: "%s · Админка HandyCore" },
  description: null,
  robots: { index: false, follow: false },
  alternates: { canonical: null },
  // one-time links carry a secret in the address
  referrer: "no-referrer",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="ru" className={manrope.className}>
      {children}
    </div>
  );
}
