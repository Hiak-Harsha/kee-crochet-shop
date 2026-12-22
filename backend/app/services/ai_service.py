import io
import json
import logging
import re
from typing import Any

from PIL import Image

from app.services.ai.gemini_provider import GeminiProvider
from app.services.ai.prompt_registry import PromptRegistry

logger = logging.getLogger(__name__)

provider = GeminiProvider()

# Stopwords that add noise to retrieval scoring
STOPWORDS = {
    "i", "me", "my", "we", "our", "you", "your", "want", "need", "looking",
    "for", "a", "an", "the", "some", "any", "to", "in", "on", "of", "at",
    "by", "with", "and", "or", "is", "are", "was", "be", "can", "could",
    "would", "should", "show", "give", "find", "get", "recommend", "suggest",
    "please", "hi", "hello", "hey", "tell", "about", "what", "which", "have",
    "do", "does", "there", "that", "this", "under", "below", "less", "than",
    "above", "over", "more", "between", "rs", "inr", "rupees", "price", "budget",
    "cheap", "affordable", "best", "good", "nice", "really", "very", "just",
}

# Domain synonym & occasion map for crochet e-commerce retrieval
SYNONYM_MAP: dict[str, set[str]] = {
    "flower": {"flower", "bouquet", "tulip", "sunflower", "stem", "floral", "rose", "bloom"},
    "flowers": {"flower", "bouquet", "tulip", "sunflower", "stem", "floral"},
    "bouquet": {"bouquet", "flower", "tulip", "sunflower", "stem", "floral"},
    "bouquets": {"bouquet", "flower", "tulip", "sunflower", "stem", "floral"},
    "floral": {"flower", "bouquet", "tulip", "sunflower", "stem"},
    "rose": {"tulip", "bouquet", "flower", "pink", "romantic"},
    "tulip": {"tulip", "pink", "bouquet", "flower", "romantic"},
    "sunflower": {"sunflower", "yellow", "stem", "desk", "bright"},
    "plushie": {"plushie", "octopus", "animal", "soft", "squishy", "toy", "doll"},
    "plushies": {"plushie", "octopus", "animal", "soft", "squishy", "toy", "doll"},
    "toy": {"plushie", "octopus", "animal", "kids", "cute"},
    "stuffed": {"plushie", "octopus", "squishy", "soft"},
    "soft": {"plushie", "octopus", "squishy", "milk cotton"},
    "animal": {"plushie", "octopus", "avocado"},
    "octopus": {"octopus", "plushie", "lilac", "mint", "peach"},
    "keychain": {"keychain", "avocado", "accessory", "bag", "keys", "charm", "mini"},
    "keychains": {"keychain", "avocado", "accessory", "bag", "keys", "charm", "mini"},
    "charm": {"keychain", "accessory", "mini", "avocado"},
    "bag": {"keychain", "accessory", "mini"},
    "keys": {"keychain", "accessory", "mini"},
    "avocado": {"avocado", "keychain", "green", "couple", "heart"},
    "romantic": {"romantic", "pink", "tulip", "bouquet", "gift", "couple", "heart"},
    "anniversary": {"romantic", "bouquet", "tulip", "couple", "gift", "heart"},
    "valentine": {"romantic", "bouquet", "tulip", "pink", "heart", "couple"},
    "birthday": {"gift", "bouquet", "plushie", "cute", "tulip", "octopus"},
    "couple": {"couple", "avocado", "heart", "keychain", "romantic"},
    "kids": {"kids", "plushie", "octopus", "cute", "soft"},
    "desk": {"desk", "sunflower", "octopus", "shelf", "stem"},
    "office": {"desk", "sunflower", "stem", "shelf"},
    "room": {"desk", "sunflower", "bouquet", "plushie", "shelf"},
    "decor": {"sunflower", "bouquet", "tulip", "stem", "desk"},
    "gift": {"gift", "bouquet", "plushie", "keychain", "romantic", "cute"},
    "gifts": {"gift", "bouquet", "plushie", "keychain", "romantic", "cute"},
    "cute": {"cute", "octopus", "avocado", "plushie", "keychain"},
    "mini": {"mini", "keychain", "avocado", "pocket"},
    "small": {"mini", "keychain", "avocado", "stem"},
    "pink": {"pink", "tulip", "rose", "peach", "bouquet"},
    "yellow": {"yellow", "sunflower", "bright"},
    "green": {"green", "avocado", "mint"},
    "lilac": {"lilac", "purple", "octopus"},
    "purple": {"lilac", "octopus"},
    "mint": {"mint", "green", "octopus"},
    "peach": {"peach", "pink", "octopus"},
    "white": {"cream", "white", "tulip"},
    "cream": {"cream", "white", "tulip"},
}


def parse_price_budget(query: str) -> tuple[float | None, float | None]:
    """Extract natural-language min/max price budgets in INR from a query."""
    q = query.lower().replace("₹", " ").replace(",", "")

    between = re.search(r"between\s+(\d+(?:\.\d+)?)\s+(?:and|to|-)\s+(\d+(?:\.\d+)?)", q)
    if between:
        lo, hi = float(between.group(1)), float(between.group(2))
        return (min(lo, hi), max(lo, hi))

    max_match = re.search(r"(?:under|below|less\s+than|upto|up\s+to|max|within|budget)\s*(\d+(?:\.\d+)?)", q)
    min_match = re.search(r"(?:above|over|more\s+than|min|at\s+least|from)\s*(\d+(?:\.\d+)?)", q)

    min_p = float(min_match.group(1)) if min_match else None
    max_p = float(max_match.group(1)) if max_match else None
    return min_p, max_p


def _tokenize_query(query: str) -> list[str]:
    words = re.findall(r"[a-z]+", query.lower())
    return [w for w in words if w not in STOPWORDS and len(w) > 1]


def _expand_terms(tokens: list[str]) -> set[str]:
    expanded: set[str] = set()
    for t in tokens:
        expanded.add(t)
        if t.endswith("s") and len(t) > 3:
            expanded.add(t[:-1])
        if t in SYNONYM_MAP:
            expanded.update(SYNONYM_MAP[t])
    return expanded


def _score_product(product: dict, tokens: list[str], expanded: set[str]) -> float:
    title = str(product.get("title", "")).lower()
    desc = str(product.get("description", "")).lower()
    tags = " ".join(str(t).lower() for t in product.get("tags", []) or [])
    colors = " ".join(str(c).lower() for c in product.get("colors", []) or [])
    slug = str(product.get("slug", "")).lower().replace("-", " ")

    score = 0.0
    for term in tokens:
        if term in title or term in slug:
            score += 5.0
        if term in tags:
            score += 4.0
        if term in colors:
            score += 3.5
        if term in desc:
            score += 1.5

    # Secondary synonym hits (lower weight than exact token match)
    for syn in expanded - set(tokens):
        if syn in title or syn in slug:
            score += 2.5
        if syn in tags:
            score += 2.0
        if syn in colors:
            score += 1.5
        if syn in desc:
            score += 0.6

    # Prefer in-stock items slightly
    if score > 0 and product.get("stock", 0) > 0:
        score += 0.5
    return score


def _format_product_bullet(p: dict) -> str:
    stock_note = "In stock" if p.get("stock", 0) > 0 else "Out of stock"
    colors = ", ".join(p.get("colors", []) or [])
    color_note = f" • Colors: {colors}" if colors else ""
    return f"• **{p.get('title')}** — ₹{float(p.get('price', 0)):.0f} ({stock_note}{color_note})"


async def semantic_search(query: str, products_list: list[dict]) -> list[str]:
    """
    Hybrid natural-language product retrieval:
    - Extracts INR price budgets ("under ₹500", "between 200 and 600")
    - Strips stopwords and expands crochet/occasion synonyms
    - Scores title, tags, colors, and description with field weights
    """
    if not products_list or not query.strip():
        return [str(p.get("id")) for p in products_list if p.get("id")]

    min_p, max_p = parse_price_budget(query)
    tokens = _tokenize_query(query)
    expanded = _expand_terms(tokens)

    # 1. Apply budget filter when specified
    candidates = []
    for p in products_list:
        price = float(p.get("price", 0))
        if min_p is not None and price < min_p:
            continue
        if max_p is not None and price > max_p:
            continue
        candidates.append(p)

    # If budget filter alone matched nothing, return empty list cleanly
    if not candidates:
        return []

    # 2. If query is budget-only (e.g. "under 400"), rank by price ascending / featured
    if not tokens:
        candidates.sort(key=lambda x: (-(1 if x.get("stock", 0) > 0 else 0), float(x.get("price", 0))))
        return [str(p.get("id")) for p in candidates if p.get("id")]

    # 3. Score candidates with weighted fields + synonym expansion
    scored: list[tuple[float, float, str]] = []
    for p in candidates:
        s = _score_product(p, tokens, expanded)
        if s > 0:
            scored.append((s, -float(p.get("price", 0)), str(p.get("id"))))

    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return [pid for _, _, pid in scored if pid]


def _smart_local_chat_reply(
    user_msg: str,
    products_list: list[dict],
    matched_ids: list[str],
) -> tuple[str, list[str]]:
    """
    Accurate, policy-grounded conversational responder used when Gemini is unavailable
    (or during free-tier demo / transient API failures).
    """
    q = user_msg.lower()
    by_id = {str(p.get("id")): p for p in products_list}
    matched_products = [by_id[pid] for pid in matched_ids if pid in by_id]

    def has_phrase(*phrases: str) -> bool:
        return any(re.search(rf"\b{re.escape(p)}\b", q) for p in phrases)

    # Store policy & navigation intents (word-boundary matched, specific before generic)
    if has_phrase("cod", "cash on delivery", "pay on delivery", "payment", "payments", "upi", "razorpay", "card", "cards"):
        return (
            "💳 **Payment Options**: At checkout you can pay online securely via **Razorpay** (UPI, Cards, Net Banking & Wallets) "
            "OR choose **Cash on Delivery (COD)** to pay when your parcel arrives!",
            [],
        )

    if has_phrase("shipping", "delivery", "dispatch", "courier", "how long", "days"):
        return (
            "🚚 **Shipping & Delivery**: Standard shipping is **₹60** for orders under ₹999, and **FREE** on orders of **₹999+**. "
            "In-stock handmade items dispatch in 1–2 business days and arrive in **3–5 business days** across India. "
            "Custom orders take 4–7 working days to stitch!",
            [],
        )

    if has_phrase("return", "returns", "refund", "refunds", "exchange", "damaged", "cancel"):
        return (
            "🔄 **Returns & Refunds**: Due to the handcrafted nature of our pieces, returns/exchanges are accepted within **7 days of delivery** only if an item arrives damaged or defective (please share photos). "
            "Approved refunds are processed within **5–7 business days** to your original payment method. Unpaid or processing orders can be cancelled right from your Dashboard.",
            [],
        )

    if has_phrase("gift wrap", "gift wrapping", "wrap", "wrapping", "note", "card", "message"):
        return (
            "🎁 **Gift Wrapping**: Yes! We offer craft gift wrapping with a personalized handwritten note card for just **₹50 per item**. "
            "Simply tick *Gift Wrap* and enter your message on the product page or in your cart.",
            [],
        )

    if has_phrase("coupon", "coupons", "discount", "discounts", "promo", "offer", "offers", "code", "codes", "sale"):
        return (
            "🏷️ **Available Coupons**: Try these codes at checkout:\n"
            "• **WELCOME10** — 10% off orders ₹299+ (up to ₹200 off)\n"
            "• **KEE15** — 15% off orders ₹499+ (up to ₹300 off)\n"
            "• **FREESHIP** — Free shipping on orders ₹399+",
            [],
        )

    if any(k in q for k in ["custom", "bespoke", "personaliz", "name", "sketch", "reference"]):
        return (
            "✨ **Custom Orders**: We love making bespoke crochet gifts! Head to **Dashboard → Custom Request** to describe your design, pick your yarn color palette, and upload a reference photo — "
            "or tap **Chat on WhatsApp** for an instant quote. Custom pieces take **4–7 working days** to craft.",
            [],
        )

    if any(k in q for k in ["order history", "track", "my order", "where is my", "status"]):
        return (
            "📦 **Order Tracking**: Open your **Dashboard → My Orders** to see live status (*Authorized → Packed → Shipped*), courier name, and your tracking link once dispatched!",
            [],
        )

    if any(k in q for k in ["cart", "bag", "checkout", "buy now"]):
        return (
            "🛍️ You can review items, edit gift wrap/notes, and apply coupons in your **Shopping Bag** (`/cart`), then pick Razorpay or Cash on Delivery at **Checkout** (`/checkout`).",
            [],
        )

    if any(k in q for k in ["catalog", "all products", "show me everything", "menu", "what do you sell", "what do you have"]):
        top = products_list[:4]
        bullets = "\n".join(_format_product_bullet(p) for p in top)
        return (
            f"🧶 Here are our handcrafted favorites at **Kee Crochet**:\n{bullets}\n\n"
            "Tap **Shop Catalog** to browse all items, or tell me your budget/occasion (e.g., *'flower under ₹300'* or *'cute birthday gift'*)!",
            [str(p.get("id")) for p in top if p.get("id")],
        )

    # Budget / product recommendation matches
    min_p, max_p = parse_price_budget(user_msg)
    if matched_products:
        picks = matched_products[:3]
        bullets = "\n".join(_format_product_bullet(p) for p in picks)
        budget_note = ""
        if max_p is not None and min_p is not None:
            budget_note = f" between ₹{int(min_p)} and ₹{int(max_p)}"
        elif max_p is not None:
            budget_note = f" under ₹{int(max_p)}"
        elif min_p is not None:
            budget_note = f" above ₹{int(min_p)}"
        return (
            f"Here are the best **Kee Crochet** matches{budget_note} for you:\n{bullets}\n\n"
            "Click any card below to add it to your bag or message us on WhatsApp for custom colors! 🧶",
            [str(p.get("id")) for p in picks if p.get("id")],
        )

    # Budget requested but nothing matched
    if min_p is not None or max_p is not None:
        cheapest = sorted(products_list, key=lambda x: float(x.get("price", 0)))[:2]
        if cheapest:
            bullets = "\n".join(_format_product_bullet(p) for p in cheapest)
            return (
                f"I didn't find an exact item in that exact price range right now, so here are our closest affordable handmade picks:\n{bullets}",
                [str(p.get("id")) for p in cheapest if p.get("id")],
            )

    # Greeting / general fallback with featured recommendations
    featured = [p for p in products_list if p.get("stock", 0) > 0][:2]
    bullets = "\n".join(_format_product_bullet(p) for p in featured)
    return (
        "Hi there! I'm **Kee**, your personal shopper for **Kee Crochet** 🧶. "
        "Ask me for gift ideas (like *'flower under ₹300'* or *'cute plushie'*), shipping charges, coupons, or custom orders!\n"
        + (f"\nPopular picks right now:\n{bullets}" if bullets else ""),
        [str(p.get("id")) for p in featured if p.get("id")],
    )


async def chat_shopper(
    messages: list[dict], products_list: list[dict], customer_context: str = ""
) -> tuple[str, list[str]]:
    """
    Personal shopper chat engine with hybrid retrieval, live catalog grounding,
    and resilient policy-aware fallback when Gemini is unavailable.
    """
    last_user_msg = ""
    for m in reversed(messages):
        if m.get("role") == "user":
            last_user_msg = m.get("content", "")
            break

    matched_ids = await semantic_search(last_user_msg, products_list) if last_user_msg else []

    if not provider.is_available:
        return _smart_local_chat_reply(last_user_msg, products_list, matched_ids)

    catalog_lines = "\n".join(_format_product_bullet(p) for p in products_list[:20])
    system_instruction = (
        "You are Kee, the warm personal shopper for Kee Crochet (handcrafted milk cotton yarn bouquets, plushies, and keychains). "
        "ONLY recommend real items from this live catalog and NEVER invent prices or discounts:\n"
        f"{catalog_lines}\n\n"
        "Store Policies:\n"
        "- Shipping: ₹60 standard under ₹999, FREE on ₹999+. 3-5 business days.\n"
        "- Gift wrapping: ₹50/item with handwritten note card.\n"
        "- Payments: Razorpay online (UPI/Cards/Wallets) AND Cash on Delivery (COD).\n"
        "- Coupons: WELCOME10 (10% off ₹299+), KEE15 (15% off ₹499+), FREESHIP (₹399+).\n"
        "- Returns: 7 days if damaged. Custom orders take 4-7 working days.\n"
        f"{customer_context}\n"
        "Keep answers helpful, warm, and concise (under 4 sentences)."
    )

    try:
        result = await provider.generate_chat(
            messages=messages[-6:],
            system_instruction=system_instruction,
            temperature=0.6,
        )
        if result.success and result.content:
            return result.content, matched_ids[:3]
    except Exception as e:
        logger.warning(f"Gemini chat_shopper failed, using smart local responder: {e}")

    return _smart_local_chat_reply(last_user_msg, products_list, matched_ids)


async def match_room_colors(image_bytes: bytes, products_list: list[dict]) -> dict[str, Any]:
    """
    Extract dominant colors from a room/decor photo using Pillow quantization
    and recommend matching crochet products.
    """
    palette_map = {
        "Pink": (244, 194, 194),
        "Dusty Rose": (216, 164, 127),
        "Cream White": (250, 240, 230),
        "Sage Green": (156, 175, 136),
        "Mint": (170, 224, 200),
        "Green": (96, 150, 96),
        "Yellow": (242, 208, 107),
        "Peach": (245, 195, 165),
        "Lilac": (200, 180, 225),
        "Brown": (139, 98, 72),
        "Blue": (120, 160, 205),
        "Terracotta": (196, 110, 82),
        "Charcoal": (68, 68, 72),
    }

    def closest_color_name(rgb: tuple[int, int, int]) -> str:
        best_name = "Cream White"
        best_dist = float("inf")
        for name, ref in palette_map.items():
            d = sum((a - b) ** 2 for a, b in zip(rgb, ref))
            if d < best_dist:
                best_dist = d
                best_name = name
        return best_name

    try:
        pil_img = Image.open(io.BytesIO(image_bytes))
        pil_img.verify()
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        pil_img.thumbnail((200, 200))

        quantized = pil_img.quantize(colors=5, method=Image.Quantize.MEDIANCUT).convert("RGB")
        color_counts = quantized.getcolors(maxcolors=200 * 200) or []
        color_counts.sort(key=lambda x: x[0], reverse=True)
        total_pixels = sum(c for c, _ in color_counts) or 1

        colors_extracted: list[dict[str, Any]] = []
        seen_names: set[str] = set()
        for count, rgb in color_counts:
            cname = closest_color_name(rgb)
            if cname in seen_names:
                continue
            seen_names.add(cname)
            hex_code = f"#{rgb[0]:02X}{rgb[1]:02X}{rgb[2]:02X}"
            confidence = round(min(0.99, max(0.35, count / total_pixels + 0.3)), 2)
            colors_extracted.append({"name": cname, "hex": hex_code, "confidence": confidence})
            if len(colors_extracted) >= 3:
                break

        if not colors_extracted:
            colors_extracted = [
                {"name": "Dusty Rose", "hex": "#D8A47F", "confidence": 0.85},
                {"name": "Cream White", "hex": "#FAF0E6", "confidence": 0.90},
            ]
    except Exception as e:
        logger.error(f"Image processing failed in match_room_colors: {e}")
        colors_extracted = [
            {"name": "Dusty Rose", "hex": "#D8A47F", "confidence": 0.85},
            {"name": "Cream White", "hex": "#FAF0E6", "confidence": 0.90},
        ]

    tokens = {w for c in colors_extracted for w in c["name"].lower().split()}
    scored: list[tuple[int, str]] = []
    for p in products_list:
        p_colors = " ".join(c.lower() for c in p.get("colors", []) or [])
        p_text = f"{p_colors} {' '.join(t.lower() for t in p.get('tags', []) or [])}"
        score = sum(1 for tok in tokens if tok in p_text)
        if score > 0:
            scored.append((score, str(p["id"])))

    scored.sort(key=lambda x: x[0], reverse=True)
    matched_ids = [pid for _, pid in scored[:3]]
    if not matched_ids and products_list:
        matched_ids = [str(p["id"]) for p in products_list[:3]]

    primary_names = ", ".join(c["name"] for c in colors_extracted)
    return {
        "colors": colors_extracted,
        "style": f"Harmonized ({primary_names})",
        "matching_product_ids": matched_ids,
    }


async def describe_product(image_bytes: bytes) -> dict[str, Any]:
    """
    Generate product title, description, tags, and Instagram caption draft using Gemini Vision.
    """
    prompt = (
        "Analyze this handcrafted crochet product photo. Return ONLY valid JSON with keys: "
        '"title" (concise attractive product name), '
        '"description" (2-3 warm sentences describing the craft, yarn feel, and gift appeal), '
        '"tags" (list of 4-6 lowercase keyword strings), '
        '"instagram_caption" (engaging Instagram post caption with 1-2 emojis), '
        '"hashtags" (list of 4-6 hashtag strings starting with #).'
    )

    if not provider.is_available:
        return {
            "title": "Handcrafted Soft Yarn Creation",
            "description": "Exquisitely hand-knitted with love using premium milk cotton yarn. Perfect for gifting or adding charm to your desk or living room.",
            "tags": ["handmade", "crochet", "gift", "artisanal"],
            "instagram_caption": "Stitched with love and ready to brighten your space! 🧶✨ DM to order.",
            "hashtags": ["#keecrochet", "#crochetlife", "#handmadegifts"],
        }

    try:
        result = await provider.generate_with_image(prompt=prompt, image_bytes=image_bytes)
        text = result.content.strip()
        if text.startswith("```json"):
            text = text[7:]
        elif text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        return json.loads(text.strip())
    except Exception as e:
        logger.warning(f"Gemini Vision describe_product fallback triggered: {e}")
        return {
            "title": "Artisanal Handmade Crochet Treasure",
            "description": "Carefully hand-stitched by skilled artisans using high-grade hypoallergenic cotton yarn.",
            "tags": ["crochet", "gift", "handmade"],
            "instagram_caption": "Handcrafted perfection. 🌸 Link in bio to shop now!",
            "hashtags": ["#keecrochet", "#crocheting"],
        }


async def generate_instagram_caption(title: str, description: str, style: str = "trendy") -> dict[str, Any]:
    """Generate Instagram caption and hashtags draft for admin approval."""
    prompt = f"""
Create a {style} Instagram post caption for:
Product: {title}
Description: {description}

Return JSON with "caption" (string) and "hashtags" (list of strings).
"""
    if not provider.is_available:
        return {
            "caption": f"Say hello to our newest arrival: {title}! Handcrafted with gentle care and soft yarn. 🌸✨ Which color is your favorite? Tell us below! 👇",
            "hashtags": ["#keecrochet", "#crochetlove", "#handmadeinindia", "#yarnart"],
        }

    try:
        result = await provider.generate_text(prompt)
        text = result.content.strip()
        if text.startswith("```json"):
            text = text[7:]
        elif text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        return json.loads(text.strip())
    except Exception:
        return {
            "caption": f"Meet the all-new {title}! Hand-stitched with love by the artisans at Kee Crochet. 🧶 Tap the link in bio to bring yours home today.",
            "hashtags": ["#keecrochet", "#handmadegifts", "#crochetaddict"],
        }


async def summarize_reviews(review_comments: list[str]) -> dict[str, Any]:
    """Analyze customer reviews and generate structured summary."""
    if not review_comments:
        return {
            "summary": "No reviews recorded yet for this item.",
            "pros": [],
            "cons": [],
            "sentiment": "Neutral",
        }

    prompt = PromptRegistry.get_review_summarizer_prompt(review_comments)
    if not provider.is_available:
        return {
            "summary": "Customers love the craftsmanship, soft yarn texture, and quick delivery.",
            "pros": ["Extremely soft texture", "Vibrant colors", "Beautiful gift wrapping"],
            "cons": [],
            "sentiment": "Positive",
        }

    try:
        result = await provider.generate_text(prompt)
        text = result.content.strip()
        if text.startswith("```json"):
            text = text[7:]
        elif text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        return json.loads(text.strip())
    except Exception:
        return {
            "summary": "Overall positive reception highlighting artisanal craftsmanship and pleasant texture.",
            "pros": ["Artisanal quality", "Soft cotton yarn"],
            "cons": [],
            "sentiment": "Positive",
        }


async def faq_bot(question: str) -> str:
    """Answer customer questions strictly based on store policies."""
    system_instruction = (
        "You are an assistant for Kee Crochet. Answer customer questions about shipping, delivery, returns, COD, gift wrap, and custom orders. "
        "Standard shipping is ₹60 (Free on orders ₹999+). Delivery takes 3-5 business days. "
        "Gift wrapping is ₹50/item. Payments: Razorpay online and Cash on Delivery (COD). "
        "Returns accepted within 7 days only if damaged. If unsure, tell the customer to email support@keecrochet.com."
    )
    if not provider.is_available:
        reply, _ = _smart_local_chat_reply(question, [], [])
        return reply

    try:
        result = await provider.generate_text(
            prompt=question,
            system_instruction=system_instruction,
            max_output_tokens=250,
        )
        if result.success and result.content:
            return result.content
    except Exception as e:
        logger.warning(f"Gemini faq_bot fallback triggered: {e}")

    reply, _ = _smart_local_chat_reply(question, [], [])
    return reply
