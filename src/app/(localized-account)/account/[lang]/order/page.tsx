import { Suspense } from "react";
import { Receipt } from "@/components/account/Receipt";
import { accountLanguage, accountCopy } from "@/lib/i18n/account";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { strings } = await accountCopy(accountLanguage((await params).lang));
  return { title: strings["YOUR ORDER"] };
}

export default function Order() {
  return (
    <Suspense fallback={<p role="status">…</p>}>
      <Receipt />
    </Suspense>
  );
}
