import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "yor-eng — Yoruba to English",
  description: "Turn spoken Yoruba into clear English, with a transcript you can trust.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
