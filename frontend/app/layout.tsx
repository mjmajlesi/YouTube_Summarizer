import type { Metadata } from "next";
import { Geist_Mono, Vazirmatn } from "next/font/google";
import "./globals.css";

const vazir = Vazirmatn({
  variable: "--font-vazir",
  subsets: ["arabic", "latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "یادداشت‌یار یوتیوب — یادگیری بدون دیدن ویدیو",
  description: "لینک یوتیوب بده، یادداشت آموزشی کامل فارسی با تایم‌استمپ تحویل بگیر.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body
        className={`${vazir.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
