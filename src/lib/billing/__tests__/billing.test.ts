import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { CreemGateway, verifyCreemSignature, validateCheckoutUrl } from "../providers/creem";
import { getOrderOffer, PLAN_OFFERS } from "../types";
import { STARTER_CREDITS } from "../../plans";
import { monthBoundary, processCreemEvent } from "../events";
import { getBillingPool, transaction } from "../db";
import { createOrder, getOwnedOrder } from "../orders";
import { getProductBinding } from "../index";
import { completeUsage, getUsageStatus, grantCredits, refundUsage, reserveUsage } from "../usage";

const secret = "test-webhook-secret";
test("webhook signatures require a secret and exact raw bytes", () => {
  const raw='{"a":1}';const signature=createHmac("sha256",secret).update(raw).digest("hex");
  assert.equal(verifyCreemSignature(raw,signature,secret),true);
  assert.equal(verifyCreemSignature(raw+" ",signature,secret),false);
  assert.equal(verifyCreemSignature(raw,signature,""),false);
  assert.equal(verifyCreemSignature(raw,null,secret),false);
  assert.throws(() => new CreemGateway("test","",secret));
  for (const url of ["https://creem.io.evil.example/a","javascript:alert(1)","https://user@creem.io/a"]) assert.throws(() => validateCheckoutUrl(url));
});
test("calendar month boundaries retain the billing anniversary", () => {
  const start=new Date("2028-01-31T10:30:00Z");
  assert.equal(monthBoundary(start,1).toISOString(),"2028-02-29T10:30:00.000Z");
  assert.equal(monthBoundary(start,2).toISOString(),"2028-03-31T10:30:00.000Z");
});
test("provider requests use documented methods, URLs and order bindings", async () => {
  const original=globalThis.fetch;const requests:{url:string;init?:RequestInit}[]=[];
  globalThis.fetch=async(url,init)=>{
    requests.push({url:String(url),init});
    if(String(url).endsWith("/v1/products/prod_starter")) return Response.json({id:"prod_starter",mode:"test",status:"active",price:699,currency:"USD",billing_type:"onetime"});
    if(init?.method==="POST" && String(url).endsWith("/v1/checkouts")) return Response.json({id:"ch_test",mode:"test",status:"pending",request_id:"order-1",product:"prod_starter",checkout_url:"https://www.creem.io/test/payment/ch_test"});
    if(String(url).endsWith("/v1/customers/billing")) return Response.json({customer_portal_link:"https://www.creem.io/my-orders/login/token"});
    return Response.json({id:new URL(String(url)).searchParams.values().next().value,mode:"test"});
  };
  try {
    const gateway=new CreemGateway("test","fixture-key",secret);
    await gateway.validateProduct("prod_starter",PLAN_OFFERS.starter);
    await gateway.createCheckout({orderId:"order-1",productId:"prod_starter",offerId:"starter",customerEmail:"user@example.com",successUrl:"https://site.example/billing/success"});
    await gateway.getCheckout("ch_test");await gateway.getSubscription("sub_test");await gateway.getTransaction("txn_test");await gateway.customerPortal("cus_test");
    assert.deepEqual(requests.map(r=>[r.init?.method,r.url]),[
      ["GET","https://test-api.creem.io/v1/products/prod_starter"],
      ["POST","https://test-api.creem.io/v1/checkouts"],
      ["GET","https://test-api.creem.io/v1/checkouts?checkout_id=ch_test"],
      ["GET","https://test-api.creem.io/v1/subscriptions?subscription_id=sub_test"],
      ["GET","https://test-api.creem.io/v1/transactions?transaction_id=txn_test"],
      ["POST","https://test-api.creem.io/v1/customers/billing"]]);
    const body=JSON.parse(String(requests[1].init?.body));
    assert.deepEqual(body.customer,{email:"user@example.com"});
    assert.deepEqual(body.metadata,{orderId:"order-1",offerId:"starter"});
    assert.equal(body.request_id,"order-1");assert.equal(body.units,1);
    assert.deepEqual(JSON.parse(String(requests[5].init?.body)),{customer_id:"cus_test"});
    const live=new CreemGateway("live","key",secret);
    globalThis.fetch=async(url,init)=>{assert.equal(String(url),"https://api.creem.io/v1/products/prod_starter");assert.equal(init?.method,"GET");return Response.json({id:"prod_starter",mode:"prod",status:"active",price:699,currency:"USD",billing_type:"onetime"});};
    await live.validateProduct("prod_starter",PLAN_OFFERS.starter);
    globalThis.fetch=async()=>Response.json({id:"prod_starter",mode:"prod",status:"active",price:999,currency:"USD",billing_type:"onetime"});
    await assert.rejects(live.validateProduct("prod_starter",PLAN_OFFERS.starter),{code:"PRODUCT_MISMATCH"});
  } finally {globalThis.fetch=original;}
});
test("checkout creation retrieves an omitted request ID and rejects a foreign order", async () => {
  const original = globalThis.fetch;
  const gateway = new CreemGateway("test", "fixture-key", secret);
  const checkout = { id: "ch_sandbox", mode: "test", status: "pending", product: "prod_starter",
    checkout_url: "https://creem.io/test/checkout/prod_starter/ch_sandbox" };
  let requestId = "order-1";
  const requests: string[] = [];
  globalThis.fetch = async (url, init) => {
    requests.push(String(url));
    if (init?.method === "POST") return Response.json(checkout);
    assert.equal(String(url), "https://test-api.creem.io/v1/checkouts?checkout_id=ch_sandbox");
    return Response.json({ ...checkout, request_id: requestId });
  };
  const input = { orderId: "order-1", productId: "prod_starter", offerId: "starter",
    customerEmail: "user@example.com", successUrl: "https://site.example/billing/success" };
  try {
    assert.deepEqual(await gateway.createCheckout(input), { id: checkout.id, url: checkout.checkout_url });
    assert.equal(requests.length, 2);
    requestId = "another-order";
    await assert.rejects(gateway.createCheckout(input), { code: "CHECKOUT_MISMATCH" });
  } finally { globalThis.fetch = original; }
});
test("only active offers can create checkouts at the published prices and allowances",async()=>{
  assert.deepEqual(Object.keys(PLAN_OFFERS).sort(),["pro-month","pro-year","starter"]);
  assert.equal(PLAN_OFFERS.starter.amountCents,699);
  assert.equal(PLAN_OFFERS.starter.credits,1500);
  assert.equal(PLAN_OFFERS['pro-month'].amountCents,990);
  assert.equal(PLAN_OFFERS['pro-month'].credits,4000);
  assert.equal(PLAN_OFFERS['pro-year'].credits,4500);
  assert.equal(PLAN_OFFERS['pro-year'].amountCents,7990);
  assert.equal(getOrderOffer("addon-1000")?.credits,1000);
  assert.equal(getOrderOffer("constructor"),undefined);
  assert.throws(()=>getProductBinding("addon-1000"),{code:"INVALID_OFFER"});
  await assert.rejects(createOrder("test-user","user@example.com","addon-1000"),{code:"INVALID_OFFER",status:400});
});
test("annual product validation requires the $79.90 yearly product",async()=>{
  const original=globalThis.fetch;const gateway=new CreemGateway('test','key',secret);
  const product={id:'prod_annual',mode:'test',status:'active',price:7990,currency:'USD',billing_type:'recurring',billing_period:'every-year'};
  globalThis.fetch=async()=>Response.json(product);
  try {
    await gateway.validateProduct('prod_annual',PLAN_OFFERS['pro-year']);
    product.price=4990;
    await assert.rejects(gateway.validateProduct('prod_annual',PLAN_OFFERS['pro-year']),{code:'PRODUCT_MISMATCH'});
    product.price=7990;product.billing_period='every-month';
    await assert.rejects(gateway.validateProduct('prod_annual',PLAN_OFFERS['pro-year']),{code:'PRODUCT_MISMATCH'});
  } finally {globalThis.fetch=original;}
});
const database=process.env.TEST_DATABASE_URL;
if(database) {
  if(!/^describe_audit(?:_\w+)?$/.test(new URL(database).pathname.slice(1))) throw new Error("Use an isolated describe_audit database for billing tests.");
  process.env.DATABASE_URL=database;
}
after(async()=>{if(database) await getBillingPool().end();});
test("persistent billing and usage integration",{skip:!database},async t=>{
  const pool=getBillingPool();
  await t.test("guest concurrency permits three calls; failed usage refunds once",async()=>{
    const guestId=randomUUID();const guestSource=randomUUID().replaceAll("-","").repeat(2);
    const results=await Promise.allSettled(Array.from({length:6},()=>reserveUsage({guestId,guestSource,requestId:randomUUID(),batch:false})));
    const successful=results.filter(result=>result.status==="fulfilled");
    assert.equal(successful.length,3);
    const reservation=successful[0].value;
    assert.equal((await getUsageStatus({guestId,guestSource})).remaining,0);
    await refundUsage(reservation.reservationId);await refundUsage(reservation.reservationId);
    assert.equal((await getUsageStatus({guestId,guestSource})).remaining,10);
    const next=await reserveUsage({guestId,guestSource,requestId:randomUUID(),batch:false});
    await completeUsage(next.reservationId);
    await assert.rejects(refundUsage(next.reservationId),{code:"USAGE_ALREADY_SETTLED"});
  });
  await t.test("existing welcome grants receive the difference once after prior spending", async () => {
    const userId = "test:" + randomUUID();
    const ownerId = "user:" + userId;
    const id = "welcome:" + ownerId;
    await transaction(async db => {
      const { rows: [clock] } = await db.query("SELECT now() AS now");
      await grantCredits(db, { id, ownerId, kind: "welcome", amount: 20, startsAt: clock.now });
      await db.query("UPDATE credit_grants SET remaining=10 WHERE id=$1", [id]);
    });
    const statuses = await Promise.all([getUsageStatus({ userId }), getUsageStatus({ userId })]);
    for (const status of statuses) {
      assert.equal(status.dailyRemaining, 10);
      assert.equal(status.remaining, 50);
    }
    const grants = await pool.query("SELECT delta FROM credit_ledger WHERE grant_id=$1 ORDER BY id", [id]);
    assert.deepEqual(grants.rows.map(row => row.delta), [20, 30]);
  });
  await t.test("daily image precedes welcome credits and refunds stay in the original UTC day", async () => {
    const userId = "test:" + randomUUID();
    const ownerId = "user:" + userId;
    const input = { userId, requestId: randomUUID(), batch: false };
    const initial = await getUsageStatus({ userId });
    assert.equal(initial.remaining, 60);
    assert.equal(initial.freeAllowance, 60);
    assert.match(initial.resetsAt!, /T00:00:00.000Z$/);
    const first = await reserveUsage(input);
    await assert.rejects(reserveUsage(input), { code: "REQUEST_ALREADY_USED" });
    // A non-Pro account may batch (no reservation here: this subtest tracks a single image's credits).
    assert.equal((await getUsageStatus({ userId })).canBatch, true);
    assert.equal(first.remaining, 50);
    assert.equal((await getUsageStatus({ userId })).dailyRemaining, 0);
    await refundUsage(first.reservationId);
    await refundUsage(first.reservationId);
    assert.equal((await getUsageStatus({ userId })).dailyRemaining, 10);
    const second = await reserveUsage({ ...input, requestId: randomUUID() });
    await pool.query(`UPDATE credit_grants SET starts_at=starts_at-interval '1 day',
      expires_at=expires_at-interval '1 day' WHERE owner_id=$1 AND kind='daily'`, [ownerId]);
    await refundUsage(second.reservationId);
    assert.equal((await getUsageStatus({ userId })).remaining, 50);
  });
  await t.test("yesterday's unused grant expires and concurrent reads mint one UTC grant", async () => {
    const userId = "test:" + randomUUID();
    const ownerId = "user:" + userId;
    const { rows: [clock] } = await pool.query("SELECT date_trunc('day',now(),'UTC') AS midnight");
    const yesterday = new Date(clock.midnight.getTime() - 86400000);
    await transaction(db => grantCredits(db, {
      id: `utc-day:${yesterday.toISOString().slice(0,10)}:${ownerId}`,
      ownerId, kind: "daily", amount: 10, startsAt: yesterday, expiresAt: clock.midnight,
    }));
    const statuses = await Promise.all([getUsageStatus({ userId }), getUsageStatus({ userId })]);
    for (const status of statuses) {
      assert.equal(status.remaining, 60);
      assert.equal(status.dailyRemaining, 10);
      assert.equal(status.resetsAt, new Date(clock.midnight.getTime() + 86400000).toISOString());
    }
  });
  await t.test("no daily capacity preserves welcome credits and guest access", async () => {
    const previous = process.env.DAILY_FREE_IMAGE_LIMIT;
    try {
      process.env.DAILY_FREE_IMAGE_LIMIT = "0";
      const userId = "test:" + randomUUID();
      const status = await getUsageStatus({ userId });
      assert.equal(status.dailyRemaining, 0);
      assert.equal(status.remaining, 50);
      const usage = await reserveUsage({ userId, requestId: randomUUID(), batch: false });
      assert.equal(usage.remaining, 40);
      await refundUsage(usage.reservationId);
      const guest = await getUsageStatus({ guestId: randomUUID(), guestSource: randomUUID().replaceAll("-", "").repeat(2) });
      assert.equal(guest.remaining, 30);
      assert.equal(guest.resetsAt, null);
    } finally {
      if (previous === undefined) delete process.env.DAILY_FREE_IMAGE_LIMIT;
      else process.env.DAILY_FREE_IMAGE_LIMIT = previous;
    }
  });
  await t.test("concurrent account requests cannot exceed daily plus welcome credits",async()=>{
    const userId="test:"+randomUUID();
    const results=await Promise.allSettled(Array.from({length:8},()=>reserveUsage({userId,requestId:randomUUID(),batch:false})));
    const successful=results.filter(result=>result.status==="fulfilled");
    assert.equal(successful.length,6);
    assert.equal((await getUsageStatus({userId})).freeRemaining,0);
    await refundUsage(successful[0].value.reservationId);
    await refundUsage(successful[0].value.reservationId);
    assert.equal((await getUsageStatus({userId})).freeRemaining,10);
  });
  await t.test("legacy daily grants cannot be spent; welcome credits precede paid credits",async()=>{
    const userId="test:"+randomUUID();const ownerId="user:"+userId;const dailyId="daily:"+randomUUID();
    await transaction(async db=>{
      await grantCredits(db,{id:dailyId,ownerId,kind:"daily",amount:10,startsAt:new Date(Date.now()-3600000),expiresAt:new Date(Date.now()+86400000)});
      await grantCredits(db,{id:"paid:"+randomUUID(),ownerId,kind:"purchase",amount:5,startsAt:new Date(Date.now()-7200000)});
    });
    const initial=await getUsageStatus({userId});
    assert.equal(initial.freeRemaining,60);assert.equal(initial.paidRemaining,5);
    for(let n=0;n<6;n++){
      const reservation=await reserveUsage({userId,requestId:randomUUID(),batch:false});
      await completeUsage(reservation.reservationId);
    }
    const usage=await getUsageStatus({userId});
    assert.equal(usage.freeRemaining,0);assert.equal(usage.paidRemaining,5);
    const {rows:[legacy]}=await pool.query("SELECT remaining FROM credit_grants WHERE id=$1",[dailyId]);
    assert.equal(legacy.remaining,10);
  });
  async function fixture(offerId="starter",amountCents?:number,creditAmount?:number) {
    const suffix=randomUUID().replaceAll("-","");const orderId=randomUUID();const userId="test:"+suffix;
    const offer=getOrderOffer(offerId);assert.ok(offer);
    const amount=amountCents??offer.amountCents;
    const credits=creditAmount ?? (offerId==='pro-year' && amount===4990 ? 2000 : offer.credits);
    const productId="prod_"+suffix;const checkoutId="ch_"+suffix;const transactionId="txn_"+suffix;const customerId="cus_"+suffix;
    const subId=offer.billingType==="recurring" ? "sub_"+suffix : null;
    await pool.query("INSERT INTO billing_orders(id,user_id,offer_id,product_id,environment,amount_cents,checkout_id,credit_amount) VALUES ($1,$2,$3,$4,'test',$5,$6,$7)",[orderId,userId,offerId,productId,amount,checkoutId,credits]);
    const start=new Date();start.setUTCDate(1);start.setUTCHours(0,0,0,0);
    const end=monthBoundary(start,offerId==="pro-year"?12:1);
    const checkout={id:checkoutId,mode:"test",status:"completed",units:1,request_id:orderId,product:productId,customer:customerId,subscription:subId,order:{id:"ord_"+suffix,transaction:transactionId}};
    const payment={id:transactionId,mode:"test",status:"paid",amount,amount_paid:amount,currency:"USD",discount_amount:0,refunded_amount:0,type:subId?"invoice":"payment",customer:customerId,order:"ord_"+suffix,subscription:subId,period_start:start.getTime(),period_end:end.getTime()};
    const subscription={id:subId,mode:"test",status:"active",product:productId,customer:customerId,metadata:{orderId},last_transaction_id:transactionId};
    const original=globalThis.fetch;
    globalThis.fetch=async(url,init)=>{
      assert.equal(init?.method,"GET");assert.equal(init?.redirect,"error");
      const target=new URL(String(url));assert.equal(target.origin,"https://test-api.creem.io");
      if(target.pathname==="/v1/checkouts" && target.searchParams.get("checkout_id")===checkoutId) return Response.json(checkout);
      if(target.pathname==="/v1/transactions" && target.searchParams.get("transaction_id")===transactionId) return Response.json(payment);
      if(target.pathname==="/v1/subscriptions" && target.searchParams.get("subscription_id")===subId) return Response.json(subscription);
      throw new Error("Unexpected provider request");
    };
    const gateway=new CreemGateway("test","key",secret);
    function event(type="checkout.completed",data:unknown=checkout,id="evt_"+randomUUID(),at=Date.now()){
      const raw=JSON.stringify({id,eventType:type,created_at:at,object:data});
      return {raw,signature:createHmac("sha256",secret).update(raw).digest("hex")};
    }
    const send=(e:ReturnType<typeof event>)=>processCreemEvent(e.raw,e.signature,gateway);
    return {orderId,userId,checkout,payment,subscription,event,send,restore:()=>{globalThis.fetch=original;}};
  }
  await t.test("duplicate signed payments mint once, foreign orders stay private, refunds cannot be replayed",async()=>{
    const f=await fixture();
    try {
      const e=f.event();
      await Promise.all([f.send(e),f.send(e),f.send(e)]);
      await f.send(f.event());
      assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,1500);
      assert.equal((await getOwnedOrder(f.orderId,f.userId)).status,"confirmed");
      const {rows:[evidence]}=await pool.query("SELECT amount_paid,currency,refunded_amount,paid_at FROM billing_payments WHERE transaction_id=$1",[f.payment.id]);
      assert.equal(evidence.amount_paid,699);assert.equal(evidence.currency,"USD");assert.equal(evidence.refunded_amount,0);assert.ok(evidence.paid_at instanceof Date);
      assert.ok((await pool.query("SELECT 1 FROM webhook_attempts WHERE event_id=$1 AND order_id=$2 AND result='succeeded'",[JSON.parse(e.raw).id,f.orderId])).rowCount);
      await assert.rejects(getOwnedOrder(f.orderId,"another-user"),{status:404});
      const old=e.raw;
      await assert.rejects(f.send({...e,raw:old+" "}),{status:401});
      f.payment.status="refunded";f.payment.refunded_amount=699;
      await f.send(f.event("refund.created",{transaction:f.payment.id,status:"succeeded"}));
      await f.send(f.event());
      assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,0);
      assert.equal((await getOwnedOrder(f.orderId,f.userId)).status,"revoked");
      const {rows:[refunds]}=await pool.query("SELECT count(*)::int AS n,sum(amount)::int AS amount FROM payment_refunds WHERE transaction_id=$1",[f.payment.id]);
      assert.equal(refunds.n,1);assert.equal(refunds.amount,699);
      const {rows:[reversedEvidence]}=await pool.query("SELECT amount_paid,refunded_amount FROM billing_payments WHERE transaction_id=$1",[f.payment.id]);
      assert.equal(reversedEvidence.amount_paid,699);assert.equal(reversedEvidence.refunded_amount,699);
    } finally {f.restore();}
  });
  await t.test("mismatched transaction amount and environment never grant credits",async()=>{
    const f=await fixture();
    try {
      f.payment.amount=1;
      await assert.rejects(f.send(f.event()),{code:"PAYMENT_EVIDENCE_MISMATCH"});
      f.payment.amount=699;f.payment.mode="prod";
      await assert.rejects(f.send(f.event()),{code:"PAYMENT_MODE_MISMATCH"});
      assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,0);
    } finally {f.restore();}
  });
  await t.test("previous-price Starter orders still fulfill using their stored amount",async()=>{
    const f=await fixture("starter",999,300);
    try {
      await f.send(f.event());
      assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,300);
      assert.equal((await getOwnedOrder(f.orderId,f.userId)).amount_cents,999);
    } finally {f.restore();}
  });
  await t.test("previous $6.99 Starter orders use their stored credits for delayed payments and refunds",async()=>{
    for (const credits of [300,500]) {
      const f=await fixture("starter",699,credits);
      try {
        await f.send(f.event());
        assert.equal((await getOwnedOrder(f.orderId,f.userId)).credit_amount,credits);
        assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,credits);
        f.payment.status="refunded";f.payment.refunded_amount=699;
        await f.send(f.event("refund.created",{transaction:f.payment.id,status:"succeeded"}));
        assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,0);
      } finally {f.restore();}
    }
  });
  await t.test("historical add-on payments reconcile and refund after the offer is retired",async()=>{
    const f=await fixture("addon-1000");
    try {
      const e=f.event();await f.send(e);await f.send(e);
      assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,1000);
      f.payment.status="refunded";f.payment.refunded_amount=500;
      await f.send(f.event("refund.created",{transaction:f.payment.id}));
      assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,0);
    } finally {f.restore();}
  });
  await t.test("batch is open to every signed-in account: a non-Pro user reserves and is charged, an insufficient balance is refused without a charge, and Pro keeps working",async()=>{
    const ownerIdOf=(userId:string)=>`user:${userId}`;
    const batchRows=(userId:string)=>pool.query("SELECT batch,units,status FROM usage_reservations WHERE owner_id=$1 ORDER BY created_at,id",[ownerIdOf(userId)]);
    // A fresh non-Pro account: welcome + daily credits, no subscription.
    const userId="test:"+randomUUID();
    const before=await getUsageStatus({userId});
    assert.equal(before.isPro,false);assert.equal(before.canBatch,true);assert.equal(before.remaining,60);
    const first=await reserveUsage({userId,requestId:randomUUID(),batch:true});
    assert.equal(first.remaining,50,"the batch reservation is charged like any other image");
    assert.deepEqual((await batchRows(userId)).rows,[{batch:true,units:1,status:"reserved"}]);
    await completeUsage(first.reservationId,{language:"English",outputs:{detailed:"d",short:"s",alt:"a",social:"c"}});
    const history=await pool.query("SELECT batch FROM description_history WHERE id=$1",[first.reservationId]);
    assert.equal(history.rows[0].batch,true,"history records the batch flag");
    // Five more images exhaust the 50 remaining credits; a sixth is refused and nothing is charged.
    const five=await reserveUsage({userId,requestId:randomUUID(),batch:true,units:5});
    assert.equal(five.remaining,0);
    await completeUsage(five.reservationId);
    const broke=await getUsageStatus({userId});
    assert.equal(broke.remaining,0);assert.equal(broke.canBatch,true,"no balance does not revoke batch access");
    await assert.rejects(reserveUsage({userId,requestId:randomUUID(),batch:true}),{code:"QUOTA_EXCEEDED",status:429});
    assert.equal((await getUsageStatus({userId})).remaining,0,"the refused batch charged nothing");
    assert.equal((await batchRows(userId)).rows.length,2,"no reservation row for the refused batch");
    // A balance below the price is refused the same way, whatever the plan. A first-seen account also receives its
    // welcome and daily credits, so drain them first and leave a 5-credit paid grant.
    const starter="test:"+randomUUID();
    const drained=await reserveUsage({userId:starter,requestId:randomUUID(),batch:true,units:6});
    await completeUsage(drained.reservationId);
    await transaction(db=>grantCredits(db,{id:"purchase:"+randomUUID(),ownerId:ownerIdOf(starter),kind:"purchase",amount:5,startsAt:new Date(Date.now()-1000)}));
    assert.equal((await getUsageStatus({userId:starter})).remaining,5);
    await assert.rejects(reserveUsage({userId:starter,requestId:randomUUID(),batch:true}),{code:"QUOTA_EXCEEDED",status:429});
    assert.equal((await getUsageStatus({userId:starter})).paidRemaining,5,"the refused batch charged nothing");
    // A non-Pro account with enough credits batches; a Pro account is not asked for anything more.
    const buyer="test:"+randomUUID();
    await transaction(db=>grantCredits(db,{id:"purchase:"+randomUUID(),ownerId:ownerIdOf(buyer),kind:"purchase",amount:STARTER_CREDITS,startsAt:new Date(Date.now()-1000)}));
    const buyerBefore=await getUsageStatus({userId:buyer});
    assert.equal(buyerBefore.isPro,false);assert.equal(buyerBefore.paidRemaining,STARTER_CREDITS);
    assert.equal((await reserveUsage({userId:buyer,requestId:randomUUID(),batch:true})).remaining,buyerBefore.remaining-10);
    const f=await fixture("pro-month");
    try {
      await f.send(f.event("subscription.paid",f.subscription));
      const pro=await getUsageStatus({userId:f.userId});
      assert.equal(pro.isPro,true);assert.equal(pro.canBatch,true,"Pro batches exactly like any other signed-in account");
      const reservation=await reserveUsage({userId:f.userId,requestId:randomUUID(),batch:true,units:3});
      assert.equal(reservation.remaining,pro.remaining-30,"welcome, daily and subscription credits all pay for the batch");
      await refundUsage(reservation.reservationId);
    } finally {f.restore();}
  });
  await t.test("guests cannot batch: the refusal asks for a sign-in, never a Pro subscription, and rolls back",async()=>{
    const guestSource=randomUUID().replaceAll("-","").repeat(2);
    const guestId=randomUUID();
    const guest=await getUsageStatus({guestId,guestSource});
    assert.equal(guest.canBatch,false,"a guest identity may not batch");
    await assert.rejects(reserveUsage({guestId,guestSource,requestId:randomUUID(),batch:true}),{code:"LOGIN_REQUIRED",status:401});
    assert.equal((await getUsageStatus({guestId,guestSource})).remaining,30,"the refused guest batch charged nothing");
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM usage_reservations WHERE owner_id=$1",[`guest:${guestId}`])).rows[0].n,0,"no reservation row");
    // A source whose very first call is a refused batch keeps its full trial: the claim rolled back with the refusal.
    const freshSource=randomUUID().replaceAll("-","").repeat(2);
    await assert.rejects(reserveUsage({guestId:randomUUID(),guestSource:freshSource,requestId:randomUUID(),batch:true}),{code:"LOGIN_REQUIRED",status:401});
    assert.equal((await getUsageStatus({guestId:randomUUID(),guestSource:freshSource})).remaining,30);
  });
  await t.test("annual payment creates twelve monthly windows; checkout alone grants no Pro",async()=>{
    const f=await fixture("pro-year");
    try {
      await f.send(f.event());
      assert.equal((await getUsageStatus({userId:f.userId})).isPro,false);
      await f.send(f.event("subscription.paid",f.subscription));
      const usage=await getUsageStatus({userId:f.userId});
      assert.equal(usage.paidRemaining,4500);assert.equal(usage.canBatch,true);
      const {rows:[grants]}=await pool.query("SELECT count(*)::int AS n,sum(amount)::int AS total FROM credit_grants WHERE payment_id=$1",[f.payment.id]);
      assert.deepEqual(grants,{n:12,total:54000});
      const reservation=await reserveUsage({userId:f.userId,requestId:randomUUID(),batch:true});
      await refundUsage(reservation.reservationId);
      f.subscription.status="canceled";
      await f.send(f.event("subscription.canceled",f.subscription,"evt_"+randomUUID(),Date.now()+100));
      assert.equal((await getUsageStatus({userId:f.userId})).isPro,true);
      f.payment.status="refunded";f.payment.refunded_amount=7990;
      await f.send(f.event("refund.created",{transaction:f.payment.id}));
      assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,0);
      assert.equal((await getUsageStatus({userId:f.userId})).isPro,false);
    } finally {f.restore();}
  });
  await t.test("legacy annual orders use their stored monthly entitlement",async()=>{
    for (const [price,credits] of [[4990,2000],[7990,3000]]) {
      const f=await fixture('pro-year',price,credits);
      try {
        await f.send(f.event('subscription.paid',f.subscription));
        assert.equal((await getUsageStatus({userId:f.userId})).paidRemaining,credits);
        const {rows:[grants]}=await pool.query('SELECT count(*)::int AS n,sum(amount)::int AS total FROM credit_grants WHERE payment_id=$1',[f.payment.id]);
        assert.deepEqual(grants,{n:12,total:12*credits});
      } finally {f.restore();}
    }
  });
  await t.test("monthly entitlements deduct ten credits per image and refund the exact charge",async()=>{
    const f=await fixture('pro-month');
    try {
      await f.send(f.event('subscription.paid',f.subscription));
      const first=await reserveUsage({userId:f.userId,requestId:randomUUID(),batch:true});
      const second=await reserveUsage({userId:f.userId,requestId:randomUUID(),batch:true});
      await completeUsage(first.reservationId);await completeUsage(second.reservationId);
      const third=await reserveUsage({userId:f.userId,requestId:randomUUID(),batch:true,units:6});
      assert.equal(third.remaining,3980);
      const {rows:[allocation]}=await pool.query('SELECT sum(amount)::int AS amount FROM usage_allocations WHERE reservation_id=$1',[third.reservationId]);
      assert.equal(allocation.amount,60);
      await refundUsage(third.reservationId);await refundUsage(third.reservationId);
      assert.equal((await getUsageStatus({userId:f.userId})).remaining,4040);
      const lastWelcome=await reserveUsage({userId:f.userId,requestId:randomUUID(),batch:true,units:4});
      await completeUsage(lastWelcome.reservationId);
      await pool.query('UPDATE credit_grants SET remaining=9 WHERE payment_id=$1',[f.payment.id]);
      await assert.rejects(reserveUsage({userId:f.userId,requestId:randomUUID(),batch:false}),{code:'QUOTA_EXCEEDED'});
    } finally {f.restore();}
  });
  await t.test("free-credit denomination migration is repeatable and refunds pre-migration reservations",async()=>{
    const guestId=randomUUID();const guestSource=randomUUID().replaceAll("-","").repeat(2);const ownerId='guest:'+guestId;const grantId='guest:'+ownerId;const reservationId=randomUUID();
    await transaction(async db=>{
      await grantCredits(db,{id:grantId,ownerId,kind:'guest',amount:1,startsAt:new Date(Date.now()-1000)});
      await db.query("INSERT INTO usage_reservations(id,owner_id,request_id,units,batch,status,credits_per_image) VALUES ($1,$2,$3,1,false,'reserved',1)",[reservationId,ownerId,randomUUID()]);
      await db.query('INSERT INTO usage_allocations VALUES ($1,$2,1)',[reservationId,grantId]);
      await db.query('UPDATE credit_grants SET remaining=0 WHERE id=$1',[grantId]);
      await db.query("INSERT INTO credit_ledger(grant_id,reference_id,kind,delta) VALUES ($1,$2,'reserve',-1)",[grantId,reservationId]);
    });
    const unspentGuest=randomUUID();const unspentGrant='guest:guest:'+unspentGuest;
    await transaction(db=>grantCredits(db,{id:unspentGrant,ownerId:'guest:'+unspentGuest,kind:'guest',amount:1,startsAt:new Date(Date.now()-1000)}));
    const migration=await readFile(new URL('../migrations/004_plan_terms.sql',import.meta.url),'utf8');
    await pool.query(migration);await pool.query(migration);
    assert.equal((await getUsageStatus({guestId:unspentGuest,guestSource:randomUUID().replaceAll("-","").repeat(2)})).remaining,30);
    const {rows:[ledger]}=await pool.query('SELECT sum(delta)::int AS balance FROM credit_ledger WHERE grant_id=$1',[unspentGrant]);
    assert.equal(ledger.balance,30);
    assert.equal((await getUsageStatus({guestId,guestSource})).remaining,20);
    await refundUsage(reservationId);await refundUsage(reservationId);
    assert.equal((await getUsageStatus({guestId,guestSource})).remaining,30);
    const next=await reserveUsage({guestId,guestSource,requestId:randomUUID(),batch:false});
    await completeUsage(next.reservationId);
    assert.equal((await getUsageStatus({guestId,guestSource})).remaining,20);
  });
});
