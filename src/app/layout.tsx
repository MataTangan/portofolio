import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const allo = localFont({
  src: [
    {
      path: "./fonts/AlloVariable.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
  variable: "--font-allo",
  display: "swap",
});

const alloFriendly = localFont({
  src: [
    {
      path: "./fonts/AlloVariableFriendly.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
  variable: "--font-allo-friendly",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Studio Desk | Portfolio Template",
  description:
    "Interactive creative desk portfolio with tactile draggable project stickers.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${allo.variable} ${alloFriendly.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#F5F5F5] text-[#111111] font-sans antialiased min-h-[100dvh] selection:bg-[#FF5500] selection:text-[#FFFFFF]"
      >
        {children}
      </body>
    </html>
  );
}
