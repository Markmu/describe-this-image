import { SiteDocument, siteMetadata } from "@/components/SiteDocument";

export const metadata = siteMetadata;

export default function PublicRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";
  const analyticsEnabled = /^G-[A-Z0-9]+$/.test(measurementId);

  const analytics = analyticsEnabled && (
    <head>
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} />
      <script
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('set', {
              allow_google_signals: false,
              allow_ad_personalization_signals: false,
              page_referrer: document.referrer ? new URL(document.referrer).origin : ''
            });
            gtag('config', '${measurementId}');
          `,
        }}
      />
    </head>
  );

  return <SiteDocument head={analytics}>{children}</SiteDocument>;
}
