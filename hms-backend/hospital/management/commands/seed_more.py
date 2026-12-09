import random
from datetime import time, timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from hospital.models import (
    Appointment, Department, Doctor, MedicalRecord, Medicine,
    Patient, Prescription, PrescriptionItem,
)

EXTRA_DEPARTMENTS = [
    ("Surgery", "SUR", "Theatre and surgical care"),
    ("Emergency", "EME", "Accident and emergency"),
    ("Radiology", "RAD", "X-ray and ultrasound"),
    ("Pharmacy", "PHA", "Dispensing"),
    ("Cardiology", "CAR", "Heart and circulation"),
    ("Orthopedics", "ORT", "Bones and joints"),
]
EXTRA_DOCTORS = [
    ("Dr. Alice Wekesa", "SUR"), ("Dr. Hassan Abdi", "SUR"),
    ("Dr. Naomi Cheruiyot", "EME"), ("Dr. Victor Ouma", "EME"),
    ("Dr. Sheila Mwende", "RAD"), ("Dr. Tom Njoroge", "CAR"),
    ("Dr. Rose Atieno", "ORT"), ("Dr. Ian Kiplagat", "PED"),
    ("Dr. Fatuma Said", "MAT"), ("Dr. George Mutiso", "OPD"),
]
MEDICINES = [
    ("Metronidazole", "400mg", "Antibiotic"), ("Ciprofloxacin", "500mg", "Antibiotic"),
    ("Diclofenac", "50mg", "Analgesic"), ("Omeprazole", "20mg", "Antacid"),
    ("Salbutamol", "100mcg", "Respiratory"), ("Metformin", "500mg", "Antidiabetic"),
    ("Zinc", "20mg", "Supplement"), ("Cetirizine", "10mg", "Antihistamine"),
]
FIRST_M = ["Brian", "Collins", "Dennis", "Eric", "Felix", "Hillary", "Isaac", "Julius", "Moses", "Nelson", "Oscar", "Victor"]
FIRST_F = ["Beatrice", "Caroline", "Diana", "Eunice", "Grace", "Irene", "Joyce", "Lilian", "Margaret", "Nancy", "Purity", "Winnie"]
LAST = ["Otieno", "Wanjiku", "Kamau", "Mutiso", "Chepkoech", "Barasa", "Njuguna", "Ochieng", "Kiptoo", "Wafula", "Mwangi", "Okoth", "Karanja", "Juma"]
BLOOD = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]
REASONS = ["Fever and headache", "Routine check-up", "Follow-up visit", "Abdominal pain", "Cough and chest pain",
           "Back pain", "Skin rash", "High blood pressure review", "Child immunization", "Injury from a fall"]
DIAGNOSES = ["Malaria", "Upper respiratory infection", "Hypertension", "Gastroenteritis", "Typhoid",
             "Urinary tract infection", "Asthma", "Type 2 diabetes", "Fracture (forearm)", "Allergic dermatitis"]


class Command(BaseCommand):
    help = "Add more sample data to the hospital pages (departments, doctors, patients, visits)."

    def add_arguments(self, parser):
        parser.add_argument("--patients", type=int, default=30)
        parser.add_argument("--appointments", type=int, default=40)

    @transaction.atomic
    def handle(self, *args, **o):
        random.seed()
        today = timezone.localdate()

        deps = {d.code: d for d in Department.objects.all()}
        for name, code, desc in EXTRA_DEPARTMENTS:
            if code not in deps:
                deps[code] = Department.objects.create(name=name, code=code, description=desc)

        for name, code in EXTRA_DOCTORS:
            if code in deps:
                slug = name.lower().replace("dr. ", "").replace(" ", ".")
                Doctor.objects.get_or_create(name=name, defaults={
                    "department": deps[code], "email": f"{slug}@tumaini.test",
                    "phone": f"07{random.randint(10000000, 99999999)}"})
        for dep in deps.values():
            if not dep.head_doctor and dep.doctors.exists():
                dep.head_doctor = dep.doctors.first().name
                dep.save()

        for name, strength, cat in MEDICINES:
            Medicine.objects.get_or_create(name=name, strength=strength, defaults={"category": cat})

        docs = list(Doctor.objects.filter(status="active"))
        made = 0
        for _ in range(o["patients"] * 3):
            if made >= o["patients"]:
                break
            gender = random.choice(["Male", "Female"])
            name = f"{random.choice(FIRST_M if gender == 'Male' else FIRST_F)} {random.choice(LAST)}"
            if Patient.objects.filter(name=name).exists():
                continue
            Patient.objects.create(
                name=name, gender=gender, blood_group=random.choice(BLOOD),
                dob=today - timedelta(days=random.randint(30, 365 * 80)),
                phone=f"07{random.randint(10000000, 99999999)}",
                email=f"{name.split()[0].lower()}{random.randint(1, 99)}@example.com")
            made += 1

        patients = list(Patient.objects.all())
        taken = set(Appointment.objects.values_list("doctor_id", "date", "time"))
        appts = []
        for _ in range(o["appointments"]):
            for _try in range(30):
                doc = random.choice(docs)
                day = today + timedelta(days=random.randint(-30, 14))
                t = time(random.randint(8, 16), random.choice([0, 30]))
                if (doc.pk, day, t) not in taken:
                    taken.add((doc.pk, day, t))
                    break
            else:
                continue
            if day < today:
                status = random.choices(["completed", "cancelled", "no_show"], [8, 1, 1])[0]
            elif day == today:
                status = random.choice(["scheduled", "confirmed"])
            else:
                status = "scheduled"
            appts.append(Appointment.objects.create(
                patient=random.choice(patients), doctor=doc, department=doc.department,
                date=day, time=t, reason=random.choice(REASONS), status=status))

        records = rx = 0
        for a in appts:
            if a.status != "completed":
                continue
            dx = random.choice(DIAGNOSES)
            MedicalRecord.objects.create(
                appointment=a, patient=a.patient, doctor=a.doctor, date=a.date,
                symptoms=a.reason, diagnosis=dx, treatment="Medication and review",
                temperature=round(random.uniform(36.0, 39.8), 1),
                blood_pressure=random.choice(["110/70", "120/80", "130/85", "145/95"]),
                heart_rate=random.randint(58, 105), oxygen_saturation=random.randint(93, 100),
                weight=round(random.uniform(40, 95), 1), height=round(random.uniform(140, 190), 1),
                follow_up_date=a.date + timedelta(days=random.choice([7, 14, 30])) if random.random() < 0.4 else None)
            records += 1
            p = Prescription.objects.create(patient=a.patient, doctor=a.doctor, date=a.date, diagnosis=dx,
                                            status=random.choice(["issued", "dispensed", "dispensed"]))
            for m in random.sample(list(Medicine.objects.all()), random.randint(1, 3)):
                PrescriptionItem.objects.create(
                    prescription=p, name=m.name, dose=m.strength or "1 sachet",
                    frequency=random.choice(["Once daily", "Twice daily", "Three times daily"]),
                    days=random.choice([3, 5, 7, 14]))
            rx += 1

        self.stdout.write(self.style.SUCCESS(
            f"Added {made} patients, {len(appts)} appointments, {records} records, {rx} prescriptions. "
            f"Totals now: {Department.objects.count()} departments, {Doctor.objects.count()} doctors."))