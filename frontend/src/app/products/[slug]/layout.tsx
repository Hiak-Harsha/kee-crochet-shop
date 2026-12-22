import type { Metadata } from "next";

const API_BASE = (() => {
  let raw = process.env.NEXT_PUBLIC_API_URL || "https://kee-crochet-api.onrender.com/api";
  if (raw.endsWith("/")) raw = raw.slice(0, -1);
  if (!raw.endsWith("/api")) raw = `${raw}/api`;
  return raw;
})();

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const res = await fetch(`${API_BASE}/products/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) {
      return { title: "Handcrafted Creation | Kee Crochet" };
    }
    const product = await res.json();
    const title = `${product.title} — ₹${product.price} | Kee Crochet`;
    const description =
      (product.description || "").slice(0, 155) ||
      "Handcrafted crochet creation made with soft milk cotton yarn by Kee Crochet.";
    const image =
      Array.isArray(product.images) && product.images[0]
        ? product.images[0]
        : "/images/hero.jpg";

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        images: [{ url: image }],
        type: "website",
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [image],
      },
    };
  } catch {
    return {
      title: "Handcrafted Creation | Kee Crochet",
      description: "Shop handmade crochet bouquets, plushies, and keychains from Kee Crochet.",
    };
  }
}

export default function ProductSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
