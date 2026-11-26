import type { Metadata } from "next";
import { Suspense } from "react";
import { Syne, DM_Mono, DM_Sans } from "next/font/google";
import "./globals.css";
import AuthLayout from "@/components/layout/AuthLayout";
import Providers from "@/components/providers";
import { T } from "@/lib/theme";

const syne = Syne({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-syne" });
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dm-mono" });
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: "LeadNexus — Dashboard",
  description: "Tableau de bord de gestion des leads",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${syne.variable} ${dmMono.variable} ${dmSans.variable}`}>
      <body className={syne.className} style={{ background: T.bg0, color: T.t1 }}>
        <Providers>
          <Suspense fallback={<div className="flex h-screen items-center justify-center" style={{ background: T.bg0, color: T.t2 }}>Chargement…</div>}>
            <AuthLayout>{children}</AuthLayout>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
