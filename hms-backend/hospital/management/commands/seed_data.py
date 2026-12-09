import random
from datetime import time, timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from hospital.models import (
    Appointment, Department, Doctor, MedicalRecord, Medicine,
    Patient, Prescription, PrescriptionItem,
)

DEPARTMENTS = [
    ("Outpatient", "OPD", "General outpatient services"),
    ("Maternity", "MAT", "Antenatal, delivery and postnatal care"),
    ("Pediatrics", "PED", "Child health"),
    ("Laboratory", "LAB", "Diagnostic tests"),
    ("Mortuary", "MOR", "Mortuary services"),
]

DOCTORS = [
    ("Dr. Mercy Wanjiru", "OPD"), ("Dr. Brian Otieno", "OPD"),
    ("Dr. Amina Hassan", "MAT"), ("Dr. Peter Kamau", "PED"),
    ("Dr. Grace Achieng", "LAB"), ("Dr. Joseph Mwangi", "MOR"),
]

PATIENTS = [
    ("John Kariuki", "Male", "A+"), ("Faith Njeri", "Female", "O+"),
    ("Samuel Odhiambo", "Male", "B+"), ("Lucy Wambui", "Female", "AB+"),
    ("Daniel Mutua", "Male", "O-"), ("Esther Chebet", "Female", "A-"),
    ("Kevin Omondi", "Male", "B-"), ("Ann Muthoni", "Female", "O+"),
    ("Peter Kiprop", "Male", "A+"), ("Mary Akinyi", "Female", "B+"),
    ("James Maina", "Male", "O+"), ("Janet Naliaka", "Female", "A+"),
]

REASONS = ["Fever and headache", "Routine check-up", "Follow-up visit",
           "Abdominal pain", "Cough and chest pain", "Antenatal visit", "Skin rash"]

DIAGNOSES = ["Malaria", "Upper respiratory infection", "Hypertension",
             "Gastroenteritis", "Typhoid", "Urinary tract infection"]

MEDICINES = [
    ("Paracetamol", "500mg", "Analgesic"), ("Amoxicillin", "500mg", "Antibiotic"),
    ("Artemether/Lumefantrine", "20/120mg", "Antimalarial"),
    ("Ibuprofen", "400mg", "Analgesic"), ("ORS", "", "Rehydration"),
    ("Amlodipine", "5mg", "Antihypertensive"),
]


class Command(BaseCommand):
    help = "Fill the database with sample hospital data for testing."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true",
                            help="Add patients and visits even if patients already exist.")

    @transaction.atomic
    def handle(self, *args, **opts):
        random.seed(42)
        today = timezone.localdate()

        deps = {}
        for name, code, desc in DEPARTMENTS:
            deps[code], _ = Department.objects.get_or_create(
                code=code, defaults={"name": name, "description": desc})

        docs = []
        for name, code in DOCTORS:
            slug = name.lower().replace("dr. ", "").replace(" ", ".")
            doc, _ = Doctor.objects.get_or_create(
                name=name,
                defaults={"department": deps[code], "email": f"{slug}@tumaini.test",
                          "phone": f"07{random.randint(10000000, 99999999)}"})
            docs.append(doc)

        # First doctor of each department becomes its head
        for dep in deps.values():
            first = dep.doctors.first()
            if first and not dep.head_doctor:
                dep.head_doctor = first.name
                dep.save()

        for name, strength, cat in MEDICINES:
            Medicine.objects.get_or_create(name=name, strength=strength, defaults={"category": cat})

        if Patient.objects.exists() and not opts["force"]:
            self.stdout.write(self.style.WARNING(
                "Patients already exist, skipped patients/visits. Use --force to add more."))
            return

        patients = []
        for name, gender, blood in PATIENTS:
            patients.append(Patient.objects.create(
                name=name, gender=gender, blood_group=blood,
                dob=today - timedelta(days=random.randint(365, 365 * 70)),
                phone=f"07{random.randint(10000000, 99999999)}",
                email=f"{name.split()[0].lower()}@example.com"))

        used_slots = set()
        appts = []
        # Offsets: a few today, some past, some upcoming
        offsets = [0, 0, 0, -1, -2, -3, -5, -7, -10, -14, 1, 2, 3, 5, 7]
        for off in offsets:
            while True:
                doc = random.choice(docs)
                t = time(random.randint(8, 16), random.choice([0, 30]))
                if (doc.pk, today + timedelta(days=off), t) not in used_slots:
                    used_slots.add((doc.pk, today + timedelta(days=off), t))
                    break
            status = ("completed" if off < 0 else "confirmed" if off == 0 else "scheduled")
            appts.append(Appointment.objects.create(
                patient=random.choice(patients), doctor=doc, department=doc.department,
                date=today + timedelta(days=off), time=t,
                reason=random.choice(REASONS), status=status))

        records = rx = 0
        for a in appts:
            if a.status != "completed":
                continue
            diagnosis = random.choice(DIAGNOSES)
            MedicalRecord.objects.create(
                appointment=a, patient=a.patient, doctor=a.doctor, date=a.date,
                symptoms=a.reason, diagnosis=diagnosis, treatment="Medication and rest",
                temperature=round(random.uniform(36.2, 39.5), 1),
                blood_pressure=random.choice(["120/80", "130/85", "140/90"]),
                heart_rate=random.randint(60, 100), weight=round(random.uniform(45, 90), 1))
            records += 1
            p = Prescription.objects.create(
                patient=a.patient, doctor=a.doctor, date=a.date, diagnosis=diagnosis)
            for med in random.sample(MEDICINES, 2):
                PrescriptionItem.objects.create(
                    prescription=p, name=med[0], dose=med[1] or "1 sachet",
                    frequency=random.choice(["Twice daily", "Three times daily"]),
                    days=random.choice([3, 5, 7]))
            rx += 1

        self.stdout.write(self.style.SUCCESS(
            f"Done: {len(deps)} departments, {len(docs)} doctors, {len(patients)} patients, "
            f"{len(appts)} appointments, {records} records, {rx} prescriptions."))