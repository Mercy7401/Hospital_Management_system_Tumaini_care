from django.db.models import Q, Sum
from django.db.models.functions import Coalesce
from rest_framework import serializers

from hospital.models import Patient
from hospital.utils import find_or_error

from .models import Invoice, Payment


def with_paid(qs):
    return qs.annotate(paid_total=Coalesce(Sum("payments__amount", filter=Q(payments__status="success")), 0))


class InvoiceSerializer(serializers.ModelSerializer):
    patient = serializers.CharField(source="patient.name", read_only=True)
    patient_code = serializers.CharField(source="patient.code", read_only=True)
    patient_phone = serializers.CharField(source="patient.phone", read_only=True)
    paid = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        fields = ["id", "code", "date", "patient", "patient_code", "patient_phone", "description", "amount", "paid", "status"]
        read_only_fields = ["code", "status"]

    def get_paid(self, obj):
        total = getattr(obj, "paid_total", None)
        return total if total is not None else obj.amount_paid()

    def validate(self, attrs):
        if self.instance is None:
            d = self.initial_data
            lookup = {"code": d["patient_code"]} if d.get("patient_code") else {"name": d.get("patient", "")}
            attrs["patient"] = find_or_error(Patient, "patient", **lookup)
        return attrs


class PaymentSerializer(serializers.ModelSerializer):
    date = serializers.SerializerMethodField()
    invoice_code = serializers.CharField(source="invoice.code", read_only=True)
    patient = serializers.CharField(source="invoice.patient.name", read_only=True)
    receipt = serializers.CharField(source="mpesa_receipt", read_only=True)

    class Meta:
        model = Payment
        fields = ["id", "date", "invoice_code", "patient", "phone", "amount", "receipt", "status"]

    def get_date(self, obj):
        from django.utils import timezone
        return timezone.localtime(obj.created_at).date().isoformat()
