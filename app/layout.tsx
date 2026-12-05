import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Nav from "@/components/Nav";
import LiveUpdates from "@/components/LiveUpdates";
import Backdrop from "@/components/Backdrop";
import { getTournaments, realtimeVersion } from "@/lib/realtime";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Watch Party", template: "%s | Watch Party" },
  description: "Watch the streams together, with the schedule, groups, brackets and match stats.",
};

export const viewport: Viewport = { themeColor: "#09090c" };

// Theater mode, remembered: put on before the page draws, so the sections it
// hides never flash (components/StreamGrid.tsx keeps it up to date after)
const THEATER = "try{if(location.pathname==='/'&&localStorage.getItem('watchparty:theater')==='1')document.documentElement.setAttribute('data-theater','')}catch(e){}";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The backdrop: the live tournament's art, or the latest one's
  // and the version of the data the page is drawn with, so open pages can tell when theirs is old
  const [tournaments, version] = await Promise.all([getTournaments().catch(() => []), realtimeVersion(false).catch(() => null)]);
  const art = (tournaments.find((t) => t.status === "live" && t.header_image) ?? tournaments.find((t) => t.header_image))?.header_image;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEATER }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen font-sans text-ink antialiased`}>
        <Backdrop src={art} />
        <Nav />
        <LiveUpdates shown={version} />
        {children}
        <footer className="mt-24 border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-[13px] text-dim sm:px-6 lg:[html[data-theater]_&]:max-w-[1760px]">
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
