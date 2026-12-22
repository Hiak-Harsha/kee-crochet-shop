import Navbar from "@/components/Navbar";

export const metadata = {
  title: "Returns & Refunds Policy | Kee Crochet",
  description: "Returns, damaged-item exchange, cancellation, and refund policy for Kee Crochet.",
};

export default function ReturnsPolicyPage() {
  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Navbar />
      <main className="max-w-3xl mx-auto w-full px-6 py-12 space-y-6 flex-1">
        <h1 className="text-3xl font-extrabold text-foreground">Returns, Cancellations &amp; Refunds</h1>
        <p className="text-sm text-foreground/70">Last updated: December 2026</p>

        <section className="bg-white p-6 rounded-2xl border border-secondary/40 space-y-4 text-sm text-foreground/85 leading-relaxed">
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">1. Handcrafted Returns &amp; Exchanges</h2>
            <p>Because every Kee Crochet item is handmade to order, returns or exchanges are accepted within <strong>7 days of delivery</strong> only if the item arrives damaged, defective, or incorrect. Please include clear unboxing photos when reaching out.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">2. Order Cancellations</h2>
            <p>Orders in <em>pending payment</em> or <em>processing</em> status may be cancelled directly from your account dashboard before packing begins. Shipped orders cannot be cancelled.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">3. Refunds</h2>
            <p>Once a return or cancellation is approved, refunds are initiated to the original payment method (Razorpay / UPI / Card) within <strong>5–7 business days</strong>.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">4. Support</h2>
            <p>Need help with an order? Email <strong>support@keecrochet.com</strong> or message us on Instagram at <strong>@kee_crochet</strong>.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
