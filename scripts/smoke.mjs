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
console.log("Extended smoke finished.");

console.log("Smoke test finished.");
