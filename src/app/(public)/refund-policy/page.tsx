import Link from "next/link";
import { SupportEmail } from "@/components/SupportEmail";
import { publicPageMetadata } from "@/lib/public-pages";

export const metadata = publicPageMetadata("/refund-policy");

export default function RefundPolicyPage() {
  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl px-5 py-16 space-y-8">
      <h1 className="text-4xl font-semibold tracking-tight">Refund Policy</h1>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Request a refund</h2>
        <p className="text-zinc-600 leading-relaxed">
          For help with a charge or a refund request, email <SupportEmail />. Find your order reference on your Creem receipt. Include your order reference, purchase date and a description of the issue, such as a duplicate charge or missing credits. Leave out card numbers, passwords and private images.
        </p>
        <p className="text-zinc-600 leading-relaxed">
          If the issue remains unresolved, use the Creem customer portal or <a className="underline" href="https://www.creem.io/contact">contact Creem</a>. Creem handles refunds as merchant of record. Eligibility depends on the purchase terms and applicable law.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Consumer withdrawal rights</h2>
        <p className="text-zinc-600 leading-relaxed">
          If you have a statutory right to withdraw, send your withdrawal request to Creem within the applicable deadline. Sections 8 and 9 of the <a className="underline" href="https://www.creem.io/buyer-terms">Creem Buyer Terms</a> explain the 14-day period for eligible purchases, exceptions for digital content and the refund process. This policy does not limit your statutory rights.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">What happens to credits</h2>
        <p className="text-zinc-600 leading-relaxed">
          A full or partial refund revokes all unused credits tied to that payment. A payment dispute can have the same effect. If the payment covers your current Pro period, you may lose Pro access and the <Link className="underline" href="/privacy">history retention rules</Link> for accounts without Pro may apply.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Stopping future charges</h2>
        <p className="text-zinc-600 leading-relaxed">
          To cancel Pro renewal, open <Link className="underline" href="/account/billing">Manage billing</Link> or follow the portal link on your receipt. Canceling renewal keeps access through the paid period and does not request a refund for past charges. Starter is a one-time purchase.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Blocked images</h2>
        <p className="text-zinc-600 leading-relaxed">
          When a safety check blocks an image, the service releases the reserved credits. This restores your credit balance without a payment refund.
        </p>
      </section>
      <Link className="underline" href="/pricing">View plans and pricing</Link>
    </main>
  );
}
