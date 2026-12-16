import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How RUPHL collects, uses, and protects your personal information.",
  robots: "noindex, follow",
};

export default function PrivacyPolicy() {
  return (
    <main className="legal-page">
      <section className="legal-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Privacy Policy</span>
          </nav>
          <h1>Privacy Policy</h1>
          <p className="legal-meta">Last updated: 16 December 2026</p>
        </div>
      </section>

      <div className="wrap">
        <article className="legal-content">
          <section>
            <h2>1. Introduction</h2>
            <p>RUPHL (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;) operates <Link href="/">ruphl-store.vercel.app</Link>, a multi-vendor marketplace for premium technology and everyday essentials. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our platform, create an account, place an order, or interact with our services.</p>
            <p>By using RUPHL, you agree to the collection and use of information in accordance with this policy. If you do not agree, please do not use our services.</p>
          </section>

          <section>
            <h2>2. Information We Collect</h2>
            <h3>2.1 Information You Provide Directly</h3>
            <ul>
              <li><strong>Account information:</strong> name, email address, phone number, password (securely hashed), and profile preferences.</li>
              <li><strong>Address information:</strong> shipping and billing addresses you save to your account.</li>
              <li><strong>Payment information:</strong> we do not collect or store full card numbers. Payments are processed by Paystack and Flutterwave; we receive only tokenized references and verification results.</li>
              <li><strong>Seller information:</strong> business name, registration documents, bank account details (encrypted), and tax identification for seller onboarding and payouts.</li>
              <li><strong>Communications:</strong> messages you send to support, reviews you submit, and correspondence with sellers.</li>
            </ul>

            <h3>2.2 Information Collected Automatically</h3>
            <ul>
              <li><strong>Usage data:</strong> pages visited, products viewed, search queries, time spent, and interaction events (add-to-cart, checkout steps).</li>
              <li><strong>Device and browser data:</strong> IP address, browser type, operating system, device identifiers, and referring URLs.</li>
              <li><strong>Cookies and similar technologies:</strong> essential session cookies, CSRF tokens, and analytics cookies (with consent where required).</li>
            </ul>

            <h3>2.3 Information from Third Parties</h3>
            <ul>
              <li>Payment providers (Paystack, Flutterwave) for transaction status and verification.</li>
              <li>Shipping carriers for tracking updates.</li>
              <li>Email service (Resend) for delivery and engagement metrics.</li>
            </ul>
          </section>

          <section>
            <h2>3. How We Use Your Information</h2>
            <ul>
              <li><strong>Provide and improve the marketplace:</strong> process orders, manage accounts, enable seller tools, and personalize product discovery.</li>
              <li><strong>Payments and fraud prevention:</strong> verify transactions, detect suspicious activity, and comply with anti-money-laundering obligations.</li>
              <li><strong>Communications:</strong> send order confirmations, shipping updates, security alerts, and (with consent) promotional emails.</li>
              <li><strong>Legal compliance:</strong> respond to lawful requests, enforce our Terms, and meet tax and regulatory requirements in Nigeria.</li>
              <li><strong>Analytics and optimization:</strong> understand usage patterns, improve search relevance, and measure campaign performance.</li>
            </ul>
          </section>

          <section>
            <h2>4. Sharing and Disclosure</h2>
            <p>We do not sell your personal information. We share data only as follows:</p>
            <ul>
              <li><strong>With sellers:</strong> order details necessary for fulfillment (name, shipping address, phone, items purchased). Sellers may not use this data for marketing without your consent.</li>
              <li><strong>With service providers:</strong> payment processors, email delivery, hosting, analytics, and fraud detection &mdash; under strict data processing agreements.</li>
              <li><strong>For legal reasons:</strong> to comply with applicable law, court orders, or government requests; to protect our rights, privacy, safety, or property; and to enforce our agreements.</li>
              <li><strong>Business transfers:</strong> in connection with a merger, acquisition, or sale of assets, with notice and continued privacy protection.</li>
            </ul>
          </section>

          <section>
            <h2>5. Data Retention</h2>
            <ul>
              <li>Account data: retained while your account is active, then purged within 90 days of deletion request (except where legal obligations require longer retention).</li>
              <li>Order and transaction records: retained for 7 years for tax and regulatory compliance in Nigeria.</li>
              <li>Analytics and event data: aggregated or anonymized after 24 months.</li>
              <li>Marketing consent records: retained until you withdraw consent.</li>
            </ul>
          </section>

          <section>
            <h2>6. Your Rights (Nigeria Data Protection Act)</h2>
            <p>You have the right to:</p>
            <ul>
              <li>Access the personal data we hold about you.</li>
              <li>Rectify inaccurate or incomplete data.</li>
              <li>Request erasure (&ldquo;right to be forgotten&rdquo;) where processing is no longer necessary.</li>
              <li>Restrict or object to processing, including for direct marketing.</li>
              <li>Data portability &mdash; receive your data in a structured, commonly used format.</li>
              <li>Withdraw consent at any time (e.g., unsubscribe from marketing emails).</li>
              <li>Lodge a complaint with the Nigeria Data Protection Commission (NDPC).</li>
            </ul>
            <p>To exercise these rights, email <a href="mailto:privacy@ruphl.store">privacy@ruphl.store</a> or use the account settings page.</p>
          </section>

          <section>
            <h2>7. Security</h2>
            <ul>
              <li>All traffic is encrypted via TLS 1.2+.</li>
              <li>Passwords are hashed with scrypt (N=32768, r=8, p=1) &mdash; never stored in plaintext.</li>
              <li>Session tokens are HMAC-signed, httpOnly, Secure, SameSite=Lax cookies with short expiry and rotation.</li>
              <li>Seller bank details are encrypted at rest (AES-256-GCM) and only last-4 digits are ever displayed.</li>
              <li>Role-based access control (RBAC) and Supabase Row Level Security isolate customer, seller, and admin data.</li>
              <li>Regular dependency scanning, automated security headers, and CSP policies.</li>
            </ul>
          </section>

          <section>
            <h2>8. International Transfers</h2>
            <p>Our primary infrastructure is hosted in the European Union (Vercel, Supabase). Where data leaves Nigeria, we rely on adequacy decisions, standard contractual clauses, or your explicit consent. Payment data processed by Paystack and Flutterwave remains within their certified infrastructure.</p>
          </section>

          <section>
            <h2>9. Children&apos;s Privacy</h2>
            <p>RUPHL is not directed to individuals under 16. We do not knowingly collect personal information from children. If you believe a child has provided us data, contact us and we will delete it promptly.</p>
          </section>

          <section>
            <h2>10. Changes to This Policy</h2>
            <p>We may update this Privacy Policy to reflect changes in our practices or legal requirements. Material changes will be announced via email and a prominent notice on the platform. The &ldquo;Last updated&rdquo; date at the top indicates the latest revision.</p>
          </section>

          <section>
            <h2>11. Contact Us</h2>
            <p>Questions or concerns about this policy or your data? Contact our Data Protection Officer:</p>
            <address>
              <p>Email: <a href="mailto:privacy@ruphl.store">privacy@ruphl.store</a></p>
              <p>Postal: Ruphl Ltd., 12B Admiralty Way, Lekki Phase 1, Lagos, Nigeria</p>
            </address>
          </section>
        </article>
      </div>
    </main>
  );
}
