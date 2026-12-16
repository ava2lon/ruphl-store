// End-to-end smoke test against a running server (npm run build && npm start, or npm run dev).
// Usage: SMOKE_BASE=http://localhost:3000 node scripts/smoke.mjs
const BASE = process.env.SMOKE_BASE || "http://localhost:3000";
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
const cpn = await req("/api/admin", { method: "POST", body: JSON.stringify({ action: "create-coupon", code: "P3SAVE10", type: "percent", value: 10 }) });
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
jar = "";
let saw429 = false;
for (let i = 0; i < 25; i++) { const r = await req("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "buyer@ruphl.store", password: "wrong" }) }); if (r.status === 429) saw429 = true; }
assert(saw429, "login rate limiting kicks in (429)");
console.log("Phase 3 smoke finished.");

console.log("Extended smoke finished.");

console.log("Smoke test finished.");
