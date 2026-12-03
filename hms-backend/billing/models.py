from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from hospital.models import Appointment, CodedModel, Patient


class Invoice(CodedModel):
    CODE_PREFIX = "INV"
    STATUSES = [("unpaid", "Unpaid"), ("partial", "Partial"), ("paid", "Paid")]

    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="invoices")
    appointment = models.ForeignKey(Appointment, null=True, blank=True, on_delete=models.SET_NULL, related_name="invoices")
    description = models.CharField(max_length=255)
    amount = models.PositiveIntegerField(validators=[MinValueValidator(1)], help_text="Whole KES")
    date = models.DateField(default=timezone.localdate)
    status = models.CharField(max_length=10, choices=STATUSES, default="unpaid")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]

    def amount_paid(self):
        return self.payments.filter(status="success").aggregate(t=Coalesce(Sum("amount"), 0))["t"]

    def refresh_status(self):
        paid = self.amount_paid()
        self.status = "paid" if paid >= self.amount else "partial" if paid > 0 else "unpaid"
        self.save(update_fields=["status"])

    def __str__(self):
        return self.code or f"Invoice {self.pk}"


class Payment(models.Model):
    STATUSES = [("pending", "Pending"), ("success", "Success"), ("failed", "Failed")]

    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, related_name="payments")
    method = models.CharField(max_length=10, default="mpesa")
    phone = models.CharField(max_length=12)
    amount = models.PositiveIntegerField(help_text="Whole KES")
    merchant_request_id = models.CharField(max_length=100, blank=True)
    checkout_request_id = models.CharField(max_length=100, unique=True, null=True, blank=True)
    mpesa_receipt = models.CharField(max_length=30, blank=True)
    status = models.CharField(max_length=10, choices=STATUSES, default="pending")
    result_desc = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.mpesa_receipt or 'pending'} · KES {self.amount}"
