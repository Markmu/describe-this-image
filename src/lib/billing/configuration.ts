import { BillingError } from "./errors";

export function billingEnabled(): boolean {
  return process.env.BILLING_ENABLED !== "false";
}

export function requireBillingEnabled(): void {
  if (!billingEnabled()) {
    throw new BillingError("BILLING_DISABLED", "Payments are currently unavailable.");
  }
}
