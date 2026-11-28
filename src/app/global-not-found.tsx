import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Page Not Found | Describe This Image",
  description: "This page is unavailable. Return to Describe This Image to describe a photo or browse the guide.",
};

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="bg-stone-50 text-stone-900">
        <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center gap-4 px-6 py-12">
          <h1 className="text-4xl font-bold">Page not found</h1>
          <p>The page you requested may have moved or been removed.</p>
          <Link href="/" className="font-semibold underline underline-offset-4">
            Return to the image describer
          </Link>
        </main>
      </body>
    </html>
  );
}
