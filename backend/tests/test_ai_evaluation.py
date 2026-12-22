import io
import pytest
from PIL import Image

from app.services import ai_service

CATALOG = [
    {
        "id": "p-tulip",
        "title": "Everlasting Pink Tulip Bouquet",
        "slug": "pink-tulip-bouquet",
        "description": "Three stems of crochet pink tulips wrapped with silk ribbon.",
        "price": 599.0,
        "tags": ["flower", "bouquet", "gift", "romantic"],
        "colors": ["Pink", "Cream White", "Dusty Rose"],
        "stock": 15,
    },
    {
        "id": "p-octopus",
        "title": "Chubby Crochet Octopus Plushie",
        "slug": "octopus-plushie",
        "description": "Super squishy hand-knitted octopus companion for kids or desks.",
        "price": 349.0,
        "tags": ["plushie", "animal", "octopus", "cute"],
        "colors": ["Lilac", "Mint", "Peach"],
        "stock": 8,
    },
    {
        "id": "p-sunflower",
        "title": "Artisanal Sunflower Crochet Stem",
        "slug": "sunflower-stem",
        "description": "Vibrant single stem crochet sunflower for desk or shelf.",
        "price": 249.0,
        "tags": ["sunflower", "stem", "accessory"],
        "colors": ["Yellow", "Brown"],
        "stock": 15,
    },
    {
        "id": "p-avocado",
        "title": "Mini Avocado Heart Keychain",
        "slug": "avocado-keychain",
        "description": "Handmade avocado couple keychain with tiny heart detail.",
        "price": 189.0,
        "tags": ["keychain", "accessory", "avocado", "couple"],
        "colors": ["Green"],
        "stock": 25,
    },
]


@pytest.mark.asyncio
async def test_semantic_search_budget_flower_under_500():
    ids = await ai_service.semantic_search("I want a flower under ₹500", CATALOG)
    assert ids, "Expected at least one flower under 500"
    assert ids[0] == "p-sunflower"
    assert "p-tulip" not in ids  # ₹599 must be excluded


@pytest.mark.asyncio
async def test_semantic_search_synonyms_plushie_toy():
    ids = await ai_service.semantic_search("soft stuffed toy for kids", CATALOG)
    assert ids and ids[0] == "p-octopus"


@pytest.mark.asyncio
async def test_semantic_search_couple_keychain():
    ids = await ai_service.semantic_search("cute mini bag charm for couple", CATALOG)
    assert ids and ids[0] == "p-avocado"


@pytest.mark.asyncio
async def test_semantic_search_between_budget():
    ids = await ai_service.semantic_search("between 200 and 400", CATALOG)
    assert set(ids) == {"p-sunflower", "p-octopus"}


@pytest.mark.asyncio
async def test_chat_shopper_policy_intents():
    reply_ship, _ = await ai_service.chat_shopper(
        [{"role": "user", "content": "What are the shipping charges?"}], CATALOG
    )
    assert "60" in reply_ship and "999" in reply_ship

    reply_cod, _ = await ai_service.chat_shopper(
        [{"role": "user", "content": "Do you have cash on delivery?"}], CATALOG
    )
    assert "Cash on Delivery" in reply_cod or "COD" in reply_cod

    reply_coupon, _ = await ai_service.chat_shopper(
        [{"role": "user", "content": "Any discount coupon codes?"}], CATALOG
    )
    assert "WELCOME10" in reply_coupon

    reply_wrap, _ = await ai_service.chat_shopper(
        [{"role": "user", "content": "Can I add gift wrapping?"}], CATALOG
    )
    assert "50" in reply_wrap


@pytest.mark.asyncio
async def test_chat_shopper_recommendation_respects_budget():
    reply, rec_ids = await ai_service.chat_shopper(
        [{"role": "user", "content": "I need a romantic gift under 650"}], CATALOG
    )
    assert rec_ids
    assert rec_ids[0] == "p-tulip"
    assert "Everlasting Pink Tulip Bouquet" in reply


@pytest.mark.asyncio
async def test_match_room_colors_extracts_real_color():
    # Create a solid bright yellow test image -> should match yellow sunflower first
    img = Image.new("RGB", (64, 64), (240, 210, 90))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    result = await ai_service.match_room_colors(buf.getvalue(), CATALOG)
    color_names = [c["name"] for c in result["colors"]]
    assert "Yellow" in color_names
    assert result["matching_product_ids"][0] == "p-sunflower"
