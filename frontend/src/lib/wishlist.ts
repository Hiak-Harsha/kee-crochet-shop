// Lightweight client-side wishlist persisted in localStorage

const STORAGE_KEY = "kc_wishlist";

export interface WishlistItem {
  id: string;
  slug: string;
  title: string;
  price: number;
  image?: string;
}

export function getWishlist(): WishlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function isWishlisted(productId: string): boolean {
  return getWishlist().some((item) => item.id === productId);
}

export function toggleWishlist(item: WishlistItem): boolean {
  if (typeof window === "undefined") return false;
  const list = getWishlist();
  const exists = list.some((i) => i.id === item.id);
  const next = exists ? list.filter((i) => i.id !== item.id) : [item, ...list];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("wishlist-updated"));
  return !exists;
}
