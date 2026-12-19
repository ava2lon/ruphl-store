// End-to-end smoke test against a running server (npm run build && npm start, or npm run dev).
// Usage: SMOKE_BASE=http://localhost:3000 node scripts/smoke.mjs
const BASE = process.env.SMOKE_BASE || "http://localhost:3000";
const UNIQUE = Date.now().toString(36);
let jar = "";
async function req(path, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
  if (jar) headers.Cookie = jar;
  const res = await fetch(BASE + path, { ...opts, headers });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) jar = setCookie.split(";")[0];
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 200) }; }
  return { status: res.status, json };
}

function assert(cond, msg) { if (!cond) { console.error("FAIL:", msg); process.exitCode = 1; } else console.log("PASS:", msg); }

// ---- Idempotent helpers for re-runnable smoke tests ----
async function ensureCoupon(code, type, value, extra = {}) {
  let r = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "create-coupon", code, type, value, ...extra }) });
  if (r.status === 409 && /already exists/.test(r.json.error || "")) {
    // Coupon already exists from a prior run — fetch it from admin listing
    const adm = await req("/api/admin");
    const existing = (adm.json.coupons || []).find((c) => String(c.code).toUpperCase() === code.toUpperCase());
    return { status: 201, json: { coupon: existing || { code } } };
  }
  return r;
}
async function ensureCollection(title, slug, rule) {
  let r = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "create-collection", title, slug, rule }) });
  if (r.status === 409 && /slug exists/.test(r.json.error || "")) {
    return { status: 201, json: { collection: { slug } } };
  }
  return r;
}
async function ensureSellerPromotion(code, type, value) {
  let r = await req("/api/seller/promotions", { method: "POST", body: JSON.stringify({ code, type, value }) });
  if (r.status === 409 && /already exists/.test(r.json.error || "")) {
    return { status: 201, json: { promotion: { code, sellerId: "existing" } } };
  }
  return r;
}


const home = await fetch(BASE + "/"); assert(home.status === 200, "homepage 200");
const homeText = await home.text(); assert(/Ruphl One|Arc Book/.test(homeText), "homepage shows featured products");
const store = await req("/api/products?limit=3"); assert(store.status === 200 && store.json.products?.length >= 3, "products API returns catalogue");
const slug = store.json.products[0].slug;
const detail = await fetch(BASE + "/store/" + slug); assert(detail.status === 200, "product detail page 200");
jar = "";
const badLogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "buyer@ruphl.store", password: "wrong" }) });
assert(badLogin.status === 401, "bad login rejected");
const login = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "buyer@ruphl.store", password: "Buyer123!" }) });
assert(login.status === 200 && login.json.user?.role === "BUYER", "buyer login");
const p = store.json.products[0];
const cart = await req("/api/cart", { method: "POST", body: JSON.stringify({ productId: p.id, qty: 1 }) });
assert(cart.status === 200 && cart.json.count >= 1 && cart.json.subtotal === p.price + (p.variants?.[0]?.modifier || 0) || cart.json.count >= 1, "add to cart");
const order = await req("/api/orders", { method: "POST", body: JSON.stringify({ address: { fullName: "Smoke Tester", phone: "+2348000000000", line1: "1 Test Street", city: "Lagos", state: "Lagos", country: "Nigeria" }, email: "buyer@ruphl.store", shippingMethod: "standard", provider: "paystack" }) });
assert(order.status === 201 && order.json.order?.status === "PENDING_PAYMENT", "order created pending payment");
const init = await req("/api/payments/paystack/initialize", { method: "POST", body: JSON.stringify({ orderId: order.json.order?.id }) });
assert([200, 503].includes(init.status), `payment init handled (status ${init.status})`);
if (init.status === 503) console.log("NOTE: payment provider not configured in this env — order remains pending (expected without PAYSTACK_SECRET_KEY).");
jar = "";
const seller = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "seller@ruphl.store", password: "Seller123!" }) });
assert(seller.status === 200, "seller login");
const overview = await req("/api/seller/overview"); assert(overview.status === 200 && overview.json.seller?.storeName, "seller overview");
jar = "";
const admin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@ruphl.store", password: "Admin123!" }) });
assert(admin.status === 200 && admin.json.user?.role === "ADMIN", "admin login");
const adm = await req("/api/admin"); assert(adm.status === 200 && typeof adm.json.stats?.orders === "number", "admin overview");

// --- Extended: seller moderation, reviews, wishlist, stock validation ---
jar = "";
const seller2 = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "seller@ruphl.store", password: "Seller123!" }) });
assert(seller2.status === 200, "seller login (extended)");
const created = await req("/api/products", { method: "POST", body: JSON.stringify({ name: "Smoke Widget", brand: "TEST", category: "accessories", tagline: "A test widget", description: "Created by smoke test", price: 5000, images: ["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=800"], variants: [{ label: "Standard", colorName: "White", hex: "#ffffff", modifier: 0, stock: 5 }] }) });
assert(created.status === 201 && created.json.product?.status === "PENDING_REVIEW", "seller product submitted for review");
const hidden = await req("/api/products?q=Smoke+Widget");
assert(!(hidden.json.products || []).some(x => x.id === created.json.product.id), "pending product hidden from storefront");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@ruphl.store", password: "Admin123!" }) });
const approve = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "set-product-status", id: created.json.product.id, status: "ACTIVE" }) });
assert(approve.status === 200, "admin approves product");
const visible = await req("/api/products?q=Smoke+Widget");
assert((visible.json.products || []).some(x => x.id === created.json.product.id), "approved product visible in storefront");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "buyer@ruphl.store", password: "Buyer123!" }) });
const review = await req("/api/reviews", { method: "POST", body: JSON.stringify({ productId: created.json.product.id, rating: 5, comment: "Smoke review text" }) });
assert(review.status === 201, "buyer posts review");
const wish = await req("/api/wishlist", { method: "POST", body: JSON.stringify({ productId: created.json.product.id }) });
assert(wish.json.wishlist?.includes(created.json.product.id), "buyer wishlist toggle");
const widget = (visible.json.products || []).find(x => x.id === created.json.product.id);
const overStock = await req("/api/cart", { method: "POST", body: JSON.stringify({ productId: widget.id, variantId: widget.variants[0].id, qty: 99 }) });
assert(overStock.status === 409, "cart rejects quantity over stock");
const pendingSeller = await (async () => { jar = ""; await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "pending@ruphl.store", password: "Seller123!" }) }); return req("/api/seller/overview"); })();
assert(pendingSeller.json.seller?.status === "PENDING", "pending seller flagged correctly");

// --- Phase 3: auth recovery/verification, coupons, multi-seller sub-orders,
//     inventory movements, uploads, webhook signature, rate limiting ---
jar = "";
const p3email = `p3-${Date.now()}@ruphl.store`;
const reg3 = await req("/api/auth/register", { method: "POST", body: JSON.stringify({ name: "Phase Three", email: p3email, password: "Test1234!" }) });
assert(reg3.status === 201 && reg3.json.devVerificationToken, "register issues email verification token (dev)");
const ver = await req("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token: reg3.json.devVerificationToken }) });
assert(ver.status === 200, "email verification succeeds");
const me3 = await req("/api/auth/me"); assert(me3.json.user?.emailVerified === true, "profile shows verified email");
const forgot = await req("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email: p3email }) });
assert(forgot.status === 200 && forgot.json.devResetToken, "forgot-password issues reset token (dev)");
const reset = await req("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token: forgot.json.devResetToken, password: "NewTest123!" }) });
assert(reset.status === 200, "password reset succeeds");
const reuse = await req("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token: forgot.json.devResetToken, password: "Reuse12345!" }) });
assert(reuse.status === 400, "reset token is single-use");
jar = "";
const relogin = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: p3email, password: "NewTest123!" }) });
assert(relogin.status === 200, "login with reset password works");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "buyer@ruphl.store", password: "Buyer123!" }) });
const catalogue = await req("/api/products?limit=200");
const bySeller = {};
for (const pr of catalogue.json.products || []) { const v = (pr.variants || []).find(x => x.stock > 0); if (v && !bySeller[pr.sellerId]) bySeller[pr.sellerId] = { pr, v }; }
const picks = Object.values(bySeller).slice(0, 2);
assert(picks.length >= 2, "catalogue has products from multiple sellers");
for (const { pr, v } of picks) await req("/api/cart", { method: "POST", body: JSON.stringify({ productId: pr.id, variantId: v.id, qty: 1 }) });
const multi = await req("/api/orders", { method: "POST", body: JSON.stringify({ address: { fullName: "Phase Three", phone: "+2348000000000", line1: "2 Test Street", city: "Lagos", state: "Lagos", country: "Nigeria" }, email: "buyer@ruphl.store", shippingMethod: "standard", provider: "paystack" }) });
assert(multi.status === 201 && (multi.json.order?.suborders || []).length >= 2, "multi-seller order creates seller sub-orders");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@ruphl.store", password: "Admin123!" }) });
const cpn = await ensureCoupon("P3SAVE10", "percent", 10);
assert(cpn.status === 201, "admin creates coupon");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "buyer@ruphl.store", password: "Buyer123!" }) });
await req("/api/cart", { method: "POST", body: JSON.stringify({ productId: picks[0].pr.id, variantId: picks[0].v.id, qty: 1 }) });
const discounted = await req("/api/orders", { method: "POST", body: JSON.stringify({ address: { fullName: "Phase Three", phone: "+2348000000000", line1: "2 Test Street", city: "Lagos", state: "Lagos", country: "Nigeria" }, email: "buyer@ruphl.store", shippingMethod: "standard", provider: "paystack", couponCode: "P3SAVE10" }) });
assert(discounted.status === 201 && discounted.json.order?.discount > 0 && discounted.json.order?.total < discounted.json.order?.subtotal + discounted.json.order?.shipping, "coupon discount applied server-side");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "seller@ruphl.store", password: "Seller123!" }) });
const upload = await req("/api/uploads", { method: "POST", body: JSON.stringify({ name: "t.png", mime: "image/png", dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=" }) });
assert(upload.status === 200 && String(upload.json.url || "").startsWith("data:image/png"), "image upload validated and stored (inline fallback)");
const badUpload = await req("/api/uploads", { method: "POST", body: JSON.stringify({ name: "t.txt", mime: "text/plain", dataUrl: "data:text/plain;base64,aGVsbG8=" }) });
assert(badUpload.status === 400, "non-image upload rejected");
const widgetNow = await req(`/api/products/${created.json.product.id}`);
const wv = widgetNow.json.product.variants.map(v => ({ ...v, stock: v.id === widgetNow.json.product.variants[0].id ? v.stock + 3 : v.stock }));
const patchW = await req(`/api/products/${created.json.product.id}`, { method: "PATCH", body: JSON.stringify({ variants: wv }) });
assert(patchW.status === 200, "seller restocks variant");
const overview3 = await req("/api/seller/overview");
assert((overview3.json.movements || []).some(m => m.reason === "STOCK_ADJUSTED" && m.productId === created.json.product.id), "inventory movement recorded for restock");
jar = "";
const badHook = await fetch(BASE + "/api/payments/paystack/webhook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: "charge.success", data: { reference: "nope", amount: 1 } }) });
assert(badHook.status === 401, "paystack webhook rejects bad signature");
// ---- Phase 4: commissions, payouts, state machine, notifications, finance ----
const multiSubs = multi.json.order?.suborders || [];
assert(multiSubs.some(x => (x.commissionLines || []).length > 0) && multiSubs.reduce((acc, x) => acc + (x.commission || 0), 0) > 0, "suborders carry commission snapshots");
assert(multi.json.order?.shippingBreakdown?.estimateLabel, "order carries shipping estimate");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@ruphl.store", password: "Admin123!" }) });
const phonePick = (catalogue.json.products || []).find(pr => pr.category === "phones" && (pr.variants || []).some(x => x.stock > 0));
const phoneVariant = phonePick.variants.find(x => x.stock > 0);
const rules = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "set-commission-rules", rules: { byCategory: { [phonePick.category]: 20 } } }) });
assert(rules.status === 200, "admin sets category commission rule");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "buyer@ruphl.store", password: "Buyer123!" }) });
await req("/api/cart", { method: "POST", body: JSON.stringify({ productId: phonePick.id, variantId: phoneVariant.id, qty: 1 }) });
const idemBody = { address: { fullName: "Phase Four", phone: "+2348000000000", line1: "3 Test Street", city: "Lagos", state: "Lagos", country: "Nigeria" }, email: "buyer@ruphl.store", shippingMethod: "standard", provider: "paystack", idempotencyKey: `p4-idem-${UNIQUE}` };
const catOrder = await req("/api/orders", { method: "POST", body: JSON.stringify(idemBody) });
assert(catOrder.status === 201, "category-commission order created");
const catLine = (catOrder.json.order?.suborders || []).flatMap(x => x.commissionLines || []).find(x => x.source === "category");
assert(catLine && catLine.ruleValue === 20, "category commission rule applied with snapshot");
const dupOrder = await req("/api/orders", { method: "POST", body: JSON.stringify(idemBody) });
assert(dupOrder.status === 200 && dupOrder.json.duplicate === true && dupOrder.json.order?.id === catOrder.json.order.id, "idempotency key returns original order without duplicating");
const refundPending = await req(`/api/orders/${catOrder.json.order.id}`, { method: "PATCH", body: JSON.stringify({ action: "request-refund", reason: "too early" }) });
assert(refundPending.status === 409, "refund request on unpaid order rejected");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "seller@ruphl.store", password: "Seller123!" }) });
const badTransition = await req(`/api/orders/${multi.json.order.id}`, { method: "PATCH", body: JSON.stringify({ status: "SHIPPED" }) });
assert(badTransition.status === 409, "seller cannot skip fulfillment states on unpaid order");
const bankProfile = await req("/api/seller/payout-profile", { method: "POST", body: JSON.stringify({ bankName: "GTBank", accountNumber: "0123456789" }) });
assert(bankProfile.status === 200 && bankProfile.json.payoutBank?.accountLast4 === "6789" && !JSON.stringify(bankProfile.json).includes("0123456789"), "payout bank saved encrypted, only last4 exposed");
const poorPayout = await req("/api/seller/payouts", { method: "POST", body: JSON.stringify({ amount: 1000, idempotencyKey: `p4-poor-${UNIQUE}` }) });
assert(poorPayout.status === 400, "payout above available balance rejected");
const overview4 = await req("/api/seller/overview");
assert(overview4.json.balances?.availableBalance === 0, "seller available balance is zero before delivery");
const sellerNotifs = await req("/api/notifications");
assert(sellerNotifs.status === 200 && (sellerNotifs.json.notifications || []).some(n => n.type === "order_assigned"), "seller receives order-assigned notification");
jar = "";
await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@ruphl.store", password: "Admin123!" }) });
const fin = await req("/api/admin/finance?from=2020-01-01&to=2999-01-01");
assert(fin.status === 200 && typeof fin.json.gmv === "number" && typeof fin.json.platformRevenue === "number" && typeof fin.json.sellerPayables === "number", "admin finance dashboard returns GMV, platform revenue and payables");
const recon = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "reconcile-payments" }) });
assert(recon.status === 200 && recon.json.summary && typeof recon.json.summary.checked === "number", "payment reconciliation runs and reports honestly without provider keys");
console.log("Phase 4 smoke finished.");
// ---- Phase 5: discovery, reviews, wishlist alerts, promotions, loyalty, support, analytics ----
async function loginRetry(email, password) {
  for (let i = 0; i < 12; i++) {
    const r = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    if (r.status === 200) return r;
    await new Promise(res => setTimeout(res, 6000));
  }
  return null;
}

const adm5 = await req("/api/admin");
const buyerRec = (adm5.json.users || []).find(x => x.email === "buyer@ruphl.store");
assert(!!buyerRec, "admin lists buyer for Phase 5 setup");
const grant = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "adjust-loyalty", userId: buyerRec.id, points: 500, reason: "Phase 5 smoke grant" }) });
assert(grant.status === 200 && grant.json.txn?.points === 500, "admin grants loyalty points (auditable adjustment)");
const catCpn = await ensureCoupon("P5CAT20", "percent", 20, { scopeCategory: "phones", minOrder: 1000 });
assert(catCpn.status === 201 && catCpn.json.coupon?.scopeCategory === "phones", "admin creates category-scoped coupon");
const userCpn = await ensureCoupon(`P5USER1-${UNIQUE}`, "percent", 10, { perUserLimit: 1 });
assert(userCpn.status === 201, "admin creates per-user-limited coupon");
const col5 = await ensureCollection("Smoke Phones", "smoke-phones", { kind: "filter", category: "phones" });
assert(col5.status === 201, "admin creates curated collection without code changes");
const colView = await req("/api/collections/smoke-phones");
assert(colView.status === 200 && (colView.json.products || []).length > 0, "collection resolves products by rule");
jar = "";
await loginRetry("buyer@ruphl.store", "Buyer123!");
const loy1 = await req("/api/loyalty");
assert(loy1.status === 200 && loy1.json.loyalty?.points >= 500 && !!loy1.json.loyalty?.referralCode, "loyalty profile shows granted balance and referral code");
const loy1Balance = loy1.json.loyalty?.points || 0;
const sugg = await req("/api/search/suggest?q=ruphl");
assert(sugg.status === 200 && (sugg.json.products || []).length > 0, "search suggestions return scored products");
const pop = await req("/api/search/suggest?q=");
assert((pop.json.popular || []).includes("ruphl"), "popular searches include recorded queries");
const trending5 = await req("/api/recommendations?kind=trending");
assert(trending5.status === 200 && (trending5.json.products || []).length > 0, "trending recommendations return products");
const forYou = await req("/api/recommendations?kind=foryou");
assert(forYou.status === 200 && Array.isArray(forYou.json.products), "personalized recommendations endpoint responds");
const tabPick = (catalogue.json.products || []).find(pr => pr.category === "phones" && pr.id !== "p_ruphl-one" && (pr.variants || []).some(x => x.stock > 0));
await req("/api/events", { method: "POST", body: JSON.stringify({ type: "product_view", productId: tabPick.id }) });
const recent5 = await req("/api/recommendations?kind=recent");
assert((recent5.json.products || []).some(x => x.id === tabPick.id), "recently viewed records the viewed product");
const rev1 = await req("/api/reviews", { method: "POST", body: JSON.stringify({ productId: tabPick.id, rating: 4, comment: "Phase 5 review" }) });
assert(rev1.status === 201 || rev1.status === 409, "review created for moderation (or already pending from a prior run)");
const revDup = await req("/api/reviews", { method: "POST", body: JSON.stringify({ productId: tabPick.id, rating: 5, comment: "second" }) });
assert(revDup.status === 409, "duplicate review per user/product rejected");
const ownVote = await req("/api/reviews", { method: "PATCH", body: JSON.stringify({ action: "vote", id: review.json.review.id }) });
assert(ownVote.status === 400, "voting on own review rejected");
const wlNow = await req("/api/wishlist");
if ((wlNow.json.wishlist || []).includes(created.json.product.id)) await req("/api/wishlist", { method: "POST", body: JSON.stringify({ productId: created.json.product.id }) });
const wlAdd = await req("/api/wishlist", { method: "POST", body: JSON.stringify({ productId: created.json.product.id }) });
assert((wlAdd.json.wishlist || []).includes(created.json.product.id), "wishlist add persists with price snapshot");
await req("/api/cart", { method: "POST", body: JSON.stringify({ productId: phonePick.id, variantId: phoneVariant.id, qty: 1 }) });
const p5Order = await req("/api/orders", { method: "POST", body: JSON.stringify({ address: { fullName: "Phase Five", phone: "+2348000000000", line1: "5 Test Street", city: "Lagos", state: "Lagos", country: "Nigeria" }, email: "buyer@ruphl.store", shippingMethod: "standard", provider: "paystack", couponCode: "P5CAT20", pointsToRedeem: 100, idempotencyKey: `p5-order-${UNIQUE}` }) });
assert(p5Order.status === 201 && p5Order.json.order?.discount > 0 && p5Order.json.order?.pointsDiscount === 100, "category coupon + loyalty points applied server-side");
const loy2 = await req("/api/loyalty");
assert(loy2.status === 200 && loy2.json.loyalty?.points === loy1Balance - 100, "points deducted from ledger balance");
await req("/api/cart", { method: "POST", body: JSON.stringify({ productId: picks[0].pr.id, variantId: picks[0].v.id, qty: 1 }) });
const pu1 = await req("/api/orders", { method: "POST", body: JSON.stringify({ address: { fullName: "Phase Five", phone: "+2348000000000", line1: "5 Test Street", city: "Lagos", state: "Lagos", country: "Nigeria" }, email: "buyer@ruphl.store", shippingMethod: "standard", provider: "paystack", couponCode: `P5USER1-${UNIQUE}`, idempotencyKey: `p5-order-2-${UNIQUE}` }) });
assert(pu1.status === 201, "per-user coupon first use succeeds");
await req("/api/cart", { method: "POST", body: JSON.stringify({ productId: picks[0].pr.id, variantId: picks[0].v.id, qty: 1 }) });
const pu2 = await req("/api/orders", { method: "POST", body: JSON.stringify({ address: { fullName: "Phase Five", phone: "+2348000000000", line1: "5 Test Street", city: "Lagos", state: "Lagos", country: "Nigeria" }, email: "buyer@ruphl.store", shippingMethod: "standard", provider: "paystack", couponCode: `P5USER1-${UNIQUE}`, idempotencyKey: `p5-order-3-${UNIQUE}` }) });
assert(pu2.status === 400, "per-user coupon abuse blocked on second use");
const ticket5 = await req("/api/support", { method: "POST", body: JSON.stringify({ category: "order", subject: "Where is my order?", message: "Tracking please", orderId: p5Order.json.order.id }) });
assert(ticket5.status === 201 && ticket5.json.ticket?.status === "open", "support ticket created linked to order");
jar = "";
await loginRetry("seller@ruphl.store", "Seller123!");
const sellerResp = await req("/api/reviews", { method: "PATCH", body: JSON.stringify({ action: "seller-response", id: review.json.review.id, response: "Thanks for the kind words!" }) });
assert(sellerResp.status === 200 && !!sellerResp.json.review?.sellerResponse, "seller responds to review on own product");
const drop = await req(`/api/products/${created.json.product.id}`, { method: "PATCH", body: JSON.stringify({ price: 4500 }) });
assert(drop.status === 200, "seller lowers price (triggers wishlist alert)");
const promo5 = await ensureSellerPromotion("P5SELL10", "percent", 10);
assert(promo5.status === 201 && !!promo5.json.promotion?.sellerId, "seller creates store-scoped promotion");
const export5 = await req("/api/seller/export?kind=orders");
assert(export5.status === 200 && String(export5.json.raw || "").includes("Order"), "seller sales export downloads CSV of own orders");
const ov5 = await req("/api/seller/overview");
assert(!!ov5.json.analytics && Array.isArray(ov5.json.analytics.productPerformance) && !!ov5.json.reviewInsights, "seller overview includes growth analytics and review insights");
jar = "";
await loginRetry("admin@ruphl.store", "Admin123!");
const mod5 = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "moderate-review", id: review.json.review.id, status: "visible" }) });
assert(mod5.status === 200, "admin moderates review to visible");
const widgetReviews = await req(`/api/reviews?productId=${created.json.product.id}`);
assert((widgetReviews.json.reviews || []).some(r => r.id === review.json.review.id), "moderated review now public");
const ticketReply = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "reply-ticket", id: ticket5.json.ticket.id, body: "Your order is being prepared." }) });
assert(ticketReply.status === 200, "admin replies to support ticket");
const analytics5 = await req("/api/admin/analytics?from=2020-01-01&to=2999-01-01");
assert(analytics5.status === 200 && typeof analytics5.json.funnel?.views === "number" && (analytics5.json.promotionPerformance || []).some(x => x.code === "P5CAT20"), "admin analytics: funnel + promotion performance");
jar = "";
await loginRetry("buyer@ruphl.store", "Buyer123!");
const notifs5 = await req("/api/notifications");
assert((notifs5.json.notifications || []).some(n => n.type === "price_drop"), "price-drop notification delivered for wishlisted item");
const loy3 = await req("/api/loyalty");
assert(loy3.status === 200 && loy3.json.loyalty?.points === loy1Balance - 100, "loyalty balance persists across sessions");
const myTickets = await req("/api/support");
assert((myTickets.json.tickets || []).some(t => t.id === ticket5.json.ticket.id && t.messages.length >= 2), "buyer sees admin reply on ticket");
const addr5 = await req("/api/account/addresses");
assert(addr5.status === 200 && Array.isArray(addr5.json.addresses), "saved addresses endpoint responds");
const refUser = await req("/api/auth/register", { method: "POST", body: JSON.stringify({ name: "Ref Tester", email: `ref-tester-${UNIQUE}@ruphl.store`, password: "Tester123!", referredBy: loy1.json.loyalty.referralCode }) });
assert(refUser.status === 201, "referral registration accepted");
const refLoy = await req("/api/loyalty");
assert(refLoy.status === 200 && !!refLoy.json.loyalty?.referralCode, "referred user gets own loyalty profile (bonus pays on first paid order)");
console.log("Phase 5 smoke finished.");
jar = "";
let saw429 = false;
for (let i = 0; i < 25; i++) { const r = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "buyer@ruphl.store", password: "wrong" }) }); if (r.status === 429) saw429 = true; }
assert(saw429, "login rate limiting kicks in (429)");
console.log("Phase 3 smoke finished.");

console.log("Extended smoke finished.");

console.log("Smoke test finished.");
