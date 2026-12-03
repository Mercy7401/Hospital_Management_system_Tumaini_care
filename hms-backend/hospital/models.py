from django.db import models
from django.utils import timezone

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
