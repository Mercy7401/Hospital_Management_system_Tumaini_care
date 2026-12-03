"""Safaricom Daraja client: STK Push (Lipa na M-Pesa Online) and STK Push Query."""
import base64
import logging

import requests
from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

log = logging.getLogger(__name__)
TIMEOUT = 25
TOKEN_KEY = "mpesa_access_token"


class MpesaError(Exception):
    """Message is safe to show to the cashier."""


def _cfg():
    return settings.MPESA


def _base():
    return "https://sandbox.safaricom.co.ke" if _cfg()["ENV"] == "sandbox" else "https://api.safaricom.co.ke"


def callback_url():
    c = _cfg()
    return f"{c['CALLBACK_BASE'].rstrip('/')}/api/billing/mpesa/callback/{c['CALLBACK_SECRET']}/"


def get_token():
    token = cache.get(TOKEN_KEY)
    if token:
        return token
    c = _cfg()
    if not (c["CONSUMER_KEY"] and c["CONSUMER_SECRET"]):
        raise MpesaError("M-Pesa is not configured. Add the Daraja keys to the server's .env file.")
    try:
        r = requests.get(f"{_base()}/oauth/v1/generate", params={"grant_type": "client_credentials"},
                         auth=(c["CONSUMER_KEY"], c["CONSUMER_SECRET"]), timeout=TIMEOUT)
        r.raise_for_status()
        token = r.json()["access_token"]
    except (requests.RequestException, KeyError, ValueError):
        log.exception("Could not get a Daraja access token")
        raise MpesaError("Could not connect to M-Pesa. Check the Daraja keys and the internet connection.")
    cache.set(TOKEN_KEY, token, 3000)  # Daraja tokens last about an hour
    return token


def _password():
    c = _cfg()
    ts = timezone.localtime().strftime("%Y%m%d%H%M%S")
    return base64.b64encode(f"{c['SHORTCODE']}{c['PASSKEY']}{ts}".encode()).decode(), ts


def _post(path, payload):
    try:
        r = requests.post(f"{_base()}{path}", json=payload, headers={"Authorization": f"Bearer {get_token()}"}, timeout=TIMEOUT)
    except requests.RequestException:
        log.exception("Daraja request failed: %s", path)
        raise MpesaError("Could not reach M-Pesa. Please try again.")
    if r.status_code == 401:
        cache.delete(TOKEN_KEY)  # stale token; the next call fetches a new one
    try:
        return r.json()
    except ValueError:
        log.error("Daraja returned non-JSON (%s): %s", r.status_code, r.text[:300])
        raise MpesaError("M-Pesa returned an unexpected response.")


def stk_push(phone, amount, reference, description):
    """Send the PIN prompt to the customer's phone. phone must be 2547XXXXXXXX."""
    c = _cfg()
    if not (c["PASSKEY"] and c["CALLBACK_BASE"] and c["CALLBACK_SECRET"]):
        raise MpesaError("M-Pesa is not configured. Set the passkey and callback address in the server's .env file.")
    password, ts = _password()
    data = _post("/mpesa/stkpush/v1/processrequest", {
        "BusinessShortCode": c["SHORTCODE"],
        "Password": password,
        "Timestamp": ts,
        "TransactionType": c["TRANSACTION_TYPE"],
        "Amount": int(amount),
        "PartyA": phone,
        "PartyB": c["SHORTCODE"],
        "PhoneNumber": phone,
        "CallBackURL": callback_url(),
        "AccountReference": reference[:12],      # Daraja limit: 12 characters
        "TransactionDesc": description[:13],     # Daraja limit: 13 characters
    })
    if str(data.get("ResponseCode")) != "0":
        log.warning("STK push rejected: %s", data)
        raise MpesaError(data.get("errorMessage") or data.get("ResponseDescription") or "M-Pesa rejected the request.")
    return data  # MerchantRequestID, CheckoutRequestID, ...


def stk_query(checkout_request_id):
    """Ask Safaricom what happened to a prompt (used if the callback never arrives)."""
    password, ts = _password()
    return _post("/mpesa/stkpushquery/v1/query", {
        "BusinessShortCode": _cfg()["SHORTCODE"],
        "Password": password,
        "Timestamp": ts,
        "CheckoutRequestID": checkout_request_id,
    })
