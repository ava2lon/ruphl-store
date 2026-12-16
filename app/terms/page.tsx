import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Terms and conditions governing your use of the RUPHL marketplace.",
  robots: "noindex, follow",
};

export default function TermsOfUse() {
  return (
    <main className="legal-page">
      <section className="legal-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Terms of Use</span>
          </nav>
          <h1>Terms of Use</h1>
          <p className="legal-meta">Last updated: 16 December 2026</p>
        </div>
      </section>

      <div className="wrap">
        <article className="legal-content">
          <section>
            <h2>1. Agreement to Terms</h2>
            <p>By accessing or using the RUPHL marketplace (&ldquo;Platform&rdquo;), you agree to be bound by these Terms of Use (&ldquo;Terms&rdquo;) and our <Link href="/privacy">Privacy Policy</Link>. If you do not agree, you may not use the Platform.</p>
            <p>RUPHL may modify these Terms at any time. Material changes will be posted with a revised &ldquo;Last updated&rdquo; date and notified via email or platform banner. Continued use after changes constitutes acceptance.</p>
          </section>

          <section>
            <h2>2. Definitions</h2>
            <dl>
              <dt>&ldquo;RUPHL&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;</dt>
              <dd>Ruphl Ltd., operator of the Platform.</dd>
              <dt>&ldquo;Platform&rdquo;</dt>
              <dd>The website, mobile applications, APIs, and related services operated by RUPHL.</dd>
              <dt>&ldquo;Customer&rdquo;</dt>
              <dd>A registered user who browses, purchases, or intends to purchase products.</dd>
              <dt>&ldquo;Seller&rdquo;</dt>
              <dd>A registered user approved to list and sell products on the Platform.</dd>
              <dt>&ldquo;Product&rdquo;</dt>
              <dd>Any good or service listed for sale by a Seller.</dd>
              <dt>&ldquo;Order&rdquo;</dt>
              <dd>A Customer&apos;s confirmed purchase request, binding upon payment verification.</dd>
              <dt>&ldquo;Marketplace Commission&rdquo;</dt>
              <dd>The fee RUPHL retains from each completed transaction, as published in the Seller Agreement.</dd>
            </dl>
          </section>

          <section>
            <h2>3. Eligibility</h2>
            <p>You must be at least 16 years old and legally capable of entering contracts under Nigerian law. By registering, you represent that you meet these requirements. Accounts registered by businesses must be operated by authorized representatives.</p>
          </section>

          <section>
            <h2>4. Accounts and Registration</h2>
            <ul>
              <li>You are responsible for maintaining the confidentiality of your credentials and for all activity under your account.</li>
              <li>You must provide accurate, current, and complete information. Impersonation or use of false details is prohibited.</li>
              <li>One account per individual. Duplicate accounts may be merged or closed.</li>
              <li>Seller accounts require a separate application, identity verification, and approval by RUPHL.</li>
              <li>We may suspend or terminate accounts for breach of these Terms, fraud, or illegal activity.</li>
            </ul>
          </section>

          <section>
            <h2>5. Marketplace Model</h2>
            <p>RUPHL is a marketplace, not a retailer (except for RUPHL-branded products). Sellers are independent third parties. Contracts for sale are formed directly between Customer and Seller upon payment verification. RUPHL facilitates the transaction, provides payment processing, and enforces policies &mdash; but is not a party to the sale contract.</p>
          </section>

          <section>
            <h2>6. Purchasing and Orders</h2>
            <h3>6.1 Order Placement</h3>
            <ul>
              <li>Placing an order is an offer to buy. The contract is formed when payment is verified by our payment provider (Paystack or Flutterwave) and we confirm the order.</li>
              <li>Prices are in Nigerian Naira (NGN) and include applicable taxes unless stated otherwise.</li>
              <li>RUPHL reserves the right to refuse or cancel orders due to pricing errors, stock unavailability, suspected fraud, or policy violations.</li>
            </ul>

            <h3>6.2 Payment</h3>
            <ul>
              <li>Payments are processed securely by Paystack and Flutterwave. RUPHL never receives or stores full card details.</li>
              <li>Orders are held in <code>PENDING_PAYMENT</code> status until verification. Unpaid orders auto-expire after 30 minutes.</li>
              <li>Instalment plans are offered by payment providers; terms are between you and the provider.</li>
            </ul>

            <h3>6.3 Multi-Vendor Orders</h3>
            <p>A single checkout may contain products from multiple Sellers. Each Seller receives a separate fulfillment sub-order and manages their own dispatch. You will receive unified tracking at the parent order level.</p>
          </section>

          <section>
            <h2>7. Delivery and Risk</h2>
            <ul>
              <li>Delivery estimates begin once payment is verified and the Seller hands the parcel to the carrier.</li>
              <li>Free standard delivery on orders over ₦100,000 within Nigeria. Express and pickup options are shown at checkout.</li>
              <li>Risk passes to you upon delivery (or attempted delivery at the provided address).</li>
              <li>Sellers are responsible for packaging, labeling, and timely handover to the carrier.</li>
            </ul>
          </section>

          <section>
            <h2>8. Returns, Refunds, and Cancellations</h2>
            <p>See our <Link href="/refund">Refund Policy</Link> for full details. Summary:</p>
            <ul>
              <li>Eligible items may be returned within 7 days of delivery for a full refund (original condition, all accessories).</li>
              <li>Refunds are issued to the original payment method after the Seller receives and inspects the return.</li>
              <li>Customized, perishable, digital, and intimate items are non-returnable unless defective.</li>
              <li>Customers may cancel unshipped orders; shipped orders require a return.</li>
              <li>Sellers may request cancellation before dispatch (subject to admin approval).</li>
            </ul>
          </section>

          <section>
            <h2>9. Seller Obligations</h2>
            <ul>
              <li>List only genuine, legal products you have the right to sell.</li>
              <li>Maintain accurate inventory, pricing, and product information.</li>
              <li>Dispatch confirmed orders within the stated handling time.</li>
              <li>Provide valid tracking and respond to Customer inquiries within 24 hours.</li>
              <li>Comply with Nigerian consumer protection laws and all applicable regulations.</li>
              <li>Pay applicable Marketplace Commissions; commissions are deducted at settlement.</li>
            </ul>
            <p>Violations may result in listing removal, account suspension, or termination.</p>
          </section>

          <section>
            <h2>10. Prohibited Conduct</h2>
            <p>You may not:</p>
            <ul>
              <li>Use the Platform for illegal activities, fraud, or money laundering.</li>
              <li>List counterfeit, stolen, prohibited, or regulated goods without licenses.</li>
              <li>Manipulate reviews, ratings, search rankings, or sales metrics.</li>
              <li>Harvest data, scrape, or reverse-engineer the Platform.</li>
              <li>Interfere with security, introduce malware, or overload infrastructure.</li>
              <li>Impersonate RUPHL staff, other users, or brands.</li>
              <li>Divert transactions off-platform to avoid commissions.</li>
            </ul>
          </section>

          <section>
            <h2>11. Intellectual Property</h2>
            <ul>
              <li>RUPHL owns all Platform content, trademarks, design, and code (except user-generated content).</li>
              <li>By uploading content (images, descriptions, reviews), you grant RUPHL a worldwide, non-exclusive, royalty-free license to use, display, and distribute it in connection with the Platform.</li>
              <li>You represent you have rights to all content you upload.</li>
              <li>Report infringement to <a href="mailto:ip@ruphl.store">ip@ruphl.store</a> with details; we will respond per applicable law.</li>
            </ul>
          </section>

          <section>
            <h2>12. Disclaimers and Limitation of Liability</h2>
            <ul>
              <li>The Platform is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of any kind.</li>
              <li>RUPHL does not warrant uninterrupted, error-free, or secure access.</li>
              <li>To the maximum extent permitted by law, RUPHL is not liable for indirect, incidental, special, consequential, or punitive damages, or for lost profits, data, or goodwill.</li>
              <li>Our total liability for any claim shall not exceed the greater of (a) fees paid by you to RUPHL in the preceding 12 months, or (b) ₦50,000.</li>
            </ul>
          </section>

          <section>
            <h2>13. Indemnification</h2>
            <p>You agree to indemnify and hold harmless RUPHL, its officers, employees, and agents from any claims, damages, losses, or expenses (including legal fees) arising from your breach of these Terms, your use of the Platform, or your violation of any law or third-party rights.</p>
          </section>

          <section>
            <h2>14. Termination</h2>
            <p>We may suspend or terminate your access immediately, with or without notice, for breach of these Terms. Upon termination, your right to use the Platform ceases. Surviving provisions: 5, 8, 11, 12, 13, 15, 16.</p>
          </section>

          <section>
            <h2>15. Governing Law and Dispute Resolution</h2>
            <p>These Terms are governed by the laws of the Federal Republic of Nigeria. Disputes shall be resolved first through good-faith negotiation, then by binding arbitration in Lagos under the Arbitration and Mediation Act 2023, in English. Either party may seek injunctive relief in any competent court.</p>
          </section>

          <section>
            <h2>16. General</h2>
            <ul>
              <li><strong>Entire agreement:</strong> These Terms, the Privacy Policy, Refund Policy, and Seller Agreement constitute the entire agreement.</li>
              <li><strong>Severability:</strong> If any provision is unenforceable, the remainder remains in effect.</li>
              <li><strong>No waiver:</strong> Failure to enforce a right does not waive it.</li>
              <li><strong>Assignment:</strong> You may not assign these Terms. RUPHL may assign freely.</li>
              <li><strong>Notices:</strong> Electronic notices (email, in-app) satisfy legal requirements.</li>
            </ul>
          </section>

          <section>
            <h2>17. Contact</h2>
            <address>
              <p>Ruphl Ltd.</p>
              <p>12B Admiralty Way, Lekki Phase 1, Lagos, Nigeria</p>
              <p>Email: <a href="mailto:legal@ruphl.store">legal@ruphl.store</a></p>
            </address>
          </section>
        </article>
      </div>
    </main>
  );
}
