import type { Metadata, Viewport } from "next";
import "./globals.css";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import { StoreProvider } from "@/components/StoreContext";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://ruphl-store.vercel.app"),
  title: { default: "RUPHL — Better choices. Greater value.", template: "%s — RUPHL" },
  description: "Shop premium phones, computers, audio, wearables and home essentials at RUPHL — Nigeria's considered marketplace with secure Paystack and Flutterwave checkout.",
  applicationName: "RUPHL",
  openGraph: { title: "RUPHL — Better choices. Greater value.", description: "A considered marketplace for premium tech and everyday essentials.", type: "website", siteName: "RUPHL" },
  twitter: { card: "summary_large_image", title: "RUPHL", description: "Better choices. Greater value." },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fbfbfd" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en"><body>
      <StoreProvider>
        <div className="promo-bar">Get free delivery on orders over ₦100,000. <Link href="/store?filter=deals">Shop deals &gt;</Link></div>
        <Nav />
        {children}
        <Footer />
        <CartDrawer />
      </StoreProvider>
    </body></html>
  );
}
