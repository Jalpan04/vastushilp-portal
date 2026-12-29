import type { Metadata } from "next";
import { Poppins, IBM_Plex_Sans } from "next/font/google";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/layout.css";
import "@/styles/components.css";
import "@/styles/print.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { AppShell } from "@/components/layout/AppShell";
import { DraftingSpotlight } from "@/components/ui/DraftingSpotlight";
import { cookies } from "next/headers";
import { getSession, INTERN_COOKIE } from "@/lib/auth";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-poppins",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sangath Studio Portal — Vastushilpa SANGATH LLP",
  description:
    "Internal LAN studio portal for Vastushilpa SANGATH LLP — announcements, onboarding, room booking, documentation forms, standards, and transmittals.",
  icons: {
    icon: "/brand/sangath-sun-red.png",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);
  const hasIntern = cookieStore.get(INTERN_COOKIE)?.value === "1";
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const initialAuth = {
    role: session.role,
    user: session.user,
    hasIntern,
    googleEnabled,
  };

  return (
    <html lang="en" className={`${poppins.variable} ${ibmPlexSans.variable}`}>
      <body>
        <AppProviders initialAuth={initialAuth}>
          <DraftingSpotlight />
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
