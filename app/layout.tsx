import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { PlusIcon } from "@/components/ui/icons";
import "./globals.css";
import { Sidebar } from "./sidebar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Retool GTM Demo Generator",
  description: "Research a company, get internal-tool use cases, and build one as a Retool app.",
};

// The app frame: the sidebar on the left, the page on the right. The frame
// fills the window and each side scrolls on its own, so the sidebar stays put.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="flex h-dvh overflow-hidden">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Small screens have no sidebar, so this bar is the way back home. */}
          <header className="flex h-12 shrink-0 items-center justify-between border-b border-line px-4 md:hidden">
            <Link href="/" className="text-title font-semibold">
              Retool GTM Demo Generator
            </Link>
            <Link href="/" className={buttonStyles("secondary")}>
              <PlusIcon className="size-3.5" />
              New research
            </Link>
          </header>
          <main className="flex-1 overflow-y-auto">{children}</main>
        </div>
      </body>
    </html>
  );
}
