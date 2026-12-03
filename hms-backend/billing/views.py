import hmac
import logging
import re
from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import mpesa
from .models import Invoice, Payment
from .permissions import CanManageBilling
from .serializers import InvoiceSerializer, PaymentSerializer, with_paid
from .services import apply_result

log = logging.getLogger(__name__)
ACK = {"ResultCode": 0, "ResultDesc": "Accepted"}


def normalize_msisdn(raw):
    """0712 345 678 / +254712345678 / 712345678 -> 254712345678, or None if not a Safaricom-style number."""
    p = re.sub(r"\D", "", str(raw or ""))
    if p.startswith("0"):
        p = "254" + p[1:]
    elif p[:1] in ("7", "1"):
        p = "254" + p
    return p if re.fullmatch(r"254[17]\d{8}", p) else None


class InvoiceViewSet(viewsets.ModelViewSet):
    permission_classes = [CanManageBilling]
    serializer_class = InvoiceSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return with_paid(Invoice.objects.select_related("patient"))


class PaymentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [CanManageBilling]
    serializer_class = PaymentSerializer
    queryset = Payment.objects.select_related("invoice__patient")


class PayInvoiceView(APIView):
    """POST {phone, amount} -> sends the M-Pesa PIN prompt to the customer's phone."""
    permission_classes = [CanManageBilling]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "mpesa_pay"

    def post(self, request, pk):
        invoice = get_object_or_404(Invoice, pk=pk)
        phone = normalize_msisdn(request.data.get("phone"))
        if not phone:
            return Response({"error": "Enter a valid Safaricom number, for example 0712 345 678."}, status=400)
        try:
            amount = int(request.data.get("amount") or 0)
        except (TypeError, ValueError):
            return Response({"error": "Amount must be a whole number of shillings."}, status=400)

        balance = invoice.amount - invoice.amount_paid()
        if balance <= 0:
            return Response({"error": "This invoice is already fully paid."}, status=400)
        if amount < 1 or amount > balance:
            return Response({"error": f"Amount must be between 1 and {balance}."}, status=400)

        recent = timezone.now() - timedelta(minutes=2)
        if invoice.payments.filter(status="pending", created_at__gte=recent).exists():
            return Response({"error": "A payment request for this invoice is still waiting for the customer's PIN."}, status=409)

        payment = Payment.objects.create(invoice=invoice, phone=phone, amount=amount)
        try:
            data = mpesa.stk_push(phone, amount, invoice.code.replace("-", ""), "Hospital bill")
        except mpesa.MpesaError as e:
            payment.status, payment.result_desc = "failed", str(e)[:255]
            payment.save(update_fields=["status", "result_desc"])
            return Response({"error": str(e)}, status=502)

        payment.merchant_request_id = data.get("MerchantRequestID", "")
        payment.checkout_request_id = data["CheckoutRequestID"]
        payment.save(update_fields=["merchant_request_id", "checkout_request_id"])
        return Response({"payment_id": payment.id, "message": "Check your phone and enter your M-Pesa PIN."})


class PaymentStatusView(APIView):
    """The frontend polls this every few seconds after sending the prompt."""
    permission_classes = [CanManageBilling]

    def get(self, request, pk):
        p = get_object_or_404(Payment, pk=pk)
        waited = (timezone.now() - p.created_at).total_seconds()
        # If Safaricom's callback has not arrived (e.g. no public URL yet), ask Safaricom directly.
        if p.status == "pending" and p.checkout_request_id and waited > 20 and cache.add(f"stkq:{p.pk}", 1, 6):
            try:
                q = mpesa.stk_query(p.checkout_request_id)
                if "ResultCode" in q:
                    apply_result(p.checkout_request_id, int(q["ResultCode"]), q.get("ResultDesc", ""))
            except (mpesa.MpesaError, ValueError):
                pass  # still processing; keep polling
            p.refresh_from_db()
        return Response({"status": p.status, "receipt": p.mpesa_receipt, "message": p.result_desc})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def mpesa_callback(request, secret):
    """Called by Safaricom. The secret in the URL stops anyone else from faking payments."""
    expected = settings.MPESA["CALLBACK_SECRET"]
    if not expected or not hmac.compare_digest(secret, expected):
        return Response(status=404)
    try:
        cb = request.data["Body"]["stkCallback"]
        checkout_id, code = cb["CheckoutRequestID"], int(cb["ResultCode"])
    except (KeyError, TypeError, ValueError):
        log.warning("Malformed M-Pesa callback: %s", request.data)
        return Response(ACK)
    log.info("M-Pesa callback %s -> %s", checkout_id, code)
    apply_result(checkout_id, code, cb.get("ResultDesc", ""), cb.get("CallbackMetadata"))
    return Response(ACK)
