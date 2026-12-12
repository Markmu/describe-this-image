import { SiteDocument } from "@/components/SiteDocument";

export function PublicDocument({
  lang,
  skip,
  children,
}: Readonly<{ lang?: string; skip?: string; children: React.ReactNode }>) {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";
  const analyticsEnabled = /^G-[A-Z0-9]+$/.test(measurementId);

  const analytics = analyticsEnabled && (
    <>
      <script
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      />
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
    </>
  );

  return (
    <SiteDocument skip={skip} lang={lang} head={analytics}>
      {children}
    </SiteDocument>
  );
}
