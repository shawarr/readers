"""Outbound "new order" alerts to shop staff.

Two things drive the shape of this module:

* Staff configure it from the admin panel, not from a shell. Settings live in
  the `settings` table and fall back to environment variables, so an existing
  env-configured deploy keeps working and the DB simply overrides it.
* Every send is fire-and-forget. An order is money in the door; an alert is a
  convenience, so a provider outage must never turn into a failed checkout.

Channels are independent: WhatsApp and ntfy can both be on, and each is tried
regardless of whether the other failed.
"""

import base64
import json
import logging
import os
import urllib.error
import urllib.parse
import urllib.request

import models

log = logging.getLogger("readers.notifications")

TIMEOUT_SECONDS = 10

# Settings never returned to the browser in the clear.
SECRET_KEYS = {"twilio_auth_token", "meta_access_token", "ntfy_token"}

# What the admin form can set, and what each falls back to. The environment
# supplies the fallback under the upper-cased key (e.g. NTFY_TOPIC).
DEFAULTS = {
    "whatsapp_enabled": "0",
    "whatsapp_provider": "twilio",  # "twilio" | "meta"
    "whatsapp_to": "",  # shop's own number, E.164, e.g. +9627xxxxxxxx
    "twilio_account_sid": "",
    "twilio_auth_token": "",
    "twilio_whatsapp_from": "+14155238886",  # Twilio's shared sandbox sender
    "meta_access_token": "",
    "meta_phone_number_id": "",
    "meta_api_version": "v21.0",
    "ntfy_enabled": "0",
    "ntfy_server": "https://ntfy.sh",
    "ntfy_topic": "",
    "ntfy_token": "",  # only needed on protected/self-hosted servers
}


def truthy(value: str) -> bool:
    return str(value).strip().lower() in {"1", "true", "yes", "on"}


def get_settings(db) -> dict:
    """Effective config: defaults, overridden by env, overridden by the DB."""
    values = dict(DEFAULTS)
    for key in DEFAULTS:
        env_value = os.environ.get(key.upper())
        if env_value:
            values[key] = env_value.strip()

    for row in db.query(models.Setting).all():
        if row.key in values and row.value is not None:
            values[row.key] = row.value

    return values


def save_settings(db, updates: dict) -> None:
    """Upsert only recognised keys. Blank secrets are ignored, not stored.

    The admin form sends secrets back masked, so treating an empty or masked
    value as "leave it alone" is what stops a save from wiping a working token.
    """
    for key, value in updates.items():
        if key not in DEFAULTS:
            continue
        if key in SECRET_KEYS and not str(value).strip():
            continue

        row = db.query(models.Setting).filter_by(key=key).first()
        if row:
            row.value = str(value)
        else:
            db.add(models.Setting(key=key, value=str(value)))


def redact(values: dict) -> dict:
    """Swap secrets for a presence flag so the UI can show 'saved' without leaking."""
    out = {}
    for key, value in values.items():
        if key in SECRET_KEYS:
            out[key] = ""
            out[f"{key}_set"] = bool(value)
        else:
            out[key] = value
    return out


# ---------- message ----------


def format_order_message(order, items) -> str:
    """Build the staff-facing alert.

    Plain text so it survives every channel unchanged, front-loading what staff
    act on first: who to call, where it goes, what to pick.
    """
    name = " ".join(p for p in (order.first_name, order.last_name) if p) or "-"

    location_parts = [order.address_1, order.address_2, order.area, order.city, order.country]
    location = ", ".join(p for p in location_parts if p) or "-"

    lines = [
        f"New order #{order.id}",
        "",
        f"Customer: {name}",
        f"Number: {order.telephone or '-'}",
        f"Location: {location}",
        f"Shipping: {order.shipping_method or '-'}",
        f"Payment: {order.payment_method or '-'}",
        "",
        "Books:",
    ]
    for item in items:
        lines.append(f"• {item.title} x{item.qty} ({item.price:.2f} JOD)")

    lines.append("")
    lines.append(f"Total: {order.total:.2f} JOD")

    if order.special_requests:
        lines.append("")
        lines.append(f"Special requests: {order.special_requests}")
    if order.comment:
        lines.append("")
        lines.append(f"Note: {order.comment}")

    return "\n".join(lines)


# ---------- transports ----------


def _post(request: urllib.request.Request) -> None:
    with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
        response.read()


def _send_twilio(cfg: dict, body: str) -> None:
    sid = cfg["twilio_account_sid"]
    url = f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"
    payload = urllib.parse.urlencode(
        {
            "From": f"whatsapp:{cfg['twilio_whatsapp_from']}",
            "To": f"whatsapp:{cfg['whatsapp_to']}",
            "Body": body,
        }
    ).encode()

    request = urllib.request.Request(url, data=payload, method="POST")
    credentials = f"{sid}:{cfg['twilio_auth_token']}".encode()
    request.add_header("Authorization", "Basic " + base64.b64encode(credentials).decode())
    request.add_header("Content-Type", "application/x-www-form-urlencoded")
    _post(request)


def _send_meta(cfg: dict, body: str) -> None:
    # Free-form text only reaches the recipient inside WhatsApp's 24-hour
    # customer-service window. Staff messaging the business number keeps that
    # window open; if alerts start going silent, this needs a utility template.
    url = (
        f"https://graph.facebook.com/{cfg['meta_api_version']}"
        f"/{cfg['meta_phone_number_id']}/messages"
    )
    payload = json.dumps(
        {
            "messaging_product": "whatsapp",
            "to": cfg["whatsapp_to"],
            "type": "text",
            "text": {"body": body},
        }
    ).encode()

    request = urllib.request.Request(url, data=payload, method="POST")
    request.add_header("Authorization", f"Bearer {cfg['meta_access_token']}")
    request.add_header("Content-Type", "application/json")
    _post(request)


def _send_ntfy(cfg: dict, body: str, title: str) -> None:
    server = cfg["ntfy_server"].rstrip("/")
    url = f"{server}/{cfg['ntfy_topic']}"

    request = urllib.request.Request(url, data=body.encode("utf-8"), method="POST")
    # ntfy reads the title from a header, and headers are latin-1 only, so the
    # title stays ASCII while the UTF-8 body carries anything it likes.
    request.add_header("Title", title.encode("ascii", "replace").decode())
    request.add_header("Tags", "books")
    request.add_header("Content-Type", "text/plain; charset=utf-8")
    if cfg["ntfy_token"]:
        request.add_header("Authorization", f"Bearer {cfg['ntfy_token']}")
    _post(request)


# ---------- dispatch ----------


def whatsapp_ready(cfg: dict) -> bool:
    if not truthy(cfg["whatsapp_enabled"]) or not cfg["whatsapp_to"]:
        return False
    if cfg["whatsapp_provider"] == "twilio":
        return bool(cfg["twilio_account_sid"] and cfg["twilio_auth_token"] and cfg["twilio_whatsapp_from"])
    if cfg["whatsapp_provider"] == "meta":
        return bool(cfg["meta_access_token"] and cfg["meta_phone_number_id"])
    return False


def ntfy_ready(cfg: dict) -> bool:
    return bool(truthy(cfg["ntfy_enabled"]) and cfg["ntfy_topic"])


def _describe(exc: Exception) -> str:
    if isinstance(exc, urllib.error.HTTPError):
        try:
            detail = exc.read().decode(errors="replace")[:300]
        except Exception:
            detail = ""
        return f"HTTP {exc.code}: {detail}"
    return f"{type(exc).__name__}: {exc}"


def dispatch(cfg: dict, body: str, title: str = "New order") -> dict:
    """Send on every enabled channel. Returns {channel: "sent" | error text}."""
    results: dict[str, str] = {}

    if whatsapp_ready(cfg):
        provider = cfg["whatsapp_provider"]
        try:
            if provider == "twilio":
                _send_twilio(cfg, body)
            else:
                _send_meta(cfg, body)
            results[f"whatsapp:{provider}"] = "sent"
        except Exception as exc:
            results[f"whatsapp:{provider}"] = _describe(exc)
            log.error("WhatsApp send failed (%s): %s", provider, results[f"whatsapp:{provider}"])

    if ntfy_ready(cfg):
        try:
            _send_ntfy(cfg, body, title)
            results["ntfy"] = "sent"
        except Exception as exc:
            results["ntfy"] = _describe(exc)
            log.error("ntfy send failed: %s", results["ntfy"])

    if not results:
        log.info("Order alert skipped, no channel configured")

    return results


def format_special_request_message(request) -> str:
    lines = [
        f"Special order request #{request.id}",
        "",
        f"Customer: {request.name}",
        f"Number: {request.telephone or '-'}",
        f"Email: {request.email}",
        "",
        f"Title: {request.title}",
    ]
    if request.author:
        lines.append(f"Author: {request.author}")
    if request.isbn:
        lines.append(f"ISBN: {request.isbn}")
    if request.quantity and request.quantity > 1:
        lines.append(f"Quantity: {request.quantity}")
    if request.notes:
        lines.append("")
        lines.append(f"Notes: {request.notes}")

    return "\n".join(lines)


def notify_special_request(db, background_tasks, request) -> None:
    cfg = get_settings(db)
    if not whatsapp_ready(cfg) and not ntfy_ready(cfg):
        return

    background_tasks.add_task(
        dispatch,
        cfg,
        format_special_request_message(request),
        f"Special order request #{request.id}",
    )


def notify_new_order(db, background_tasks, order) -> None:
    """Queue the alert for after the response.

    Config and message are resolved here, while the request's DB session is
    still open, since the background task runs with detached ORM objects.
    """
    cfg = get_settings(db)
    if not whatsapp_ready(cfg) and not ntfy_ready(cfg):
        return

    body = format_order_message(order, order.items)
    background_tasks.add_task(dispatch, cfg, body, f"New order #{order.id}")
