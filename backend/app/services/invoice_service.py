import io
import os
from fpdf import FPDF
from fpdf.enums import XPos, YPos

from app.models.order import Order

AMBER = (196, 106, 36)
DARK = (42, 33, 27)
MUTED = (108, 94, 84)
CREAM = (250, 245, 238)
BORDER = (224, 210, 194)


def generate_order_invoice_pdf(order: Order) -> bytes:
    """Generate a clean, printable PDF order receipt / invoice for an order."""
    pdf = FPDF(orientation="P", unit="mm", format="A4")
    pdf.set_auto_page_break(auto=True, margin=16)
    pdf.set_margins(15, 14, 15)
    pdf.add_page()

    # Header Banner
    pdf.set_fill_color(*CREAM)
    pdf.rect(0, 0, 210, 38, style="F")
    pdf.set_fill_color(*AMBER)
    pdf.rect(0, 38, 210, 1.2, style="F")

    logo_path = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "..", "frontend", "public", "images", "logo.jpg")
    )
    if os.path.exists(logo_path):
        pdf.image(logo_path, x=15, y=8, w=22)
        title_x = 42
    else:
        title_x = 15

    pdf.set_xy(title_x, 11)
    pdf.set_font("Helvetica", "B", 18)
    pdf.set_text_color(*DARK)
    pdf.cell(100, 8, "Kee Crochet Shop")
    pdf.set_xy(title_x, 19.5)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(*MUTED)
    pdf.cell(100, 5, "Handcrafted Yarn Bouquets, Plushies & Accessories  |  @kee_crochet")

    pdf.set_xy(140, 11)
    pdf.set_font("Helvetica", "B", 13)
    pdf.set_text_color(*AMBER)
    pdf.cell(55, 7, "ORDER INVOICE", align="R")
    pdf.set_xy(140, 19)
    pdf.set_font("Helvetica", "B", 9.5)
    pdf.set_text_color(*DARK)
    pdf.cell(55, 5, order.order_number, align="R")

    pdf.set_y(46)

    # Order & Customer Info Row
    addr = order.shipping_address or {}
    pay_method = "Cash on Delivery (COD)" if getattr(order, "payment_method", "razorpay") == "cod" else "Online (Razorpay)"
    status_val = order.status.value if hasattr(order.status, "value") else str(order.status)
    order_date = order.created_at.strftime("%d %b %Y, %I:%M %p") if order.created_at else "N/A"

    pdf.set_fill_color(255, 255, 255)
    pdf.set_draw_color(*BORDER)
    y_info = pdf.get_y()
    pdf.rect(15, y_info, 87, 30, style="DF")
    pdf.rect(108, y_info, 87, 30, style="DF")

    pdf.set_xy(19, y_info + 3)
    pdf.set_font("Helvetica", "B", 7.8)
    pdf.set_text_color(*AMBER)
    pdf.cell(79, 4, "BILLED / SHIPPED TO", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_x(19)
    pdf.set_font("Helvetica", "B", 9.2)
    pdf.set_text_color(*DARK)
    pdf.cell(79, 5, str(addr.get("full_name", "Customer")), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_x(19)
    pdf.set_font("Helvetica", "", 8.0)
    pdf.set_text_color(*MUTED)
    line1 = str(addr.get("address_line1", ""))
    line2 = str(addr.get("address_line2") or "")
    city_line = f"{addr.get('city', '')}, {addr.get('state', '')} - {addr.get('postal_code', '')}"
    pdf.multi_cell(79, 4.0, f"{line1}{(', ' + line2) if line2 else ''}\n{city_line}\nPhone: {addr.get('phone', 'N/A')}")

    pdf.set_xy(112, y_info + 3)
    pdf.set_font("Helvetica", "B", 7.8)
    pdf.set_text_color(*AMBER)
    pdf.cell(79, 4, "ORDER SUMMARY", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_x(112)
    pdf.set_font("Helvetica", "", 8.2)
    pdf.set_text_color(*DARK)
    pdf.multi_cell(
        79, 4.8,
        f"Order Date:  {order_date}\n"
        f"Status:  {status_val.replace('_', ' ').title()}\n"
        f"Payment:  {pay_method}\n"
        f"Tracking:  {order.tracking_number or 'Updating shortly'}"
    )

    pdf.set_y(y_info + 38)

    # Items Table
    widths = [92, 22, 32, 34]
    headers = ["Item", "Qty", "Unit Price", "Amount"]
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_fill_color(*AMBER)
    pdf.set_text_color(255, 255, 255)
    for h, w in zip(headers, widths):
        align = "L" if h == "Item" else "R"
        pdf.cell(w, 8, f" {h} ", border=1, fill=True, align=align)
    pdf.ln()

    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(*DARK)
    for item in order.items or []:
        title = item.product_title
        if item.variant_name:
            title += f" ({item.variant_name})"
        if item.gift_wrap:
            title += " [Gift Wrapped]"
        unit_p = float(item.unit_price)
        qty = int(item.quantity)
        amt = unit_p * qty
        pdf.cell(widths[0], 7.5, f" {title[:56]}", border=1)
        pdf.cell(widths[1], 7.5, f"{qty} ", border=1, align="R")
        pdf.cell(widths[2], 7.5, f"INR {unit_p:.2f} ", border=1, align="R")
        pdf.cell(widths[3], 7.5, f"INR {amt:.2f} ", border=1, align="R")
        pdf.ln()

    pdf.ln(4)

    # Totals Box (Right aligned)
    totals = [
        ("Subtotal", float(order.subtotal)),
    ]
    if float(order.gift_wrap_fee or 0) > 0:
        totals.append(("Gift Wrap Fee", float(order.gift_wrap_fee)))
    totals.append(("Shipping Fee", float(order.shipping_fee or 0)))
    if float(order.coupon_discount or 0) > 0:
        totals.append((f"Discount ({order.coupon_code or 'COUPON'})", -float(order.coupon_discount)))

    pdf.set_font("Helvetica", "", 8.8)
    for label, val in totals:
        pdf.set_x(120)
        pdf.set_text_color(*MUTED)
        pdf.cell(40, 6, label, align="R")
        pdf.set_text_color(*DARK)
        pdf.cell(35, 6, f"INR {val:.2f}", align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.ln(1)
    pdf.set_x(120)
    pdf.set_fill_color(*CREAM)
    pdf.set_draw_color(*AMBER)
    pdf.set_font("Helvetica", "B", 10.5)
    pdf.set_text_color(*DARK)
    pdf.cell(40, 8.5, "TOTAL ", border="TB", fill=True, align="R")
    pdf.set_text_color(*AMBER)
    pdf.cell(35, 8.5, f"INR {float(order.total):.2f} ", border="TB", fill=True, align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    # Footer Note
    pdf.ln(14)
    pdf.set_font("Helvetica", "I", 8.2)
    pdf.set_text_color(*MUTED)
    pdf.multi_cell(
        180, 4.5,
        "Thank you for supporting handcrafted crochet artistry! Prices are inclusive of applicable taxes.\n"
        "Questions or custom orders? Contact support@keecrochet.com or DM @kee_crochet on Instagram.",
        align="C",
    )

    out = pdf.output()
    return bytes(out) if isinstance(out, (bytes, bytearray)) else out.encode("latin-1")
