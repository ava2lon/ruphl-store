import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://ruphl-store.vercel.app"),
  title: "Ruphl — Better choices. Greater value.",
  description: "A considered way to shop. Discover everyday essentials and thoughtful finds at Ruphl.",
  applicationName: "Ruphl",
  openGraph: { title: "Ruphl — Better choices. Greater value.", description: "A considered way to shop.", type: "website" }
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f7f7f5" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
