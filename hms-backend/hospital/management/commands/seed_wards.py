import random
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from hospital.models import Admission, Bed, Doctor, Patient, Ward, WardStaffAssignment

# name, code, type, floor, [(bed tier, number of beds, daily rate KES)]
WARDS = [
    ("General Medical", "GEN", "general", "Block A, Ground floor", [("standard", 10, 1500), ("private", 2, 4000)]),
    ("Intensive Care Unit", "ICU", "icu", "Block B, 1st floor", [("icu", 6, 12000)]),
    ("Maternity", "MAT", "maternity", "Block C, Ground floor", [("standard", 8, 2500), ("private", 4, 5000)]),
    ("Pediatrics", "PED", "pediatric", "Block A, 1st floor", [("standard", 10, 2000)]),
    ("Surgical", "SUR", "surgical", "Block B, Ground floor", [("standard", 8, 3500), ("private", 2, 6000)]),
    ("Isolation", "ISO", "isolation", "Block D, Ground floor", [("isolation", 4, 6000)]),
]
REASONS = ["Severe malaria", "Pneumonia", "Post-operative care", "Labour and delivery", "Dehydration",
           "Hypertensive crisis", "Fracture management", "Observation after accident", "Typhoid fever"]


class Command(BaseCommand):
    help = "Create wards, beds, admissions (current and past) and ward staff assignments."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Add admissions even if some exist.")

    @transaction.atomic
    def handle(self, *args, **o):
        now = timezone.now()
        for name, code, wtype, floor, tiers in WARDS:
            ward, _ = Ward.objects.get_or_create(code=code, defaults={"name": name, "ward_type": wtype, "floor": floor})
            n = 0
            for tier, count, rate in tiers:
                for _ in range(count):
                    n += 1
                    Bed.objects.get_or_create(ward=ward, number=f"{n:02d}",
                                              defaults={"bed_type": tier, "daily_rate": rate})
        self.stdout.write(f"Wards: {Ward.objects.count()}, beds: {Bed.objects.count()}")

        patients = list(Patient.objects.all())
        doctors = list(Doctor.objects.all())
        if not patients:
            self.stdout.write(self.style.WARNING("No patients found. Run seed_data / seed_more first for admissions."))
        elif Admission.objects.exists() and not o["force"]:
            self.stdout.write(self.style.WARNING("Admissions already exist, skipped. Use --force to add more."))
        else:
            beds = list(Bed.objects.exclude(status="maintenance"))
            # 1) past stays (discharged), so the history tables have data
            for _ in range(min(12, len(patients))):
                start = now - timedelta(days=random.randint(3, 40), hours=random.randint(0, 12))
                Admission.objects.create(
                    patient=random.choice(patients), bed=random.choice(beds),
                    doctor=random.choice(doctors) if doctors else None, reason=random.choice(REASONS),
                    admitted_at=start, discharged_at=min(now - timedelta(hours=2), start + timedelta(days=random.randint(1, 10))))
            Bed.objects.update(status="available")  # past stays leave beds in 'cleaning'; reset
            beds = list(Bed.objects.exclude(status="maintenance"))  # reload: the old objects still say 'cleaning'

            # 2) current inpatients
            busy = set()
            pool = patients[:]
            random.shuffle(pool)
            free = [b for b in beds]
            random.shuffle(free)
            made = 0
            for patient, bed in zip(pool, free):
                if made >= 14:
                    break
                days = random.randint(0, 6)
                Admission.objects.create(
                    patient=patient, bed=bed, doctor=random.choice(doctors) if doctors else None,
                    reason=random.choice(REASONS), admitted_at=now - timedelta(days=days, hours=random.randint(0, 8)),
                    expected_discharge=(now + timedelta(days=random.randint(1, 7))).date())
                busy.add(bed.pk)
                made += 1

            # 3) a few beds in other states
            others = list(Bed.objects.filter(status="available"))
            random.shuffle(others)
            for bed, st in zip(others, ["cleaning", "cleaning", "reserved", "reserved", "maintenance"]):
                bed.status = st
                bed.save(update_fields=["status"])
            self.stdout.write(self.style.SUCCESS(f"Admissions: {made} current inpatients plus past stays."))

        # ward staff
        User = get_user_model()
        staff = list(User.objects.filter(is_active=True)[:8])
        wards = list(Ward.objects.all())
        if staff and not WardStaffAssignment.objects.exists():
            roles = ["in_charge", "nurse", "nurse", "physician"]
            for i, user in enumerate(staff):
                WardStaffAssignment.objects.create(
                    ward=wards[i % len(wards)], staff=user, role=roles[i % len(roles)],
                    shift=random.choice(["day", "night", "any"]),
                    start_date=timezone.localdate() - timedelta(days=random.randint(5, 120)))
            self.stdout.write(f"Staff assignments: {len(staff)}")