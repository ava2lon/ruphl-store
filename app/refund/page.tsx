import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Refund & Returns Policy",
  description: "How to return items, request refunds, and our 7-day return window for eligible products on RUPHL.",
  robots: "noindex, follow",
};

export default function RefundPolicy() {
  return (
    <main className="legal-page">
      <section className="legal-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Refund &amp; Returns Policy</span>
          </nav>
          <h1>Refund &amp; Returns Policy</h1>
          <p className="legal-meta">Last updated: 16 December 2026</p>
        </div>
      </section>

      <div className="wrap">
        <article className="legal-content">
          <section>
            <h2>1. Your Right to Return</h2>
            <p>Customers may return eligible items within <strong>7 calendar days</strong> of delivery for a full refund to the original payment method. This is in addition to your statutory rights under the Federal Competition and Consumer Protection Act (FCCPA) 2018.</p>
            <p>Returns must be initiated from your <Link href="/account">Account &rarr; Orders</Link> page. The seller has 48 hours to approve or contest the return request.</p>
          </section>

          <section>
            <h2>2. Eligibility Criteria</h2>
            <p>To qualify for a standard return, the item must:</p>
            <ul>
              <li>Be in original condition: unused, unwashed, unaltered, with all tags attached.</li>
              <li>Include all original accessories, packaging, manuals, and free gifts.</li>
              <li>Not be on the <a href="#non-returnable">non-returnable list</a> below.</li>
              <li>Be returned within 7 days of the delivery date (carrier timestamp).</li>
            </ul>
          </section>

          <section id="non-returnable">
            <h2>3. Non-Returnable Items</h2>
            <p>The following categories are not eligible for change-of-mind returns (unless defective or not as described):</p>
            <ul>
              <li><strong>Personalized or made-to-order items</strong> (engraved, custom-sized, configured).</li>
              <li><strong>Intimate apparel, swimwear, and cosmetics</strong> with broken hygiene seals.</li>
              <li><strong>Digital goods</strong> (software licenses, gift codes, downloadable content) once delivered.</li>
              <li><strong>Perishables</strong> (food, flowers, plants).</li>
              <li><strong>Opened media</strong> (books with broken seals, software with activated keys).</li>
              <li><strong>Health and medical devices</strong> once opened.</li>
              <li><strong>Clearance / final-sale items</strong> marked as such on the product page.</li>
            </ul>
            <p><strong>Defective or misdescribed items</strong> in these categories are still covered &mdash; see Section 6.</p>
          </section>

          <section>
            <h2>4. Return Process</h2>
            <ol>
              <li><strong>Initiate:</strong> Go to <Link href="/account">Account &rarr; Orders</Link>, select the order, click &ldquo;Request Return&rdquo;, choose the reason, and submit.</li>
              <li><strong>Seller review:</strong> Seller has 48 hours to approve. If uncontested, auto-approved.</li>
              <li><strong>Return label:</strong> Approved returns generate a prepaid return label (seller covers return shipping for defective/misdescribed items; customer covers for change-of-mind unless seller offers free returns).</li>
              <li><strong>Drop off:</strong> Package securely with the label. Drop at any authorized carrier point. Keep the receipt.</li>
              <li><strong>Inspection:</strong> Seller inspects within 3 business days of receipt.</li>
              <li><strong>Refund:</strong> Approved refunds process to original payment method within 5&ndash;10 business days (bank/card processor dependent).</li>
            </ol>
          </section>

          <section>
            <h2>5. Refund Methods and Timelines</h2>
            <table className="shipping-table">
              <thead>
                <tr><th>Payment Method</th><th>Refund Destination</th><th>Processing Time</th></tr>
              </thead>
              <tbody>
                <tr><td>Paystack (Card)</td><td>Original card</td><td>5&ndash;10 business days</td></tr>
                <tr><td>Flutterwave (Card)</td><td>Original card</td><td>5&ndash;10 business days</td></tr>
                <tr><td>Bank Transfer (Paystack)</td><td>Original bank account</td><td>1&ndash;3 business days</td></tr>
                <tr><td>Wallet / Loyalty Points</td><td>RUPHL account balance</td><td>Instant upon approval</td></tr>
              </tbody>
            </table>
            <p className="table-note">Refunds are issued in the same currency (NGN). Currency conversion fees (if any) are not refunded.</p>
          </section>

          <section>
            <h2>6. Defective, Damaged, or Not-as-Described Items</h2>
            <p>If an item arrives defective, damaged in transit, or materially different from the listing:</p>
            <ul>
              <li>Report within <strong>7 days</strong> of delivery with photos/video.</li>
              <li>RUPHL covers return shipping (prepaid label provided).</li>
              <li>Choose: full refund <strong>or</strong> replacement (subject to stock).</li>
              <li>No restocking fee. Refund includes original shipping cost.</li>
              <li>Seller must respond within 24 hours; unresolved cases escalate to RUPHL support.</li>
            </ul>
            <p>This applies to <em>all</em> items, including those in Section 3.</p>
          </section>

          <section>
            <h2>7. Partial Refunds</h2>
            <p>Partial refunds may apply when:</p>
            <ul>
              <li>Only some items in a multi-item order are returned.</li>
              <li>Returned item is missing accessories, has minor wear, or damaged packaging (up to 20% deduction).</li>
              <li>Customer and seller agree on a goodwill adjustment (e.g., keep item, partial refund).</li>
            </ul>
            <p>All partial refunds are documented with a reason code visible in your order history.</p>
          </section>

          <section>
            <h2>8. Order Cancellation</h2>
            <ul>
              <li><strong>Before payment:</strong> Cancel anytime &mdash; no charge.</li>
              <li><strong>After payment, before dispatch:</strong> Request cancellation from Order Details. Seller has 24 hours to confirm they haven&apos;t shipped. If already shipped, treat as a return.</li>
              <li><strong>After dispatch:</strong> Not cancellable. Refuse delivery or initiate a return upon receipt.</li>
            </ul>
          </section>

          <section>
            <h2>9. Seller-Initiated Cancellation</h2>
            <p>Sellers may request cancellation if:</p>
            <ul>
              <li>Stock error (item unavailable).</li>
              <li>Pricing error (obvious mistake).</li>
              <li>Buyer fails verification checks.</li>
            </ul>
            <p>RUPHL admin reviews and approves. Customer receives full refund automatically. No penalty to customer.</p>
          </section>

          <section>
            <h2>10. Refund Disputes</h2>
            <p>If a seller rejects a return you believe is valid:</p>
            <ol>
              <li>Open a dispute from the order page within 3 days of rejection.</li>
              <li>Provide evidence (photos, description, correspondence).</li>
              <li>RUPHL support mediates &mdash; decision within 5 business days.</li>
              <li>Appeal to admin within 48 hours if dissatisfied.</li>
            </ol>
            <p>Decisions are final and binding. Fraudulent disputes may result in account restrictions.</p>
          </section>

          <section>
            <h2>11. Loyalty Points and Promotions</h2>
            <ul>
              <li>Loyalty points earned on the order are deducted on refund.</li>
              <li>If points were already spent, the refund amount is reduced by the point value (₦1 = 1 point).</li>
              <li>Coupon discounts are not re-issued; the refund reflects the amount actually paid.</li>
              <li>Referral bonuses are clawed back if the referred order is refunded.</li>
            </ul>
          </section>

          <section>
            <h2>12. Commission Reversal (Sellers)</h2>
            <p>When a refund is completed, the Marketplace Commission on that transaction is reversed proportionally. Seller&apos;s available balance is adjusted accordingly. Commission reversals are visible in the Seller Dashboard &rarr; Payouts.</p>
          </section>

          <section>
            <h2>13. Exceptions and Limitations</h2>
            <ul>
              <li>RUPHL is not responsible for items lost in return transit without valid tracking.</li>
              <li>Returns initiated after 7 days are at the seller&apos;s discretion (not guaranteed).</li>
              <li>Items damaged by customer misuse, unauthorized repair, or missing serial numbers are not refundable.</li>
              <li>Bulk/business orders (10+ units) may have custom return terms agreed at purchase.</li>
            </ul>
          </section>

          <section>
            <h2>14. Statutory Rights</h2>
            <p>This policy does not limit your rights under the Federal Competition and Consumer Protection Act (FCCPA) 2018, including the right to reject goods that are not of merchantable quality, fit for purpose, or as described.</p>
          </section>

          <section>
            <h2>15. Contact</h2>
            <address>
              <p>Returns &amp; Refunds: <a href="mailto:returns@ruphl.store">returns@ruphl.store</a></p>
              <p>General Support: <a href="mailto:support@ruphl.store">support@ruphl.store</a></p>
              <p>Ruphl Ltd., 12B Admiralty Way, Lekki Phase 1, Lagos, Nigeria</p>
            </address>
          </section>
        </article>
      </div>
    </main>
  );
}
