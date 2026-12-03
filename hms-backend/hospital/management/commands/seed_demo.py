import random
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.models import User
from billing.models import Invoice, Payment
from hospital.models import (Appointment, Department, Doctor, MedicalRecord, Medicine, Patient, Prescription,
                             PrescriptionItem)

FIRST = ["Wanjiku", "Otieno", "Achieng", "Kamau", "Mwangi", "Njeri", "Kipchoge", "Atieno", "Omondi", "Wambui",
         "Mutua", "Akinyi", "Barasa", "Chebet", "Kiprop", "Naliaka", "Hassan", "Fatuma", "Zawadi", "Baraka"]
LAST = ["Kamau", "Otieno", "Mwangi", "Wekesa", "Njoroge", "Kiplagat", "Ochieng", "Mutiso", "Karanja", "Wafula",
        "Odhiambo", "Kimani", "Chepkoech", "Abdi", "Nyaga", "Onyango", "Maina", "Rotich"]
DEPTS = [("Cardiology", "CARD", "Heart and vascular care"), ("Dermatology", "DERM", "Skin, hair and nail conditions"),
         ("ENT", "ENT", "Ear, nose and throat"), ("Gastroenterology", "GAST", "Digestive system and liver"),
         ("General Medicine", "GENM", "Primary care and general consultations"),
         ("Maternity", "MATE", "Antenatal, delivery and postnatal care"), ("Neurology", "NEUR", "Brain, spine and nervous system"),
         ("Ophthalmology", "OPHT", "Eye and vision care"), ("Orthopedics", "ORTH", "Bones, joints and musculoskeletal care"),
         ("Pediatrics", "PEDI", "Medical care for infants and children"), ("Radiology", "RADI", "X-ray, ultrasound and imaging"),
         ("Mortuary", "MORT", "Mortuary and pathology services")]
SCENARIOS = [
    ("Fever, headache and joint pains for three days", "Uncomplicated malaria", "Artemether-lumefantrine for 3 days; rest and fluids"),
    ("Fever, dry cough and sore throat for four days", "Acute viral upper respiratory tract infection", "Rest, oral fluids and antipyretic"),
    ("Burning chest pain after meals", "Gastro-oesophageal reflux", "Omeprazole 20 mg daily; avoid late heavy meals"),
    ("Elevated blood pressure readings at home", "Hypertension", "Amlodipine 5 mg daily; reduce salt intake"),
    ("Lower abdominal pain and painful urination", "Urinary tract infection", "Ciprofloxacin 500 mg twice daily for 5 days"),
]
MEDS = [("Amoxicillin", "500 mg", "Antibiotics"), ("Ciprofloxacin", "500 mg", "Antibiotics"), ("Paracetamol", "500 mg", "Analgesics"),
        ("Ibuprofen", "400 mg", "Analgesics"), ("Metformin", "500 mg", "Antidiabetics"), ("Amlodipine", "5 mg", "Antihypertensives"),
        ("Omeprazole", "20 mg", "Gastrointestinal"), ("Cetirizine", "10 mg", "Antihistamines"), ("Coartem", "80/480 mg", "Antimalarials"),
        ("Salbutamol inhaler", "2 puffs", "Respiratory"), ("Vitamin D3", "1000 IU", "Supplements"), ("Folic acid", "5 mg", "Supplements")]
SERVICES = [("Consultation", 1500), ("Laboratory tests", 2800), ("Pharmacy", 1900), ("X-ray", 3500), ("Ultrasound scan", 4000)]


class Command(BaseCommand):
    help = "Load demo data (departments, doctors, patients, appointments, records, billing) and an admin user."

    def handle(self, *args, **opts):
        if Department.objects.exists():
            self.stdout.write("Demo data already loaded; nothing to do.")
            return
        rnd = random.Random(7)
        name = lambda: f"{rnd.choice(FIRST)} {rnd.choice(LAST)}"
        phone = lambda: f"07{rnd.randint(10, 99)}{rnd.randint(100000, 999999)}"
        today = timezone.localdate()

        if not User.objects.exists():
            User.objects.create_superuser("admin@example.com", "admin12345", first_name="System", last_name="Admin")
            self.stdout.write("Created admin@example.com / admin12345 (change this password!)")

        doctors = []
        for dname, code, desc in DEPTS:
            dept = Department.objects.create(name=dname, code=code, description=desc)
            docs = [Doctor.objects.create(name=f"Dr. {name()}", department=dept, phone=phone()) for _ in range(2)]
            dept.head_doctor = docs[0].name
            dept.save()
            doctors += docs

        patients = [Patient.objects.create(
            name=name(), gender=rnd.choice(["Male", "Female"]), phone=phone(),
            dob=today - timedelta(days=rnd.randint(365 * 2, 365 * 80)),
            blood_group=rnd.choice(["A+", "A-", "B+", "O+", "O-", "AB+", ""]),
            status="inactive" if rnd.random() < 0.1 else "active") for _ in range(60)]
        active = [p for p in patients if p.status == "active"]
        bookable = [d for d in doctors if d.department.code != "MORT"]

        completed, taken = [], set()
        for _ in range(150):
            doc, off = rnd.choice(bookable), rnd.randint(-60, 40)
            t = f"{rnd.randint(8, 16):02d}:{rnd.choice(['00', '30'])}"
            if (doc.id, off, t) in taken:
                continue
            taken.add((doc.id, off, t))
            status = (rnd.choice(["completed"] * 6 + ["cancelled", "no_show"]) if off < 0
                      else rnd.choice(["scheduled", "scheduled", "confirmed"]))
            a = Appointment.objects.create(patient=rnd.choice(active), doctor=doc, department=doc.department,
                                           date=today + timedelta(days=off), time=t, status=status,
                                           reason=rnd.choice(["Routine check-up", "Persistent headache", "Fever and cough", "Follow-up visit"]))
            if status == "completed":
                completed.append(a)

        for n, name_, strength, cat in [(i, *m) for i, m in enumerate(MEDS)]:
            Medicine.objects.create(name=name_, strength=strength, category=cat)

        for i, a in enumerate(completed):
            sym, dx, tx = rnd.choice(SCENARIOS)
            MedicalRecord.objects.create(
                appointment=a, patient=a.patient, doctor=a.doctor, date=a.date, symptoms=sym, diagnosis=dx, treatment=tx,
                temperature=round(36.1 + rnd.random() * 2.5, 1), blood_pressure=f"{rnd.randint(105, 145)}/{rnd.randint(65, 90)}",
                heart_rate=rnd.randint(60, 100), respiratory_rate=rnd.randint(12, 20), oxygen_saturation=rnd.randint(95, 100),
                weight=round(rnd.uniform(50, 95), 1), height=round(rnd.uniform(150, 188), 1),
                notes="Vitals stable throughout the consultation.", status="archived" if i % 20 == 0 else "active")
            if i < 40:
                rx = Prescription.objects.create(patient=a.patient, doctor=a.doctor, date=a.date, diagnosis=dx)
                for m in rnd.sample(MEDS, rnd.randint(1, 3)):
                    PrescriptionItem.objects.create(prescription=rx, name=m[0], dose=m[1],
                                                    frequency=rnd.choice(["Once daily", "Twice daily", "3 times/day"]),
                                                    days=rnd.choice([3, 5, 7, 10, 14]))
            if i < 40:
                desc, amount = rnd.choice(SERVICES)
                inv = Invoice.objects.create(patient=a.patient, appointment=a, description=desc, amount=amount, date=a.date)
                r = rnd.random()
                paid = amount if r < 0.55 else round(amount * 0.5 / 100) * 100 if r < 0.75 else 0
                if paid:
                    Payment.objects.create(invoice=inv, phone=a.patient.phone, amount=paid, status="success",
                                           checkout_request_id=f"demo-{inv.pk}", completed_at=timezone.now(),
                                           mpesa_receipt="T" + "".join(rnd.choices("ABCDEFGHJKLMNPQRSTUVWXYZ0123456789", k=9)))
                    inv.refresh_status()
        self.stdout.write(self.style.SUCCESS("Demo data loaded."))
