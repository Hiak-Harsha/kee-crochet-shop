import Link from "next/link";
import Navbar from "@/components/Navbar";

export const metadata = {
  title: "Shipping Policy | Kee Crochet",
  description: "Shipping rates, dispatch timelines, and delivery details across India for Kee Crochet orders.",
};

export default function ShippingPolicyPage() {
  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Navbar />
      <main className="max-w-3xl mx-auto w-full px-6 py-12 space-y-6 flex-1">
        <h1 className="text-3xl font-extrabold text-foreground">Shipping &amp; Delivery Policy</h1>
        <p className="text-sm text-foreground/70">Last updated: December 2026</p>

        <section className="bg-white p-6 rounded-2xl border border-secondary/40 space-y-4 text-sm text-foreground/85 leading-relaxed">
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">1. Shipping Rates</h2>
            <p>Standard shipping across India is <strong>₹60</strong> for orders below ₹999, and <strong>FREE</strong> on orders of <strong>₹999 or more</strong>.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">2. Processing &amp; Crafting Time</h2>
            <p>In-stock handmade items are packed and dispatched within <strong>1–2 business days</strong>. Custom/bespoke crochet commissions require <strong>4–7 working days</strong> to hand-stitch before dispatch.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">3. Delivery Timeline</h2>
            <p>Once shipped, orders typically arrive within <strong>3–5 business days</strong> via our courier partners depending on your PIN code.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">4. Order Tracking</h2>
            <p>As soon as your parcel is dispatched, you will receive a tracking number and link via email and inside your <Link href="/dashboard?tab=orders" className="text-primary font-bold underline">My Orders</Link> dashboard.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
