import { Suspense } from "react";
import { connection } from "next/server";
import { requireAccountPage } from "@/lib/account/session";
import { getDescriptionHistory } from "@/lib/account/queries";
import { AccountHeader, AccountLoading } from "@/components/account/AccountShell";
import { RefreshAccount } from "@/components/account/AccountActions";
import { DescriptionHistory } from "@/components/account/DescriptionHistory";

import { accountText, english, type AccountCopy } from "@/lib/account/text";

async function HistoryContent({ copy }: { copy: AccountCopy }) {
  const { href } = accountText(copy);
  await connection();
  const userId = await requireAccountPage(href("/account/history"));
  const initial = await getDescriptionHistory(userId).catch(() => null);
  return <DescriptionHistory key={JSON.stringify(initial)} initial={initial} />;
}

export function HistoryPage({ copy = english }: { copy?: AccountCopy }) {
  const { t } = accountText(copy);
  return (
    <>
      <AccountHeader title={t("Description history")} page="history" action={<RefreshAccount />} />
      <Suspense fallback={<AccountLoading label={t("Loading your descriptions…")} />}>
        <HistoryContent copy={copy} />
      </Suspense>
    </>
  );
}
