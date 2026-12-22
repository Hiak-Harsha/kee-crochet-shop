import Navbar from "@/components/Navbar";

export const metadata = {
  title: "Terms of Service | Kee Crochet",
  description: "Terms and conditions for shopping with Kee Crochet.",
};

export default function TermsPage() {
  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Navbar />
      <main className="max-w-3xl mx-auto w-full px-6 py-12 space-y-6 flex-1">
        <h1 className="text-3xl font-extrabold text-foreground">Terms of Service</h1>
        <p className="text-sm text-foreground/70">Last updated: December 2026</p>

        <section className="bg-white p-6 rounded-2xl border border-secondary/40 space-y-4 text-sm text-foreground/85 leading-relaxed">
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">1. Handcrafted Variations</h2>
            <p>Each piece is individually hand-crocheted. Minor variations in stitch tension, size, or yarn dye lot are natural hallmarks of authentic handmade craft.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">2. Pricing &amp; Availability</h2>
            <p>All prices are listed in Indian Rupees (INR) inclusive of applicable taxes. Inventory is reserved only when an order is placed at checkout.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">3. Cash on Delivery (COD)</h2>
            <p>COD orders are subject to confirmation via phone/WhatsApp if needed. Repeated refusal of COD parcels may restrict future COD eligibility.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">4. Custom Commissions</h2>
            <p>Custom crochet requests are crafted strictly to the agreed palette and design notes. Please allow 4–7 working days before shipment.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
