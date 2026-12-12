import { PublicDocument } from "@/components/PublicDocument";
export { siteMetadata as metadata } from "@/components/SiteDocument";

export default function PublicRootLayout({ children }: { children: React.ReactNode }) {
  return <PublicDocument>{children}</PublicDocument>;
}
