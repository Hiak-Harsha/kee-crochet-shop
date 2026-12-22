"use client";

import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/api";

export default function WhatsAppButton() {
  const pathname = usePathname();

  // Hide on admin console so it never overlaps management controls
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const href = buildWhatsAppUrl(
    "Hi Kee Crochet! I'm browsing your store and have a question about your handmade crochet items."
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Kee Crochet on WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3 rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105 font-bold text-xs sm:text-sm"
    >
      <MessageCircle className="w-5 h-5" />
      <span className="hidden sm:inline">WhatsApp Us</span>
    </a>
  );
}
