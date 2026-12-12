import Link from "next/link";
import { SupportEmail } from "@/components/SupportEmail";
import { publicPageMetadata } from "@/lib/public-pages";

export const metadata = publicPageMetadata("/terms");

export default function TermsPage() {
  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl px-5 py-16 space-y-8">
      <h1 className="text-4xl font-semibold tracking-tight">Terms of Service</h1>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Using Describe This Image</h2>
        <p className="text-zinc-600 leading-relaxed">
          These terms cover your use of Describe This Image. Submit images, links and questions you have permission to share and process. Respect other people’s privacy and rights. Do not bypass safety checks, access controls or usage limits.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Reviewing AI results</h2>
        <p className="text-zinc-600 leading-relaxed">
          Descriptions, captions, alt text, image prompts, extracted text and answers can contain errors or omit details. Check results against the original image before using them. For example, verify numbers in a transcript and check that alt text fits the surrounding page.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Accounts and credits</h2>
        <p className="text-zinc-600 leading-relaxed">
          Keep your sign-in secure. Check the <Link className="underline" href="/pricing">pricing page</Link> for allowances and the credit cost of an image description. Sample previews use no credits. A safety block releases the credits reserved for that request.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Purchases and renewals</h2>
        <p className="text-zinc-600 leading-relaxed">
          Creem sells paid plans as the merchant of record. Review the price and billing interval at checkout. The <a className="underline" href="https://www.creem.io/buyer-terms">Creem Buyer Terms</a> govern your purchase.
        </p>
        <p className="text-zinc-600 leading-relaxed">
          Starter is a one-time purchase. Its credits have no expiry. Pro renews monthly or annually until canceled. Both Pro plans provide monthly credit allowances. Unused subscription credits expire at the end of each monthly window.
        </p>
        <p className="text-zinc-600 leading-relaxed">
          Use <Link className="underline" href="/account/billing">Manage billing</Link> to stop renewal. See the <Link className="underline" href="/refund-policy">refund policy</Link> for payment issues and the effect of refunds on credits.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Data and support</h2>
        <p className="text-zinc-600 leading-relaxed">
          The <Link className="underline" href="/privacy">privacy policy</Link> explains image processing, saved results and history limits. For account or purchase support, email <SupportEmail />.
        </p>
      </section>
      <Link className="underline" href="/pricing">View plans and pricing</Link>
    </main>
  );
}
