import logging
import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)

async def send_otp_email(to_email: str, code: str) -> bool:
    """
    Send OTP code via Resend transactional email API if key exists,
    otherwise print to console/logs as a simulation fallback.
    """
    subject = "Your Kee Crochet Verification Code"
    html_content = f"""
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: auto; padding: 30px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
      <h2 style="color: #d97706; margin-bottom: 20px;">Kee Crochet Verification</h2>
      <p style="font-size: 14px; color: #4a5568; line-height: 1.6;">
        Welcome to Kee Crochet! Use the verification code below to complete your login or registration.
      </p>
      <div style="margin: 25px 0; padding: 15px; background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 12px; text-align: center;">
        <span style="font-size: 32px; font-weight: 800; font-family: monospace; letter-spacing: 4px; color: #b45309;">{code}</span>
      </div>
      <p style="font-size: 12px; color: #718096;">
        This code will expire in {settings.OTP_EXPIRE_MINUTES} minutes. If you did not request this code, please ignore this email.
      </p>
      <hr style="border: 0; border-top: 1px solid #edf2f7; margin: 25px 0;" />
      <p style="font-size: 10px; color: #a0aec0; text-align: center;">
        Kee Crochet • Premium Handcrafted Crochet Store
      </p>
    </div>
    """
    
    if not settings.RESEND_API_KEY:
        # Highlighted log console fallback for local/sandbox runs
        logger.critical(
            f"\n"
            f"========================================================================\n"
            f"📧 [EMAIL SIMULATION] - TRANSCRIPTION DETAILS\n"
            f"------------------------------------------------------------------------\n"
            f"Recipient : {to_email}\n"
            f"Sender    : {settings.MAIL_FROM}\n"
            f"Subject   : {subject}\n"
            f"OTP Code  : {code}\n"
            f"========================================================================\n"
        )
        return True

    url = "https://api.resend.com/emails"
    headers = {
        "Authorization": f"Bearer {settings.RESEND_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "from": settings.MAIL_FROM,
        "to": [to_email],
        "subject": subject,
        "html": html_content
    }

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(url, headers=headers, json=payload)
            if response.status_code == 200 or response.status_code == 201:
                logger.info(f"OTP email successfully dispatched to {to_email} via Resend.")
                return True
            else:
                logger.error(f"Resend email dispatch failed (HTTP {response.status_code}): {response.text}")
                return False
    except Exception as e:
        logger.error(f"Failed to connect to Resend API: {e}")
        return False


async def send_welcome_email(to_email: str, full_name: str | None, code: str) -> bool:
    """
    Send a welcome email to newly registered users via Resend if key exists,
    otherwise print a simulation fallback.
    """
    name_str = full_name or "Craft Lover"
    subject = "Welcome to Kee Crochet! 🧶"
    html_content = f"""
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: auto; padding: 30px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
      <h2 style="color: #d97706; margin-bottom: 20px;">Welcome to Kee Crochet!</h2>
      <p style="font-size: 14px; color: #4a5568; line-height: 1.6;">
        Hi {name_str},
      </p>
      <p style="font-size: 14px; color: #4a5568; line-height: 1.6;">
        Thank you for joining our community of handcrafted crochet lovers! Your account has been created.
      </p>
      <p style="font-size: 14px; color: #4a5568; line-height: 1.6; font-weight: bold;">
        Please activate your account by entering the verification code below:
      </p>
      <div style="margin: 25px 0; padding: 15px; background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 12px; text-align: center;">
        <span style="font-size: 32px; font-weight: 800; font-family: monospace; letter-spacing: 4px; color: #b45309;">{code}</span>
      </div>
      <p style="font-size: 14px; color: #4a5568; line-height: 1.6;">
        If you need any assistance, our AI Personal Shopper "Kee" is always online to help you find the perfect gift!
      </p>
      <hr style="border: 0; border-top: 1px solid #edf2f7; margin: 25px 0;" />
      <p style="font-size: 10px; color: #a0aec0; text-align: center;">
        Kee Crochet • Premium Handcrafted Crochet Store
      </p>
    </div>
    """
    
    if not settings.RESEND_API_KEY:
        logger.critical(
            f"\n"
            f"========================================================================\n"
            f"📧 [EMAIL SIMULATION] - WELCOME EMAIL\n"
            f"------------------------------------------------------------------------\n"
            f"Recipient : {to_email}\n"
            f"Sender    : {settings.MAIL_FROM}\n"
            f"Subject   : {subject}\n"
            f"Message   : Welcome to Kee Crochet, {name_str}! Activation Code: {code}\n"
            f"========================================================================\n"
        )
        return True

    url = "https://api.resend.com/emails"
    headers = {
        "Authorization": f"Bearer {settings.RESEND_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "from": settings.MAIL_FROM,
        "to": [to_email],
        "subject": subject,
        "html": html_content
    }

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(url, headers=headers, json=payload)
            if response.status_code == 200 or response.status_code == 201:
                logger.info(f"Welcome email successfully dispatched to {to_email} via Resend.")
                return True
            else:
                logger.error(f"Resend welcome email failed (HTTP {response.status_code}): {response.text}")
                return False
    except Exception as e:
        logger.error(f"Failed to connect to Resend API: {e}")
        return False


async def _send_email(to_email: str, subject: str, html_content: str) -> bool:
    """Internal helper to send transactional email via Resend or log in dev."""
    if not to_email:
        return False
    if not settings.RESEND_API_KEY:
        logger.info(f"[EMAIL SIMULATION] To={to_email} | Subject={subject}")
        return True
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.MAIL_FROM,
                    "to": [to_email],
                    "subject": subject,
                    "html": html_content,
                },
            )
            if resp.status_code in (200, 201):
                logger.info(f"Email '{subject}' dispatched to {to_email}.")
                return True
            logger.error(f"Resend email failed ({resp.status_code}): {resp.text}")
            return False
    except Exception as e:
        logger.error(f"Failed to send email '{subject}' to {to_email}: {e}")
        return False


async def send_order_confirmation_email(
    to_email: str,
    customer_name: str | None,
    order_number: str,
    total: float,
    payment_method: str = "razorpay",
) -> bool:
    """Send an order confirmation email when payment is verified or a COD order is placed."""
    name = customer_name or "Crochet Lover"
    pay_label = "Cash on Delivery (Pay on Delivery)" if payment_method == "cod" else "Paid Online (Razorpay)"
    subject = f"Order Confirmed: {order_number} | Kee Crochet"
    html = f"""
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: auto; padding: 30px; border: 1px solid #f0e6d8; border-radius: 16px; background: #ffffff;">
      <h2 style="color: #d97706; margin-bottom: 12px;">Thank you for your order, {name}!</h2>
      <p style="font-size: 14px; color: #4a5568; line-height: 1.6;">
        We have received your handcrafted order <strong>{order_number}</strong> and our makers are getting started.
      </p>
      <div style="margin: 20px 0; padding: 16px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; font-size: 14px; color: #78350f;">
        <div><strong>Order Ref:</strong> {order_number}</div>
        <div><strong>Total Amount:</strong> ₹{total:.2f}</div>
        <div><strong>Payment:</strong> {pay_label}</div>
      </div>
      <p style="font-size: 13px; color: #718096;">
        You can track your order anytime from your Kee Crochet dashboard. Thank you for supporting handmade craft!
      </p>
    </div>
    """
    return await _send_email(to_email, subject, html)


async def send_order_status_email(
    to_email: str,
    customer_name: str | None,
    order_number: str,
    new_status: str,
    courier_name: str | None = None,
    tracking_number: str | None = None,
    tracking_url: str | None = None,
) -> bool:
    """Notify customer about shipping/status updates."""
    name = customer_name or "Crochet Lover"
    pretty_status = new_status.replace("_", " ").title()
    tracking_html = ""
    if courier_name or tracking_number:
        link_part = f' — <a href="{tracking_url}" style="color: #d97706; font-weight: bold;">Track Package</a>' if tracking_url else ""
        tracking_html = f"""
        <div style="margin: 16px 0; padding: 14px; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 12px; font-size: 13px; color: #0c4a6e;">
          <div><strong>Courier:</strong> {courier_name or "Courier Partner"}</div>
          <div><strong>Tracking ID:</strong> {tracking_number or "Updating shortly"}{link_part}</div>
        </div>
        """
    subject = f"Order {order_number} is now {pretty_status} | Kee Crochet"
    html = f"""
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: auto; padding: 30px; border: 1px solid #f0e6d8; border-radius: 16px; background: #ffffff;">
      <h2 style="color: #d97706; margin-bottom: 12px;">Order Update: {pretty_status}</h2>
      <p style="font-size: 14px; color: #4a5568; line-height: 1.6;">
        Hi {name}, your order <strong>{order_number}</strong> status has been updated to <strong>{pretty_status}</strong>.
      </p>
      {tracking_html}
      <p style="font-size: 12px; color: #718096; margin-top: 20px;">
        Kee Crochet • Handcrafted with love
      </p>
    </div>
    """
    return await _send_email(to_email, subject, html)
