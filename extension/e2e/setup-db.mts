// Creates throwaway accounts in the local development database for the end-to-end run.
// Run with: node --env-file=.env.local --import tsx extension/e2e/setup-db.mts <suffix>
import { getBillingPool } from "../../src/lib/billing/db";
import { getUsageStatus, reserveUsage, completeUsage } from "../../src/lib/billing/usage";
import { randomUUID } from "node:crypto";

const suffix = process.argv[2] ?? "e2e";
const users = { basic: `google:e2e-basic-${suffix}`, pro: `google:e2e-pro-${suffix}`, poor: `google:e2e-poor-${suffix}` };
if (!/127\.0\.0\.1|localhost/.test(process.env.DATABASE_URL ?? "")) throw new Error("Refusing to touch a non-local database.");

for (const [kind, id] of Object.entries(users)) {
  await getBillingPool().query(`INSERT INTO app_users(id,email,name) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name`, [id, `${kind}-${suffix}@example.test`, `E2E ${kind}`]);
}
// Pro entitlement through the same tables the webhook writes; local test data only.
await getBillingPool().query(`INSERT INTO billing_orders(id,user_id,offer_id,product_id,environment,amount_cents,status,credit_amount,confirmed_at)
  VALUES($1,$2,'pro-month',$3,'test',990,'confirmed',4000,now()) ON CONFLICT (id) DO NOTHING`, [randomUUID(), users.pro, `prod_e2e_pro_month_${suffix}`]);
const order = await getBillingPool().query(`SELECT id FROM billing_orders WHERE user_id=$1`, [users.pro]);
await getBillingPool().query(`INSERT INTO billing_subscriptions(id,user_id,order_id,product_id,customer_id,status,paid_through)
  VALUES($1,$2,$3,$4,$5,'active',now()+interval '20 days') ON CONFLICT (id) DO UPDATE SET paid_through=EXCLUDED.paid_through, status='active'`,
[`sub_e2e_${suffix}`, users.pro, order.rows[0].id, `prod_e2e_pro_month_${suffix}`, `cus_e2e_${suffix}`]);
// The poor account spends five images up front through the real reservation service: 10 credits left.
for (let i = 0; i < 5; i++) {
  const usage = await reserveUsage({ userId: users.poor, requestId: randomUUID(), batch: false });
  await completeUsage(usage.reservationId);
}
const summary: Record<string, unknown> = {};
for (const [kind, id] of Object.entries(users)) summary[kind] = await getUsageStatus({ userId: id });
console.log(JSON.stringify({ users, summary }, null, 1));
await getBillingPool().end();
