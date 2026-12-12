import type { Metadata } from "next";
import { Libre_Franklin, Source_Serif_4 } from "next/font/google";
import "@/app/globals.css";
import "@/app/reading-pages.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AuthProvider } from "@/components/AuthProvider";
import { ACCOUNT_WELCOME_CREDITS } from "@/lib/plans";
import { SITE_NAME, SITE_ORIGIN } from "@/lib/public-pages";

const geistSans = Libre_Franklin({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Source_Serif_4({
  variable: "--font-reading-serif",
  subsets: ["latin"],
});

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: {
    default: `${SITE_NAME} – Free AI Image Describer, No Sign-Up`,
    template: `%s | ${SITE_NAME}`,
  },
  description: `Draft image descriptions, alt text and captions. Try three images without login, or sign in for ${ACCOUNT_WELCOME_CREDITS} welcome credits per account.`,
};

export function SiteDocument({
  children,
  head,
  lang = "en",
  skip,
}: Readonly<{
  children: React.ReactNode;
  lang?: string;
  skip?: string;
  head?: React.ReactNode;
}>) {
  return (
    <html
      lang={lang}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {head && <head>{head}</head>}
      <body className="min-h-full flex flex-col font-sans">
        <AuthProvider>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-white focus:p-4 focus:text-blue-700">{skip ?? "Skip to content"}</a>
          {lang === "en" && <Navbar />}
          {children}
          {lang === "en" && <Footer />}
        </AuthProvider>
      </body>
    </html>
  );
}
