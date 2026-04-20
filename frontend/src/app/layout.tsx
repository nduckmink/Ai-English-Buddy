import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Mochi — AI English Tutor",
  description: "Học tiếng Anh cùng robot Mochi vui vẻ!",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${nunito.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full font-[var(--font-nunito)] bg-gradient-to-br from-indigo-50 via-white to-purple-50" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
