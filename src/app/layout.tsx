import type { Metadata } from "next";
import localFont from "next/font/local";
import { IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const katagamiSans = localFont({
  src: [
    {
      path: "./fonts/KatagamiSans.ttf",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "./fonts/KatagamiSans-Italic.ttf",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-katagami-sans",
  display: "swap",
});

const katagamiText = localFont({
  src: [
    {
      path: "./fonts/KatagamiText.ttf",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "./fonts/KatagamiText-Italic.ttf",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-katagami-text",
  display: "swap",
});

const katagamiRound = localFont({
  src: [
    {
      path: "./fonts/KatagamiRound.ttf",
      weight: "100 900",
      style: "normal",
    },
  ],
  variable: "--font-katagami-round",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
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
      className={`${katagamiSans.variable} ${katagamiText.variable} ${katagamiRound.variable} ${ibmPlexMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#F4F0E8] text-[#1B1917] font-sans antialiased min-h-[100dvh] selection:bg-[#B83B22] selection:text-[#FFFDF9]"
      >
        {children}
      </body>
    </html>
  );
}
