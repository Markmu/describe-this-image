import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAllowedExtension } from "@/lib/extension/grants";
import { auth } from "@/auth";
import { AuthorizeExtension, AuthorizeInvalid } from "@/components/extension/AuthorizeExtension";
import { accountLoginUrl } from "@/lib/account/navigation";
import { extensionAuthorizePath, parseExtensionAuthorizeQuery } from "@/lib/extension/navigation";

export const metadata = { title: "Authorize the Chrome extension", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function AuthorizeContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const query = parseExtensionAuthorizeQuery(params);
  if (!query || !isAllowedExtension(query.client)) return <AuthorizeInvalid />;
  const session = await auth();
  if (!session?.user?.id) redirect(accountLoginUrl(extensionAuthorizePath(query)));
  return <AuthorizeExtension client={query.client} state={query.state} userName={session.user.name || "your account"} />;
}

export default function AuthorizePage(props: { searchParams: SearchParams }) {
  return <main id="main-content" className="mx-auto w-full max-w-lg px-6 py-24 space-y-6">
    <Suspense fallback={<p role="status">Checking the request…</p>}><AuthorizeContent {...props} /></Suspense>
  </main>;
}
