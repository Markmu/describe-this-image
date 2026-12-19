import { notFound } from "next/navigation";
import { accountCopy, accountLanguage } from "@/lib/i18n/account";
import { accountSections } from "@/lib/account/navigation";
import { PlansPage } from "@/components/account/PlansPage";
import { HistoryPage } from "@/components/account/HistoryPage";
import { BillingPage } from "@/components/account/BillingPage";

const pages = { history: HistoryPage, plans: PlansPage, billing: BillingPage };
const titles = { history: "Description history", plans: "Plans and credits", billing: "Manage billing" };
type Props = { params: Promise<{ lang: string; section: string }> };
export function generateStaticParams() {
  return accountSections.map((section) => ({ section }));
}

async function resolve({ params }: Props) {
  const { lang, section } = await params;
  const key = accountSections.find((k) => k === section);
  if (!key) notFound();
  return { key, copy: await accountCopy(accountLanguage(lang)) };
}
export async function generateMetadata(props: Props) {
  const { key, copy } = await resolve(props);
  return { title: copy.strings[titles[key]] + " | DescribeThisImage" };
}
export default async function Page(props: Props) {
  const { key, copy } = await resolve(props);
  const Component = pages[key];
  return <Component copy={copy} />;
}
