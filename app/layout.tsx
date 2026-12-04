import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Nav from "@/components/Nav";
import LiveUpdates from "@/components/LiveUpdates";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Watch Party", template: "%s | Watch Party" },
  description: "Watch the streams together, with the schedule, groups, brackets and match stats.",
};

export const viewport: Viewport = { themeColor: "#09090c" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-page font-sans text-ink antialiased`}>
        <Nav />
        <LiveUpdates />
        {children}
        <footer className="mt-24 border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-[13px] text-dim sm:px-6">
            <p>Watch Party</p>
            <p>
              Data from <a href="https://www.realtimeprod.com" className="text-muted hover:text-ink">Realtime Production</a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
