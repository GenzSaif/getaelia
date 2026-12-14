import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AELIA — Think clearly, create freely",
  description:
    "AELIA is a next-generation AI platform for chat, writing, research and planning.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
