from django.db import models
from django.utils import timezone
from django.conf import settings
from django.core.exceptions import ValidationError

ACTIVE = [("active", "Active"), ("inactive", "Inactive")]


class CodedModel(models.Model):
    """Adds a human-friendly code such as PAT-2026-00096, set right after the first save."""
    CODE_PREFIX = ""
    code = models.CharField(max_length=20, unique=True, null=True, blank=True, editable=False)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.code:
            self.code = f"{self.CODE_PREFIX}-{timezone.now().year}-{self.pk:05d}"
            type(self).objects.filter(pk=self.pk).update(code=self.code)


class Department(models.Model):
    name = models.CharField(max_length=100, unique=True)
    code = models.CharField(max_length=10, unique=True)
    description = models.CharField(max_length=255, blank=True)
    head_doctor = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=10, choices=ACTIVE, default="active")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Doctor(models.Model):
    name = models.CharField(max_length=100)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="doctors")
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    status = models.CharField(max_length=10, choices=ACTIVE, default="active")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Patient(CodedModel):
    CODE_PREFIX = "PAT"
    GENDERS = [("Male", "Male"), ("Female", "Female")]
    name = models.CharField(max_length=120)
    gender = models.CharField(max_length=10, choices=GENDERS)
    dob = models.DateField()
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)
    blood_group = models.CharField(max_length=3, blank=True)
    status = models.CharField(max_length=10, choices=ACTIVE, default="active")
    created_at = models.DateField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return f"{self.name} ({self.code})"


class Appointment(CodedModel):
    CODE_PREFIX = "APT"
    STATUSES = [("scheduled", "Scheduled"), ("confirmed", "Confirmed"), ("completed", "Completed"),
                ("cancelled", "Cancelled"), ("no_show", "No show")]
    HOLDS_SLOT = ("scheduled", "confirmed")

    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="appointments")
    doctor = models.ForeignKey(Doctor, on_delete=models.PROTECT, related_name="appointments")
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="appointments")
    date = models.DateField()
    time = models.TimeField()
    reason = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=12, choices=STATUSES, default="scheduled")
    booked_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-time"]
        indexes = [models.Index(fields=["date", "status"])]

    def __str__(self):
        return self.code or f"Appointment {self.pk}"


class MedicalRecord(CodedModel):
    CODE_PREFIX = "REC"
    appointment = models.OneToOneField(Appointment, null=True, blank=True, on_delete=models.SET_NULL, related_name="record")
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="records")
    doctor = models.ForeignKey(Doctor, on_delete=models.PROTECT, related_name="records")
    date = models.DateField(default=timezone.localdate)
    symptoms = models.TextField()
    temperature = models.FloatField(null=True, blank=True)
    blood_pressure = models.CharField(max_length=7, blank=True)
    heart_rate = models.PositiveSmallIntegerField(null=True, blank=True)
    respiratory_rate = models.PositiveSmallIntegerField(null=True, blank=True)
    oxygen_saturation = models.PositiveSmallIntegerField(null=True, blank=True)
    weight = models.FloatField(null=True, blank=True)
    height = models.FloatField(null=True, blank=True)
    diagnosis = models.CharField(max_length=255)
    treatment = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    follow_up_date = models.DateField(null=True, blank=True)
    recorded_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=10, choices=[("active", "Active"), ("archived", "Archived")], default="active")

    class Meta:
        ordering = ["-date", "-id"]


class Medicine(models.Model):
    name = models.CharField(max_length=100)
    strength = models.CharField(max_length=40, blank=True)
    category = models.CharField(max_length=60)

    class Meta:
        ordering = ["category", "name"]

    def __str__(self):
        return f"{self.name} {self.strength}".strip()


class Prescription(CodedModel):
    CODE_PREFIX = "RX"
    STATUSES = [("issued", "Issued"), ("dispensed", "Dispensed"), ("cancelled", "Cancelled")]
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="prescriptions")
    doctor = models.ForeignKey(Doctor, on_delete=models.PROTECT, related_name="prescriptions")
    date = models.DateField(default=timezone.localdate)
    diagnosis = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=STATUSES, default="issued")

    class Meta:
        ordering = ["-date", "-id"]


class PrescriptionItem(models.Model):
    prescription = models.ForeignKey(Prescription, on_delete=models.CASCADE, related_name="items")
    name = models.CharField(max_length=100)
    dose = models.CharField(max_length=40, blank=True)
    frequency = models.CharField(max_length=60)
    days = models.PositiveSmallIntegerField()

class Ward(models.Model):
    TYPES = [("general", "General"), ("icu", "ICU"), ("maternity", "Maternity"), ("pediatric", "Pediatric"),
             ("surgical", "Surgical"), ("emergency", "Emergency"), ("isolation", "Isolation")]
    STATUSES = [("active", "Active"), ("maintenance", "Under maintenance"), ("closed", "Closed")]

    name = models.CharField(max_length=100, unique=True)
    code = models.CharField(max_length=10, unique=True)
    ward_type = models.CharField(max_length=12, choices=TYPES, default="general")
    floor = models.CharField(max_length=60, blank=True, help_text="Floor / building, e.g. 'Block A, 2nd floor'")
    status = models.CharField(max_length=12, choices=STATUSES, default="active")

    class Meta:
        ordering = ["name"]

    @property
    def total_beds(self):
        return self.beds.exclude(status="maintenance").count()

    @property
    def occupied_beds(self):
        return self.beds.filter(status="occupied").count()

    @property
    def available_beds(self):
        return self.beds.filter(status="available").count()

    def __str__(self):
        return f"{self.name} ({self.code})"


class Bed(models.Model):
    TIERS = [("standard", "Standard"), ("private", "Private"), ("icu", "ICU bed"), ("isolation", "Isolation")]
    STATUSES = [("available", "Available"), ("occupied", "Occupied"), ("reserved", "Reserved"),
                ("cleaning", "Cleaning"), ("maintenance", "Maintenance")]

    ward = models.ForeignKey(Ward, on_delete=models.PROTECT, related_name="beds")
    number = models.CharField(max_length=20, help_text="Room / bay / bed number, unique within the ward")
    bed_type = models.CharField(max_length=10, choices=TIERS, default="standard")
    daily_rate = models.PositiveIntegerField(default=0, help_text="Whole KES per day, used for billing")
    status = models.CharField(max_length=12, choices=STATUSES, default="available")

    class Meta:
        ordering = ["ward__name", "number"]
        constraints = [models.UniqueConstraint(fields=["ward", "number"], name="unique_bed_number_per_ward")]

    def __str__(self):
        return f"{self.ward.code}-{self.number}"


class Admission(CodedModel):
    """One stay in one bed. A transfer closes this row and opens a new one, so history is never overwritten."""
    CODE_PREFIX = "ADM"

    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="admissions")
    bed = models.ForeignKey(Bed, on_delete=models.PROTECT, related_name="admissions")
    doctor = models.ForeignKey(Doctor, null=True, blank=True, on_delete=models.SET_NULL, related_name="admissions")
    reason = models.CharField(max_length=255, blank=True)
    admitted_at = models.DateTimeField(default=timezone.now)
    expected_discharge = models.DateField(null=True, blank=True)
    discharged_at = models.DateTimeField(null=True, blank=True, help_text="Empty while the patient is in the bed")

    class Meta:
        ordering = ["-admitted_at"]

    @property
    def is_active(self):
        return self.discharged_at is None

    def clean(self):
        if self.discharged_at is None:
            open_stays = Admission.objects.filter(discharged_at__isnull=True).exclude(pk=self.pk)
            if open_stays.filter(bed=self.bed).exists():
                raise ValidationError("This bed is already occupied.")
            if open_stays.filter(patient=self.patient).exists():
                raise ValidationError("This patient is already admitted. Transfer or discharge them first.")
            if self.bed.status in ("maintenance", "cleaning"):
                raise ValidationError(f"This bed is not available (status: {self.bed.status}).")

    def save(self, *args, **kwargs):
        self.clean()
        super().save(*args, **kwargs)
        self.bed.status = "occupied" if self.discharged_at is None else "cleaning"
        self.bed.save(update_fields=["status"])

    def stay_days(self):
        end = self.discharged_at or timezone.now()
        return max(1, (end.date() - self.admitted_at.date()).days)

    def bed_charge(self):
        return self.stay_days() * self.bed.daily_rate

    def __str__(self):
        return self.code or f"Admission {self.pk}"


class WardStaffAssignment(models.Model):
    ROLES = [("in_charge", "Ward in-charge"), ("nurse", "Nurse"), ("physician", "Attending physician")]
    SHIFTS = [("day", "Day"), ("night", "Night"), ("any", "Any shift")]

    ward = models.ForeignKey(Ward, on_delete=models.CASCADE, related_name="staff_assignments")
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="ward_assignments")
    role = models.CharField(max_length=12, choices=ROLES, default="nurse")
    shift = models.CharField(max_length=5, choices=SHIFTS, default="any")
    start_date = models.DateField(default=timezone.localdate)
    end_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["ward__name", "-start_date"]

    def __str__(self):
        return f"{self.staff} - {self.get_role_display()} @ {self.ward.code}"
