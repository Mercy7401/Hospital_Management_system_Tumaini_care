from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("invoices", views.InvoiceViewSet, basename="invoice")
router.register("payments", views.PaymentViewSet, basename="payment")

urlpatterns = [
    path("invoices/<int:pk>/pay/", views.PayInvoiceView.as_view()),
    path("payments/<int:pk>/status/", views.PaymentStatusView.as_view()),
    path("mpesa/callback/<str:secret>/", views.mpesa_callback),
] + router.urls
