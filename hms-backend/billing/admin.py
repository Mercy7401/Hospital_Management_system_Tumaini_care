from django.contrib import admin

from .models import Invoice, Payment


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("code", "date", "patient", "description", "amount", "status")
    list_filter = ("status", "date")
    search_fields = ("code", "patient__name")
    autocomplete_fields = ("patient",)
    readonly_fields = ("status",)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("created_at", "invoice", "phone", "amount", "mpesa_receipt", "status")
    list_filter = ("status",)
    search_fields = ("mpesa_receipt", "phone", "invoice__code")
    # Payments come from M-Pesa only; nobody should edit them by hand.
    readonly_fields = [f.name for f in Payment._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
