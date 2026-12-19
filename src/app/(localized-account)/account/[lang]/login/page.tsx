import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { accountLanguage, accountCopy } from "@/lib/i18n/account";
import { accountReturnPath } from "@/lib/account/navigation";
import { UserAuthButton } from "@/components/UserAuthButton";
import { hasAuthConfiguration } from "@/auth.configuration";
import { messages } from "@/lib/i18n/messages";

type Params = Promise<{ lang: string }>;
type Props = { params: Params; searchParams: Promise<{ returnTo?: string; error?: string }> };
export async function generateMetadata({ params }: { params: Params }) {
  const { strings } = await accountCopy(accountLanguage((await params).lang));
  return { title: strings["Sign in"] };
}
async function Login({ params, searchParams }: Props) {
  await connection();
  const lang = accountLanguage((await params).lang);
  const { strings } = await accountCopy(lang);
  const { ui } = await messages(lang);
  const { returnTo, error } = await searchParams;
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1>{ui.login}</h1>
      <p>
        {!hasAuthConfiguration()
          ? strings["Google login is not configured. Please contact the site owner."]
          : error
            ? strings["Google sign-in could not be completed. Please try again."]
            : ui.offer}
      </p>
      <UserAuthButton loginLabel={ui.login} returnTo={accountReturnPath(returnTo)} />
      <Link className="block underline" href={`/${lang}/pricing`}>
        {strings["Return to pricing"]}
      </Link>
    </div>
  );
}
export default function Page(props: Props) {
  return (
    <Suspense fallback={<p role="status">…</p>}>
      <Login {...props} />
    </Suspense>
  );
}
