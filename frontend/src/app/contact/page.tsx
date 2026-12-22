import Link from "next/link";
import { MapPin, Instagram, MessageCircle, Sparkles, Clock } from "lucide-react";
import Navbar from "@/components/Navbar";
import { buildWhatsAppUrl } from "@/lib/api";

export const metadata = {
  title: "Contact & Custom Orders | Kee Crochet",
  description: "Contact Kee Crochet in Visakhapatnam, Andhra Pradesh via WhatsApp or Instagram @kee_crochet for handmade gifts and custom crochet orders.",
};

export default function ContactPage() {
  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <Navbar />
      <main className="max-w-4xl mx-auto w-full px-6 py-12 space-y-8 flex-1">
        <div className="text-center space-y-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground">Contact &amp; Custom Orders</h1>
          <p className="text-sm text-foreground/70 max-w-xl mx-auto">
            Handcrafted with love in <strong>Visakhapatnam, Andhra Pradesh</strong> — shipping across all PIN codes in India.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-secondary/40 shadow-sm space-y-4">
            <h2 className="font-extrabold text-base text-foreground">Reach Us Directly</h2>
            <div className="space-y-3 text-sm text-foreground/80">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <span>Visakhapatnam, Andhra Pradesh, India</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Instagram className="w-4 h-4 text-primary flex-shrink-0" />
                <a href="https://instagram.com/kee_crochet" target="_blank" rel="noopener noreferrer" className="font-bold text-primary hover:underline">
                  @kee_crochet
                </a>
              </p>
              <p className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-primary flex-shrink-0" />
                <span>Mon–Sat, 9:00 AM – 7:00 PM IST</span>
              </p>
            </div>

            <a
              href={buildWhatsAppUrl("Hi Kee Crochet! I'd like to ask about a product or custom crochet order.")}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-emerald-600 text-white hover:bg-emerald-700 py-3 rounded-full font-bold text-sm transition flex items-center justify-center gap-2 shadow-sm"
            >
              <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
            </a>
          </div>

          <div className="bg-primary/5 p-6 rounded-2xl border border-primary/20 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <h2 className="font-extrabold text-base text-foreground flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" /> Custom Commissions
              </h2>
              <p className="text-sm text-foreground/75 leading-relaxed">
                Want a custom flower bouquet, personalized name keychain, crochet bag, top, or curated gift box? Upload a reference photo and pick your yarn colors — we craft it in 4–7 working days.
              </p>
            </div>
            <Link
              href="/dashboard?tab=custom"
              className="w-full bg-primary text-white hover:bg-primary/95 py-3 rounded-full font-bold text-sm text-center transition shadow-sm"
            >
              Submit Custom Design Request
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
