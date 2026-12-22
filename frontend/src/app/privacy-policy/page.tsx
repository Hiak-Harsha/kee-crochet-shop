import Navbar from "@/components/Navbar";

export const metadata = {
  title: "Privacy Policy | Kee Crochet",
  description: "How Kee Crochet collects, protects, and uses customer information.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Navbar />
      <main className="max-w-3xl mx-auto w-full px-6 py-12 space-y-6 flex-1">
        <h1 className="text-3xl font-extrabold text-foreground">Privacy Policy</h1>
        <p className="text-sm text-foreground/70">Last updated: December 2026</p>

        <section className="bg-white p-6 rounded-2xl border border-secondary/40 space-y-4 text-sm text-foreground/85 leading-relaxed">
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">1. Information We Collect</h2>
            <p>We collect only the information needed to fulfill your orders: name, email address, phone number, shipping address, and optional custom-order reference photos or gift notes.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">2. Payment Security</h2>
            <p>Online payments are processed securely by <strong>Razorpay</strong>. Kee Crochet never stores your card number, CVV, or UPI PIN on its servers.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">3. Data Sharing</h2>
            <p>We never sell your personal data. Essential shipping details are shared only with our courier partners to deliver your order, and email addresses are used strictly for order updates and OTP verification.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-foreground mb-1">4. Contact</h2>
            <p>To request account or data deletion, email <strong>support@keecrochet.com</strong>.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
