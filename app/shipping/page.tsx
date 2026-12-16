import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Shipping Policy",
  description: "Delivery options, timelines, costs, and tracking for RUPHL orders within Nigeria.",
  robots: "noindex, follow",
};

export default function ShippingPolicy() {
  return (
    <main className="legal-page">
      <section className="legal-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Shipping Policy</span>
          </nav>
          <h1>Shipping Policy</h1>
          <p className="legal-meta">Last updated: 16 December 2026</p>
        </div>
      </section>

      <div className="wrap">
        <article className="legal-content">
          <section>
            <h2>1. Overview</h2>
            <p>RUPHL connects you with approved sellers across Nigeria. Each seller fulfills their own orders from their location. We provide unified checkout, payment verification, and tracking &mdash; but physical dispatch is handled by the individual seller using their chosen carrier.</p>
          </section>

          <section>
            <h2>2. Delivery Coverage</h2>
            <ul>
              <li><strong>Nigeria nationwide:</strong> All 36 states and the Federal Capital Territory.</li>
              <li><strong>International:</strong> Not currently supported. Contact <a href="mailto:support@ruphl.store">support@ruphl.store</a> for exceptional cases.</li>
              <li>Remote or restricted areas may incur surcharges or longer timelines &mdash; shown at checkout.</li>
            </ul>
          </section>

          <section>
            <h2>3. Shipping Methods and Timelines</h2>
            <table className="shipping-table">
              <thead>
                <tr><th>Method</th><th>Estimated Transit</th><th>Availability</th><th>Cost</th></tr>
              </thead>
              <tbody>
                <tr><td>Standard</td><td>3&ndash;7 business days</td><td>All served locations</td><td>₦1,500&ndash;₦3,500 (free over ₦100,000)</td></tr>
                <tr><td>Express</td><td>1&ndash;3 business days</td><td>Major cities (Lagos, Abuja, Port Harcourt, Kano, Ibadan, Kaduna, Benin City)</td><td>₦3,500&ndash;₦7,000</td></tr>
                <tr><td>Same-Day (Lagos only)</td><td>Same day if ordered before 12:00 WAT</td><td>Lagos mainland &amp; island</td><td>₦5,000&ndash;₦10,000</td></tr>
                <tr><td>Pickup Point</td><td>2&ndash;5 business days</td><td>Partner locations in major cities</td><td>Free</td></tr>
              </tbody>
            </table>
            <p className="table-note">Estimates are business days (Mon&ndash;Fri, excluding public holidays) from carrier handover. Sellers typically hand over within 24 hours of payment verification during business hours.</p>
          </section>

          <section>
            <h2>4. Shipping Costs</h2>
            <ul>
              <li>Costs are calculated per seller sub-order (each seller ships their own items).</li>
              <li>Free standard delivery applies when a single seller&apos;s sub-order exceeds ₦100,000.</li>
              <li>Exact fees are shown at checkout before payment.</li>
              <li>Oversized or fragile items may attract a handling surcharge (disclosed on the product page).</li>
            </ul>
          </section>

          <section>
            <h2>5. Order Processing</h2>
            <ol>
              <li><strong>Payment verified:</strong> Order moves to <code>PAID</code>.</li>
              <li><strong>Seller notified:</strong> Each seller receives their sub-order.</li>
              <li><strong>Processing:</strong> Seller prepares, packages, and labels (target: within 24 hours).</li>
              <li><strong>Carrier handover:</strong> Seller books pickup or drops off; tracking number generated.</li>
              <li><strong>Shipped:</strong> Status updates to <code>SHIPPED</code>; tracking link emailed and shown in your account.</li>
            </ol>
          </section>

          <section>
            <h2>6. Tracking and Delivery</h2>
            <ul>
              <li>Track via your <Link href="/account">Account &rarr; Orders</Link> or the carrier&apos;s website.</li>
              <li>Delivery requires a signature or OTP verification for high-value items (₦50,000+).</li>
              <li>If no one is available, the carrier will attempt re-delivery (usually next business day) or leave at a pickup point.</li>
              <li>After 3 failed attempts, the parcel may be returned to the seller (return shipping may be charged).</li>
            </ul>
          </section>

          <section>
            <h2>7. Address Accuracy</h2>
            <p>You are responsible for providing a complete, accurate delivery address (including landmark, phone number, and recipient name). RUPHL and sellers are not liable for delays or misdelivery caused by incorrect addresses. Address changes after dispatch are not guaranteed and may incur a rerouting fee.</p>
          </section>

          <section>
            <h2>8. Lost, Damaged, or Delayed Shipments</h2>
            <ul>
              <li><strong>Damaged on arrival:</strong> Refuse delivery or accept and document with photos within 24 hours. Contact support with order number and images &mdash; we&apos;ll coordinate a replacement or refund with the seller.</li>
              <li><strong>Lost in transit:</strong> If tracking shows no movement for 10+ business days (standard) or 5+ (express), contact support. We&apos;ll investigate with the carrier and seller.</li>
              <li><strong>Delays:</strong> Weather, holidays, carrier capacity, or security restrictions may cause delays. We communicate proactively where possible.</li>
            </ul>
          </section>

          <section>
            <h2>9. Multi-Vendor Orders</h2>
            <p>Orders containing items from multiple sellers split into separate sub-orders, each with its own tracking. You may receive multiple parcels on different dates. The parent order shows an aggregated view.</p>
          </section>

          <section>
            <h2>10. Pickup Points</h2>
            <ul>
              <li>Available at partner locations (shown at checkout).</li>
              <li>You&apos;ll receive a notification when ready for collection (bring ID and order number).</li>
              <li>Parcels are held for 7 days, then returned to sender.</li>
            </ul>
          </section>

          <section>
            <h2>11. Shipping Restrictions</h2>
            <p>Certain products cannot be shipped to all locations due to regulations, carrier policies, or safety:</p>
            <ul>
              <li>Lithium batteries (loose or high-capacity) &mdash; may require ground-only transport.</li>
              <li>Flammable, pressurized, or hazardous materials.</li>
              <li>Age-restricted items (verified on delivery).</li>
              <li>Items prohibited by Nigerian customs or state regulations.</li>
            </ul>
            <p>Restrictions are indicated on the product page and at checkout.</p>
          </section>

          <section>
            <h2>12. Seller Shipping Obligations</h2>
            <ul>
              <li>Use trackable, insured carriers for items over ₦20,000.</li>
              <li>Provide tracking within 24 hours of carrier handover.</li>
              <li>Package securely to prevent damage.</li>
              <li>Honor the handling time displayed on their storefront.</li>
              <li>Non-compliance may result in order cancellation, commission reversal, or account suspension.</li>
            </ul>
          </section>

          <section>
            <h2>13. Changes and Disputes</h2>
            <p>We may update shipping options, carriers, or fees. Changes apply to orders placed after the update. Shipping disputes are handled per our <Link href="/refund">Refund Policy</Link> and <Link href="/terms">Terms of Use</Link>.</p>
          </section>

          <section>
            <h2>14. Contact</h2>
            <address>
              <p>Shipping inquiries: <a href="mailto:shipping@ruphl.store">shipping@ruphl.store</a></p>
              <p>General support: <a href="mailto:support@ruphl.store">support@ruphl.store</a></p>
              <p>Ruphl Ltd., 12B Admiralty Way, Lekki Phase 1, Lagos, Nigeria</p>
            </address>
          </section>
        </article>
      </div>
    </main>
  );
}
