import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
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
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
