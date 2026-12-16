import Link from "next/link";
export default function Footer() {
  return (
    <footer className="site">
      <div className="foot-notes">
        <p>1. Monthly pricing in Nigerian naira (NGN). Payment plans shown are estimates based on the product price over 12 months; final terms are confirmed at checkout by your payment provider.</p>
        <p>2. Free delivery on orders over ₦100,000 within Nigeria. Delivery estimates begin once payment is verified and the container handed to the carrier. Express and pickup options are shown at checkout.</p>
        <p>3. RUPHL is an independent marketplace. Product photography is illustrative. Prices, availability and seller offers may change. Paystack and Flutterwave process all card payments securely — RUPHL never stores card numbers.</p>
      </div>
      <div className="foot-cols">
        <div><h5>Shop and Learn</h5><Link href="/store">Store</Link><Link href="/store?filter=new">New Arrivals</Link><Link href="/store?filter=featured">Featured</Link><Link href="/store?filter=deals">Deals</Link><Link href="/wishlist">Wishlist</Link><Link href="/bag">Shopping Bag</Link></div>
        <div><h5>Categories</h5><Link href="/store?category=phones">Phones &amp; Tablets</Link><Link href="/store?category=computers">Computers</Link><Link href="/store?category=audio">Audio</Link><Link href="/store?category=wearables">Wearables</Link><Link href="/store?category=home">Home &amp; Living</Link><Link href="/store?category=gaming">Gaming</Link></div>
        <div><h5>Ruphl Store</h5><Link href="/account">Your Account</Link><Link href="/account">Order Status</Link><Link href="/auth/login">Sign In</Link><Link href="/auth/register">Create Account</Link></div>
        <div><h5>For Business</h5><Link href="/auth/register?role=seller">Become a Seller</Link><Link href="/seller">Seller Dashboard</Link><Link href="/developers">Developer &amp; API Docs</Link><Link href="/admin">Marketplace Admin</Link></div>
        <div><h5>About Ruphl</h5><Link href="/#story">Our Story</Link><a href="mailto:support@ruphl.store">Contact Support</a><Link href="/#help">Help Shopping</Link></div>
      </div>
      <div className="foot-bar"><span>More ways to shop: <Link href="/store">Find a product</Link> or <a href="mailto:support@ruphl.store">contact us</a>.</span><span>Copyright © 2026 Ruphl Ltd. All rights reserved.</span><span>Nigeria</span></div>
      <div className="foot-legal"><nav aria-label="Legal"><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Use</Link><Link href="/refund">Refund Policy</Link><Link href="/shipping">Shipping Policy</Link><Link href="/sitemap.xml">Site Map</Link></nav><span>Nigeria</span></div>
    </footer>
  );
}
