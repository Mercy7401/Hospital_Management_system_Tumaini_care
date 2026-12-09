import random
import string
from datetime import timedelta, datetime, time as dtime

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from billing.models import Invoice, Payment
from hospital.models import Appointment, Patient

PRICES = {
    "OPD": ("Consultation", 1000), "MAT": ("Maternity care", 3500), "PED": ("Pediatric consultation", 1200),
    "LAB": ("Laboratory tests", 2500), "SUR": ("Minor procedure", 8000), "EME": ("Emergency treatment", 4500),
    "RAD": ("X-ray / Ultrasound", 3000), "PHA": ("Pharmacy", 1800), "CAR": ("Cardiology review", 3500),
    "ORT": ("Orthopedic review", 3000), "MOR": ("Mortuary services", 5000),
}
EXTRA = [("Admission (per day x 3)", 9000), ("Ultrasound scan", 2500), ("Pharmacy", 1500), ("Laboratory tests", 2200)]
FAIL_MSGS = ["Request cancelled by user", "The balance is insufficient for the transaction", "DS timeout user cannot be reached"]


def receipt():
    return "SIM" + "".join(random.choices(string.ascii_uppercase + string.digits, k=7))


class Command(BaseCommand):
    help = "Create sample invoices and M-Pesa payments (paid, partial, unpaid, failed attempts)."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Add more even if invoices exist.")

    def _pay(self, inv, amount, status, when, msg=""):
        p = Payment.objects.create(
            invoice=inv, phone=f"2547{random.randint(10000000, 99999999)}", amount=amount, status=status,
            mpesa_receipt=receipt() if status == "success" else "",
            result_desc="The service request is processed successfully." if status == "success" else msg,
            completed_at=when)
        Payment.objects.filter(pk=p.pk).update(created_at=when)

    @transaction.atomic
    def handle(self, *args, **o):
        if Invoice.objects.exists() and not o["force"]:
            self.stdout.write(self.style.WARNING("Invoices already exist. Use --force to add more."))
            return
        random.seed()
        jobs = []
        for a in Appointment.objects.filter(status="completed").select_related("department"):
            label, price = PRICES.get(a.department.code, ("Consultation", 1000))
            jobs.append((a.patient, a, f"{label} - {a.department.name}", price, a.date))
        patients = list(Patient.objects.all())
        today = timezone.localdate()
        for _ in range(min(8, len(patients))):
            label, price = random.choice(EXTRA)
            jobs.append((random.choice(patients), None, label, price, today - timedelta(days=random.randint(0, 20))))

        counts = {"paid": 0, "partial": 0, "unpaid": 0, "failed": 0}
        for patient, appt, desc, amount, day in jobs:
            inv = Invoice.objects.create(patient=patient, appointment=appt, description=desc, amount=amount, date=day)
            when = timezone.make_aware(datetime.combine(day, dtime(random.randint(9, 17), random.randint(0, 59))))
            r = random.random()
            if r < 0.40:
                self._pay(inv, amount, "success", when); counts["paid"] += 1
            elif r < 0.65:
                part = max(1, int(amount * random.choice([0.3, 0.5, 0.7]) // 10 * 10))
                self._pay(inv, part, "success", when); counts["partial"] += 1
            elif r < 0.85:
                counts["unpaid"] += 1
            else:
                self._pay(inv, amount, "failed", when, random.choice(FAIL_MSGS)); counts["failed"] += 1
            inv.refresh_status()

        self.stdout.write(self.style.SUCCESS(
            f"Created {len(jobs)} invoices: {counts['paid']} paid, {counts['partial']} partial, "
            f"{counts['unpaid']} unpaid, {counts['failed']} unpaid with a failed M-Pesa attempt."))