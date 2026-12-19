import { Suspense } from "react";
import { Receipt } from "@/components/account/Receipt";
export default function BillingSuccessPage() {
  return (
    <main id="main-content" className="bg-zinc-50 flex-1 px-4 py-16">
      <Suspense fallback={<p className="text-center">Loading order…</p>}>
        <Receipt />
      </Suspense>
    </main>
  );
}
