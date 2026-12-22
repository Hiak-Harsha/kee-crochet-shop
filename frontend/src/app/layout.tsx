import Link from "next/link";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import WhatsAppButton from "@/components/WhatsAppButton";
import { buildWhatsAppUrl } from "@/lib/api";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://kee-crochet-shop.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Kee Crochet | Handcrafted Yarn Bouquets, Plushies & Accessories",
  description: "Premium milk cotton crochet gifts, everlasting tulip bouquets, cozy plushies, and custom keychains handcrafted with love. Order custom designs direct from Instagram @kee_crochet.",
  icons: {
    icon: "/images/logo.jpg",
    apple: "/images/logo.jpg",
  },
  openGraph: {
    title: "Kee Crochet | Handcrafted Yarn Bouquets, Plushies & Accessories",
    description: "Shop cozy handmade crochet bouquets, plushies, and keychains with Cash on Delivery & Razorpay.",
    images: [{ url: "/images/logo.jpg" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <footer className="border-t border-secondary/40 bg-white/70 mt-auto py-8 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-foreground/65">
            <p className="font-semibold text-foreground/80">
              © {new Date().getFullYear()} Kee Crochet — Handcrafted with love in India
            </p>
            <div className="flex flex-wrap items-center justify-center gap-5 font-medium">
              <Link href="/contact" className="hover:text-primary transition">Contact</Link>
              <Link href="/shipping" className="hover:text-primary transition">Shipping Policy</Link>
              <Link href="/returns" className="hover:text-primary transition">Returns &amp; Refunds</Link>
              <Link href="/privacy-policy" className="hover:text-primary transition">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-primary transition">Terms</Link>
              <a
                href={buildWhatsAppUrl("Hi Kee Crochet! I'd like to enquire about a handmade order.")}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 font-bold hover:underline transition"
              >
                WhatsApp
              </a>
              <a href="https://instagram.com/kee_crochet" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition">
                @kee_crochet
              </a>
            </div>
          </div>
        </footer>
        <WhatsAppButton />
      </body>
    </html>
  );
}
