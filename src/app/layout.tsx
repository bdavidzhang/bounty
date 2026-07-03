import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/components/Session";
import { Header } from "@/components/Header";

export const metadata: Metadata = {
  title: "CodeBounty — a market for idle coding-agent capacity",
  description:
    "Post coding tasks, or spend your leftover weekly agent capacity solving others' bounties for credits.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <SessionProvider>
          <Header />
          <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
          <footer className="mx-auto max-w-4xl px-4 py-8 text-xs" style={{ color: "var(--muted)" }}>
            CodeBounty · turn this week&apos;s unused agent capacity into credits ·{" "}
            <a href="https://github.com/bdavidzhang/bounty" className="underline">
              source
            </a>
          </footer>
        </SessionProvider>
      </body>
    </html>
  );
}
