import logging

from django.db import transaction
from django.utils import timezone

from .models import Payment

log = logging.getLogger(__name__)


@transaction.atomic
def apply_result(checkout_id, result_code, description="", metadata=None):
    """Record Safaricom's verdict on a payment. Safe to call more than once for the same payment."""
    p = Payment.objects.select_for_update().select_related("invoice").filter(checkout_request_id=checkout_id).first()
    if p is None:
        log.warning("Result for unknown CheckoutRequestID %s", checkout_id)
        return None

    items = {i.get("Name"): i.get("Value") for i in (metadata or {}).get("Item", [])}
    receipt = str(items.get("MpesaReceiptNumber") or "")

    if p.status == "pending":
        p.result_desc = (description or "")[:255]
        if result_code == 0:
            paid = items.get("Amount")
            if paid is not None and int(float(paid)) != p.amount:
                log.warning("Payment %s: requested %s but Safaricom reports %s", p.pk, p.amount, paid)
            p.status = "success"
            p.mpesa_receipt = receipt
            p.completed_at = timezone.now()
        else:
            p.status = "failed"
        p.save()
        if p.status == "success":
            p.invoice.refresh_status()
    elif p.status == "success" and receipt and not p.mpesa_receipt:
        # The status check confirmed it first; the callback now supplies the receipt number.
        p.mpesa_receipt = receipt
        p.save(update_fields=["mpesa_receipt"])
    return p
