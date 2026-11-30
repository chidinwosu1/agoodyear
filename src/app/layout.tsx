import type { Metadata, Viewport } from "next";
import { Noto_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const noto = Noto_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-noto", display: "swap" });

export const metadata: Metadata = {
  title: { default: "The Good Year · Begin with God", template: "%s · The Good Year" },
  description: "Speak Life. Discover Purpose. Take Action. A faith-based annual life planner.",
  manifest: "/manifest.webmanifest",
  applicationName: "The Good Year",
  appleWebApp: { capable: true, title: "The Good Year", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f6ef" },
    { media: "(prefers-color-scheme: dark)", color: "#161c1a" },
  ],
  width: "device-width",
  initialScale: 1,
};

const themeScript = `try{var t=localStorage.getItem("goodyear:theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={noto.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">Skip to content</a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
