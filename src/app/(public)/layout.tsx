import Script from "next/script";
import { SiteDocument, siteMetadata } from "@/components/SiteDocument";

export const metadata = siteMetadata;

export default function PublicRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";
  const analyticsEnabled = /^G-[A-Z0-9]+$/.test(measurementId);

  return (
    <SiteDocument>
      {children}
      {analyticsEnabled && (
        <>
          <Script id="google-analytics-config" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag() { window.dataLayer.push(arguments); }
              gtag('js', new Date());
              gtag('config', ${JSON.stringify(measurementId)}, {
                allow_google_signals: false,
                allow_ad_personalization_signals: false,
                page_referrer: document.referrer ? new URL(document.referrer).origin : ''
              });
            `}
          </Script>
          <Script
            id="google-analytics-tag"
            src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
            strategy="afterInteractive"
          />
        </>
      )}
    </SiteDocument>
  );
}
