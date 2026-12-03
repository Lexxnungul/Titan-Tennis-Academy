import type { Metadata } from "next";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import { ACADEMY_CONFIG } from "@/config/academy";
import "./globals.css";

export const metadata: Metadata = {
  title: `${ACADEMY_CONFIG.name} — ${ACADEMY_CONFIG.tagline}`,
  description:
    "Official virtual concierge and AI tennis coach for Titan Tennis Academy. Ask about programs, court hours, rates, or tennis technique.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="h-full bg-white text-stone-900">{children}</body>
    </html>
  );
}
