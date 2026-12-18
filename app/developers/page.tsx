import Link from "next/link";

export const metadata = {
  title: "RUPHL Developer & Automation Hub — RUPHL",
  description: "Connect your RUPHL store to n8n, Make, Zapier and custom applications using seller API keys and webhooks.",
};

export default function DevelopersPage() {
  return (
    <main className="wrap-wide" style={{ padding: "56px 22px 96px" }}>
      {/* Page header */}
      <div className="page-head">
        <h1>RUPHL Developer &amp; Automation Hub</h1>
        <p>Connect your RUPHL store to automation platforms, AI agents and custom applications.</p>
      </div>

      {/* Navigation quick links */}
      <nav className="dev-nav" aria-label="Documentation sections" style={{ marginBottom: 48 }}>
        <ul>
          <li><Link href="#introduction">Introduction</Link></li>
          <li><Link href="#api-keys">Seller API Keys</Link></li>
          <li><Link href="#authentication">Authentication</Link></li>
          <li><Link href="#scopes">Permissions &amp; Scopes</Link></li>
          <li><Link href="#n8n">Connect to n8n</Link></li>
          <li><Link href="#make">Connect to Make</Link></li>
          <li><Link href="#zapier">Connect to Zapier</Link></li>
          <li><Link href="#custom">Custom Applications</Link></li>
          <li><Link href="#webhooks">Webhooks</Link></li>
          <li><Link href="#endpoints">API Endpoints</Link></li>
          <li><Link href="#examples">Request Examples</Link></li>
          <li><Link href="#errors">Errors &amp; Troubleshooting</Link></li>
          <li><Link href="#security">Security Best Practices</Link></li>
          <li><Link href="#faq">FAQ</Link></li>
        </ul>
      </nav>

      {/* 1. Introduction */}
      <section id="introduction" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Introduction to RUPHL API</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 18 }}>
          The RUPHL API lets sellers and authorized AI agents interact with your RUPHL store programmatically.
          You can create and update products, manage inventory, process orders, configure webhooks, and more —
          all through secure, versioned REST endpoints under /api/v1.
        </p>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6 }}>
          Every seller receives their own unique API key. One seller&apos;s key can never access another seller&apos;s
          data or resources. All requests are authenticated server-side, and every action is audited.
        </p>
        <div style={{ background: "var(--grey)", borderRadius: "var(--radius-card)", padding: 24, border: "1px solid var(--line-soft)" }}>
          <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
            <strong>Base URL:</strong> `https://ruphl-store.vercel.app/api/v1`<br />
            <strong>Auth:</strong> `Authorization: Bearer ruphl_sk_...`<br />
            <strong>Format:</strong> JSON request and response bodies
          </p>
        </div>
      </section>

      {/* 2. API Keys */}
      <section id="api-keys" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>How Seller API Keys Work</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 18 }}>
          API keys are the credentials sellers use to authenticate with the RUPHL API. Each key is:
        </p>
        <ul style={{ color: "var(--muted)", lineHeight: 1.8, marginBottom: 20 }}>
          <li><strong>Unique per seller</strong> — one seller&apos;s key never grants access to another seller&apos;s resources.</li>
          <li><strong>Scoped</strong> — each key carries specific permission scopes (e.g. `products:read`, `orders:fulfill`).</li>
          <li><strong>Hashed at rest</strong> — only a SHA-256 hash is stored; plaintext keys are never saved.</li>
          <li><strong>Shown once</strong> — when a key is generated, the plaintext value is displayed only at creation time.</li>
          <li><strong>Revocable</strong> — keys can be revoked or regenerated at any time from the seller dashboard.</li>
          <li><strong>Rate limited</strong> — 100 requests per minute per key.</li>
        </ul>
      </section>

      {/* 3. Generating API Key */}
      <section id="generate-key" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Generating Your API Key</h2>
        <ol style={{ color: "var(--muted)", lineHeight: 1.8, marginBottom: 20 }}>
          <li>Sign in to your <Link href="/seller">Seller Dashboard</Link>.</li>
          <li>Go to <strong>API &amp; Integrations</strong> in the left-hand panel.</li>
          <li>Click <strong>Generate API Key</strong>.</li>
          <li>Give the key a name (e.g. &quot;n8n Inventory Sync&quot;) and choose the scopes you need.</li>
          <li>Copy the key immediately — it will only be shown once.</li>
          <li>Store it in your platform&apos;s credential manager (e.g. n8n credentials, environment variables).</li>
        </ol>
        <div style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: "var(--radius-card)", padding: 24, marginTop: 16 }}>
          <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--muted)" }}>Example key format</p>
          <code style={{ fontSize: 13, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", color: "var(--ink)" }}>ruphl_sk_live_abc123def456ghi789jkl012mno345pqr678stu901</code>
        </div>
      </section>

      {/* 4. Authentication */}
      <section id="authentication" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>API Authentication</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 18 }}>
          All v1 API requests must include your seller API key in the `Authorization` header:
        </p>
        <pre style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, fontSize: 13, overflowX: "auto", margin: "0 0 20px" }}>
          <code>Authorization: Bearer ruphl_sk_...</code>
        </pre>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6 }}>
          Keys are validated on every request. Revoked, expired, or inactive keys are rejected with `401 Unauthorized`.
          Requests without a valid scope for the endpoint return `403 Forbidden`.
        </p>
      </section>

      {/* 5. Scopes */}
      <section id="scopes" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>API Permissions &amp; Scopes</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 16 }}>
          Each API key is granted one or more permission scopes. Least privilege is enforced — grant only the scopes
          your integration actually needs.
        </p>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, color: "var(--ink)", marginBottom: 20 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 12 }}>Scope</th>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 12 }}>Allows</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>products:read</td>
              <td style={{ padding: "10px 0" }}>View your own products and variants.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>products:write</td>
              <td style={{ padding: "10px 0" }}>Create, update, and archive your products.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>inventory:read</td>
              <td style={{ padding: "10px 0" }}>Check stock levels and low-stock alerts.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>inventory:write</td>
              <td style={{ padding: "10px 0" }}>Update stock quantities and record adjustments.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>orders:read</td>
              <td style={{ padding: "10px 0" }}>View orders containing your products.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>orders:fulfill</td>
              <td style={{ padding: "10px 0" }}>Update fulfillment status and add tracking.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>analytics:read</td>
              <td style={{ padding: "10px 0" }}>View sales performance and product metrics.</td>
            </tr>
            <tr>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>webhooks:manage</td>
              <td style={{ padding: "10px 0" }}>Register and manage webhook endpoints.</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* 6. n8n */}
      <section id="n8n" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Connecting RUPHL to n8n</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 20 }}>
          n8n integrates with RUPHL using HTTP Request nodes and your seller API key as a credential.
        </p>
        <h3 style={{ fontSize: 18, margin: "0 0 10px", fontWeight: 600 }}>Step-by-step</h3>
        <ol style={{ color: "var(--muted)", lineHeight: 1.8, marginBottom: 24 }}>
          <li>Open your <Link href="/seller">Seller Dashboard</Link> and go to <strong>API &amp; Integrations</strong>.</li>
          <li>Generate a seller API key with the scopes you need (e.g. `products:write`, `inventory:write`).</li>
          <li>Copy the key immediately — it is shown only once.</li>
          <li>Open n8n and add an <strong>HTTP Request</strong> node to your workflow.</li>
          <li>Set Authentication to <em>Header Auth</em>.</li>
          <li>Header name: `Authorization`, Header value: `Bearer ruphl_sk_...`</li>
          <li>Set Base URL to `https://ruphl-store.vercel.app/api/v1`.</li>
          <li>Configure the method, path, and JSON body for your endpoint.</li>
          <li>Execute the node and verify the JSON response.</li>
        </ol>

        <h3 style={{ fontSize: 18, margin: "24px 0 10px", fontWeight: 600 }}>Example: Create a product</h3>
        <div style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--muted)" }}>HTTP Request node settings</p>
          <pre style={{ margin: 0, fontSize: 13, overflowX: "auto" }}><code>{`{
  "method": "POST",
  "url": "/products",
  "jsonParameters": true,
  "options": {
    "bodyContentType": "json"
  },
  "body": {
    "name": "iPhone 15 Pro",
    "description": "Premium smartphone with titanium design.",
    "price": 950000,
    "brand": "Apple",
    "category": "phones",
    "images": ["https://example.com/iphone15.jpg"],
    "variants": [
      { "id": "v_1", "label": "128GB Blue", "colorName": "Blue", "sku": "IP15-128-BLU", "stock": 25, "modifier": 0 },
      { "id": "v_2", "label": "256GB Blue", "colorName": "Blue", "sku": "IP15-256-BLU", "stock": 10, "modifier": 150000 }
    ]
  }`}</code></pre>
        </div>
        <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 24 }}>
          Products created via authenticated seller API keys are published automatically to the marketplace. Manual dashboard submissions require admin approval.
        </p>

        <h3 style={{ fontSize: 18, margin: "24px 0 10px", fontWeight: 600 }}>Example: Update inventory</h3>
        <div style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--muted)" }}>PATCH /inventory</p>
          <pre style={{ margin: 0, fontSize: 13, overflowX: "auto" }}><code>{`{
  "productId": "p_abc123",
  "variantId": "v_1",
  "stock": 25,
  "reason": "STOCK_RECEIVED"
}`}</code></pre>
        </div>
      </section>

      {/* 7. Make */}
      <section id="make" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Connecting RUPHL to Make</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 18 }}>
          Make does not have a native RUPHL app. Use Make&apos;s <strong>HTTP</strong> module to call RUPHL API endpoints.
        </p>
        <ol style={{ color: "var(--muted)", lineHeight: 1.8, marginBottom: 20 }}>
          <li>Add an <strong>HTTP &gt; Make a request</strong> module to your scenario.</li>
          <li>Set URL to `https://ruphl-store.vercel.app/api/v1/products`.</li>
          <li>Set Method to `POST`.</li>
          <li>Add header: `Authorization: Bearer ruphl_sk_...`</li>
          <li>Set Content-Type to `application/json`.</li>
          <li>Enter your JSON body in the request content field.</li>
        </ol>
      </section>

      {/* 8. Zapier */}
      <section id="zapier" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Connecting RUPHL to Zapier</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 18 }}>
          Zapier does not have a native RUPHL app. Use <strong>Webhooks by Zapier</strong> to call RUPHL API endpoints.
        </p>
        <ol style={{ color: "var(--muted)", lineHeight: 1.8, marginBottom: 20 }}>
          <li>Add a <strong>Webhooks by Zapier &gt; Custom Request</strong> action.</li>
          <li>Set URL to your RUPHL API endpoint (e.g. `https://ruphl-store.vercel.app/api/v1/orders`).</li>
          <li>Set Method to `GET`.</li>
          <li>Add header: `Authorization: Bearer ruphl_sk_...`</li>
          <li>Test the action and map the response data to subsequent steps.</li>
        </ol>
      </section>

      {/* 9. Custom */}
      <section id="custom" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Connecting Custom Applications</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 18 }}>
          Any HTTP client can call the RUPHL API. Include your API key in the `Authorization` header on every request.
        </p>
        <div style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--muted)" }}>cURL example</p>
          <pre style={{ margin: 0, fontSize: 13, overflowX: "auto" }}><code>{`curl -X GET "https://ruphl-store.vercel.app/api/v1/products?limit=50" \\
  -H "Authorization: Bearer ruphl_sk_..."`}</code></pre>
        </div>
        <div style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--muted)" }}>JavaScript (fetch) example</p>
          <pre style={{ margin: 0, fontSize: 13, overflowX: "auto" }}><code>{`const res = await fetch("https://ruphl-store.vercel.app/api/v1/products", {
  headers: {
    "Authorization": "Bearer ruphl_sk_..."
  }
});
const data = await res.json();`}</code></pre>
        </div>
      </section>

      {/* 10. Webhooks */}
      <section id="webhooks" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Webhook Configuration</h2>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 18 }}>
          RUPHL sends HMAC-signed webhooks to URLs you configure. Use webhooks to receive real-time events
          instead of polling the API.
        </p>
        <h3 style={{ fontSize: 18, margin: "24px 0 10px", fontWeight: 600 }}>Supported events</h3>
        <ul style={{ color: "var(--muted)", lineHeight: 1.8, marginBottom: 20 }}>
          <li>`product.created`</li>
          <li>`product.updated`</li>
          <li>`product.approved`</li>
          <li>`product.rejected`</li>
          <li>`inventory.updated`</li>
          <li>`inventory.low`</li>
          <li>`order.created`</li>
          <li>`order.paid`</li>
          <li>`order.shipped`</li>
          <li>`order.delivered`</li>
          <li>`order.cancelled`</li>
        </ul>
        <h3 style={{ fontSize: 18, margin: "24px 0 10px", fontWeight: 600 }}>Registering a webhook</h3>
        <p style={{ color: "var(--muted)", fontSize: 16, marginBottom: 16 }}>
          Use the seller dashboard (<strong>API &amp; Integrations</strong>) or call:
        </p>
        <pre style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, fontSize: 13, overflowX: "auto", margin: "0 0 20px" }}><code>{`POST /api/v1/webhooks
Authorization: Bearer ruphl_sk_...
Content-Type: application/json

{
  "url": "https://your-n8n-instance.com/webhook/ruphl",
  "events": ["order.created", "order.shipped", "inventory.low"],
  "secret": "your-secret-at-least-16-chars"
}`}</code></pre>
        <h3 style={{ fontSize: 18, margin: "24px 0 10px", fontWeight: 600 }}>Verifying webhook signatures</h3>
        <p style={{ color: "var(--muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 16 }}>
          Every webhook includes an `X-Ruphl-Signature` header containing an HMAC-SHA256 signature of the
          request body using your webhook secret. Verify it before processing any event.
        </p>
        <pre style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, fontSize: 13, overflowX: "auto", margin: "0 0 20px" }}><code>{`const crypto = require("crypto");
const signature = crypto
  .createHmac("sha256", webhookSecret)
  .update(rawBody)
  .digest("hex");
const valid = crypto.timingSafeEqual(
  Buffer.from(signature),
  Buffer.from('sha256=' + receivedSignature)
);`}</code></pre>
        <p style={{ color: "var(--muted)", fontSize: 14, lineHeight: 1.6 }}>
          Webhook deliveries are retried with exponential backoff (up to 5 attempts). Duplicate events carry
          the same event ID — use idempotency keys to avoid processing the same event twice.
        </p>
      </section>

      {/* 11. API Endpoints */}
      <section id="endpoints" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>API Endpoints Reference</h2>
        <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 24 }}>
          All paths are relative to `https://ruphl-store.vercel.app/api/v1`. Authentication required on every request.
        </p>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, color: "var(--ink)", marginBottom: 30 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "2px solid var(--line)" }}>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 11, textTransform: "uppercase" }}>Method</th>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 11, textTransform: "uppercase" }}>Path</th>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 11, textTransform: "uppercase" }}>Scope Required</th>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 11, textTransform: "uppercase" }}>Description</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>GET</td>
              <td style={{ padding: "10px 0" }}>/products</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>products:read</td>
              <td style={{ padding: "10px 0" }}>List your own products.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>POST</td>
              <td style={{ padding: "10px 0" }}>/products</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>products:write</td>
              <td style={{ padding: "10px 0" }}>Create a product (published immediately via authenticated API key).</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>GET</td>
              <td style={{ padding: "10px 0" }}>/products/:id</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>products:read</td>
              <td style={{ padding: "10px 0" }}>Get a single product.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>PATCH</td>
              <td style={{ padding: "10px 0" }}>/products/:id</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>products:write</td>
              <td style={{ padding: "10px 0" }}>Update a product.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>DELETE</td>
              <td style={{ padding: "10px 0" }}>/products/:id</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>products:write</td>
              <td style={{ padding: "10px 0" }}>Archive a product.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>GET</td>
              <td style={{ padding: "10px 0" }}>/inventory</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>inventory:read</td>
              <td style={{ padding: "10px 0" }}>List stock for all your variants.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>PATCH</td>
              <td style={{ padding: "10px 0" }}>/inventory</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>inventory:write</td>
              <td style={{ padding: "10px 0" }}>Update stock (absolute or delta).</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>GET</td>
              <td style={{ padding: "10px 0" }}>/orders</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>orders:read</td>
              <td style={{ padding: "10px 0" }}>List orders containing your products.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>GET</td>
              <td style={{ padding: "10px 0" }}>/orders/:id</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>orders:read</td>
              <td style={{ padding: "10px 0" }}>Get order details (your items only).</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>PATCH</td>
              <td style={{ padding: "10px 0" }}>/orders</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>orders:fulfill</td>
              <td style={{ padding: "10px 0" }}>Update fulfillment status + tracking.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>GET</td>
              <td style={{ padding: "10px 0" }}>/analytics</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>analytics:read</td>
              <td style={{ padding: "10px 0" }}>Seller sales and performance metrics.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>GET</td>
              <td style={{ padding: "10px 0" }}>/webhooks</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>webhooks:manage</td>
              <td style={{ padding: "10px 0" }}>List your webhook endpoints.</td>
            </tr>
            <tr>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>POST</td>
              <td style={{ padding: "10px 0" }}>/webhooks</td>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace" }}>webhooks:manage</td>
              <td style={{ padding: "10px 0" }}>Register a webhook endpoint.</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* 12. Examples */}
      <section id="examples" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Request &amp; Response Examples</h2>

        <div style={{ marginBottom: 30 }}>
          <h3 style={{ fontSize: 18, margin: "0 0 10px", fontWeight: 600 }}>Create product → 201 Created</h3>
          <pre style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, fontSize: 13, overflowX: "auto" }}><code>{`Request:
POST /api/v1/products
Authorization: Bearer ruphl_sk_...
Content-Type: application/json

{
  "name": "iPhone 15 Pro",
  "description": "Premium smartphone.",
  "price": 950000,
  "brand": "Apple",
  "category": "phones",
  "images": ["https://cdn.example.com/iphone15.jpg"],
  "variants": [
    { "id": "v_1", "label": "128GB Blue", "colorName": "Blue", "sku": "IP15-128-BLU", "stock": 25 }
  ]
}

Response:
{
  "product": {
    "id": "p_abc123",
    "slug": "iphone-15-pro",
    "sellerId": "s_xyz789",
    "name": "iPhone 15 Pro",
    "status": "ACTIVE",
    "createdAt": "2026-12-16T..."
  }
}`}</code></pre>
        </div>

        <div style={{ marginBottom: 30 }}>
          <h3 style={{ fontSize: 18, margin: "0 0 10px", fontWeight: 600 }}>List orders → 200 OK</h3>
          <pre style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, fontSize: 13, overflowX: "auto" }}><code>{`Request:
GET /api/v1/orders?status=PROCESSING&limit=20
Authorization: Bearer ruphl_sk_...

Response:
{
  "orders": [
    {
      "id": "o_def456",
      "status": "PROCESSING",
      "items": [{ "productId": "p_abc123", "qty": 1, "price": 950000 }],
      "suborders": [{ "sellerId": "s_xyz789", "status": "PROCESSING" }]
    }
  ],
  "total": 1,
  "limit": 20,
  "offset": 0
}`}</code></pre>
        </div>

        <div style={{ marginBottom: 30 }}>
          <h3 style={{ fontSize: 18, margin: "0 0 10px", fontWeight: 600 }}>Update fulfillment → 200 OK</h3>
          <pre style={{ background: "var(--grey2)", borderRadius: 12, padding: 16, fontSize: 13, overflowX: "auto" }}><code>{`Request:
PATCH /api/v1/orders
Authorization: Bearer ruphl_sk_...
Content-Type: application/json

{
  "orderId": "o_def456",
  "status": "SHIPPED",
  "trackingCode": "TRACK123456",
  "carrier": "Courier"
}

Response:
{
  "order": {
    "id": "o_def456",
    "status": "SHIPPED",
    "suborders": [{ "sellerId": "s_xyz789", "status": "SHIPPED", "trackingCode": "TRACK123456" }]
  }
}`}</code></pre>
        </div>
      </section>

      {/* 13. Errors */}
      <section id="errors" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Error Codes &amp; Troubleshooting</h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, color: "var(--ink)", marginBottom: 20 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "2px solid var(--line)" }}>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 11, textTransform: "uppercase" }}>Status</th>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 11, textTransform: "uppercase" }}>Meaning</th>
              <th style={{ padding: "10px 0", color: "var(--muted)", fontSize: 11, textTransform: "uppercase" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>400</td>
              <td style={{ padding: "10px 0" }}>Bad request — invalid body or missing required field.</td>
              <td style={{ padding: "10px 0" }}>Check the error message and correct the payload.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>401</td>
              <td style={{ padding: "10px 0" }}>Unauthorized — missing, invalid, or expired API key.</td>
              <td style={{ padding: "10px 0" }}>Verify the `Authorization: Bearer` header and key value.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>403</td>
              <td style={{ padding: "10px 0" }}>Forbidden — key lacks the required scope.</td>
              <td style={{ padding: "10px 0" }}>Regenerate the key with the needed scopes.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>404</td>
              <td style={{ padding: "10px 0" }}>Not found — resource does not exist or belongs to another seller.</td>
              <td style={{ padding: "10px 0" }}>Confirm the resource ID and that it belongs to your seller account.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>409</td>
              <td style={{ padding: "10px 0" }}>Conflict — cannot move order backwards, or duplicate request.</td>
              <td style={{ padding: "10px 0" }}>Check order status transitions and idempotency key.</td>
            </tr>
            <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>429</td>
              <td style={{ padding: "10px 0" }}>Rate limit exceeded — 100 requests per minute per key.</td>
              <td style={{ padding: "10px 0" }}>Wait and retry; check `X-RateLimit-Remaining` header.</td>
            </tr>
            <tr>
              <td style={{ padding: "10px 0", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}>500</td>
              <td style={{ padding: "10px 0" }}>Server error — retry with backoff.</td>
              <td style={{ padding: "10px 0" }}>Retry after a short delay; contact support if persistent.</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* 14. Security */}
      <section id="security" style={{ marginBottom: 64 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Security Best Practices</h2>
        <ul style={{ color: "var(--muted)", lineHeight: 1.8, marginBottom: 20 }}>
          <li><strong>Never expose keys in frontend code.</strong> API keys are server-to-server credentials only.</li>
          <li><strong>Store keys in credential managers.</strong> Use n8n credentials, environment variables, or secret managers — never plaintext in repositories.</li>
          <li><strong>Grant least privilege.</strong> Only enable the scopes your integration needs.</li>
          <li><strong>Seller isolation is enforced server-side.</strong> A key can only access its own seller&apos;s products, orders, and inventory.</li>
          <li><strong>Rotate keys periodically.</strong> Regenerate and revoke old keys on a schedule.</li>
          <li><strong>Revoke immediately</strong> if a key is suspected compromised.</li>
          <li><strong>Verify webhook signatures</strong> before acting on any event.</li>
          <li><strong>Never log full API keys.</strong> Log only the key prefix (first 16 characters) for debugging.</li>
        </ul>
      </section>

      {/* 15. FAQ */}
      <section id="faq" style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", fontWeight: 700, margin: "0 0 14px" }}>Frequently Asked Questions</h2>
        <dl style={{ color: "var(--muted)", lineHeight: 1.8 }}>
          <dt style={{ fontWeight: 600, color: "var(--ink)", margin: "16px 0 6px" }}>Can I have multiple API keys?</dt>
          <dd style={{ margin: "0 0 12px" }}>Yes. Generate separate keys for different integrations (e.g. one for n8n, one for a custom script). Each key can have different scopes.</dd>
          <dt style={{ fontWeight: 600, color: "var(--ink)", margin: "16px 0 6px" }}>Can I approve my own products?</dt>
          <dd style={{ margin: "0 0 12px" }}>Yes. Products created via authenticated seller API keys are published immediately. Manual dashboard submissions require admin approval.</dd>
          <dt style={{ fontWeight: 600, color: "var(--ink)", margin: "16px 0 6px" }}>Can a seller key access another seller&apos;s data?</dt>
          <dd style={{ margin: "0 0 12px" }}>No. Every request is scoped to the key&apos;s seller. Cross-seller access is rejected at the database level.</dd>
          <dt style={{ fontWeight: 600, color: "var(--ink)", margin: "16px 0 6px" }}>What happens if I lose my key?</dt>
          <dd style={{ margin: "0 0 12px" }}>Plaintext keys are shown only at creation time. If lost, revoke the key and generate a new one.</dd>
          <dt style={{ fontWeight: 600, color: "var(--ink)", margin: "16px 0 6px" }}>Is there a native n8n/Make/Zapier app?</dt>
          <dd style={{ margin: "0 0 12px" }}>No. Use the HTTP Request (n8n), HTTP (Make), or Webhooks by Zapier modules with your seller API key.</dd>
          <dt style={{ fontWeight: 600, color: "var(--ink)", margin: "16px 0 6px" }}>Are webhooks retried on failure?</dt>
          <dd style={{ margin: "0 0 12px" }}>Yes, with exponential backoff up to 5 attempts. Failed deliveries are logged in the dashboard.</dd>
        </dl>
      </section>

      <div style={{ borderTop: "1px solid var(--line-soft)", marginTop: 64, paddingTop: 32, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
        <Link href="/seller" className="btn btn-outline btn-sm">Open Seller Dashboard</Link>
        <a href="mailto:support@ruphl.store" className="btn btn-outline btn-sm">Contact Support</a>
      </div>
    </main>
  );
}
