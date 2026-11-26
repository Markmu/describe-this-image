import { SiteDocument, siteMetadata } from "@/components/SiteDocument";

export const metadata = siteMetadata;

export default function PrivateRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <SiteDocument>{children}</SiteDocument>;
}
