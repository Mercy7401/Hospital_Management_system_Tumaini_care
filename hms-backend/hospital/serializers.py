from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import (Admission, Appointment, Bed, Department, Doctor, MedicalRecord, Medicine, Patient,
                     Prescription, PrescriptionItem, Ward, WardStaffAssignment)
from .utils import find_or_error

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ["id", "name", "code", "description", "head_doctor", "status"]


class DoctorSerializer(serializers.ModelSerializer):
    department = serializers.SlugRelatedField(slug_field="name", queryset=Department.objects.all())
    department_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = Doctor
        fields = ["id", "name", "department", "department_id", "email", "phone", "status"]


class PatientSerializer(serializers.ModelSerializer):
    class Meta:
        model = Patient
        fields = ["id", "code", "name", "gender", "dob", "phone", "email", "blood_group", "status", "created_at"]
        read_only_fields = ["code", "created_at"]


class AppointmentSerializer(serializers.ModelSerializer):
    # The frontend shows and sends names; the database stores foreign keys.
    patient = serializers.CharField(source="patient.name", read_only=True)
    patient_code = serializers.CharField(source="patient.code", read_only=True)
    doctor = serializers.CharField(source="doctor.name", read_only=True)
    department = serializers.CharField(source="department.name", read_only=True)
    time = serializers.TimeField(format="%H:%M", input_formats=["%H:%M", "%H:%M:%S"])

    class Meta:
        model = Appointment
        fields = ["id", "code", "date", "time", "patient", "patient_code", "doctor", "department",
                  "reason", "status", "booked_at", "updated_at"]
        read_only_fields = ["code", "booked_at", "updated_at"]

    def validate(self, attrs):
        d, inst = self.initial_data, self.instance
        if inst is None or "patient" in d or "patient_code" in d:
            lookup = {"code": d["patient_code"]} if d.get("patient_code") else {"name": d.get("patient", "")}
            attrs["patient"] = find_or_error(Patient, "patient", **lookup)
        if inst is None or "doctor" in d:
            attrs["doctor"] = find_or_error(Doctor, "doctor", name=d.get("doctor", ""))
        if inst is None or "department" in d:
            attrs["department"] = find_or_error(Department, "department", name=d.get("department", ""))

        doctor = attrs.get("doctor") or inst.doctor
        date = attrs.get("date") or inst.date
        time = attrs.get("time") or inst.time
        status = attrs.get("status") or (inst.status if inst else "scheduled")
        if status in Appointment.HOLDS_SLOT:
            clash = Appointment.objects.filter(doctor=doctor, date=date, time=time, status__in=Appointment.HOLDS_SLOT)
            if inst:
                clash = clash.exclude(pk=inst.pk)
            if clash.exists():
                raise serializers.ValidationError("This doctor already has an appointment at that time.")
        return attrs


class MedicalRecordSerializer(serializers.ModelSerializer):
    patient = serializers.CharField(source="patient.name", read_only=True)
    patient_code = serializers.CharField(source="patient.code", read_only=True)
    dob = serializers.DateField(source="patient.dob", read_only=True)
    gender = serializers.CharField(source="patient.gender", read_only=True)
    doctor = serializers.CharField(source="doctor.name", read_only=True)
    specialization = serializers.CharField(source="doctor.department.name", read_only=True)
    appointment = serializers.SerializerMethodField()
    follow_up = serializers.SerializerMethodField()
    vitals = serializers.SerializerMethodField()

    class Meta:
        model = MedicalRecord
        fields = ["id", "code", "date", "patient", "patient_code", "dob", "gender", "doctor", "specialization",
                  "appointment", "symptoms", "vitals", "diagnosis", "treatment", "notes", "follow_up",
                  "recorded_at", "status"]

    def get_appointment(self, obj):
        return obj.appointment.code if obj.appointment else ""

    def get_follow_up(self, obj):
        return obj.follow_up_date.isoformat() if obj.follow_up_date else ""

    def get_vitals(self, obj):
        return {"temperature": obj.temperature, "blood_pressure": obj.blood_pressure, "heart_rate": obj.heart_rate,
                "respiratory_rate": obj.respiratory_rate, "oxygen_saturation": obj.oxygen_saturation,
                "weight": obj.weight, "height": obj.height}


class MedicineSerializer(serializers.ModelSerializer):
    class Meta:
        model = Medicine
        fields = ["id", "name", "strength", "category"]


class PrescriptionItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrescriptionItem
        fields = ["name", "dose", "frequency", "days"]


class PrescriptionSerializer(serializers.ModelSerializer):
    patient = serializers.CharField(source="patient.name", read_only=True)
    patient_code = serializers.CharField(source="patient.code", read_only=True)
    doctor = serializers.CharField(source="doctor.name", read_only=True)
    items = PrescriptionItemSerializer(many=True, read_only=True)

    class Meta:
        model = Prescription
        fields = ["id", "code", "date", "patient", "patient_code", "doctor", "diagnosis", "items", "status"]

class WardSerializer(serializers.ModelSerializer):
    total_beds = serializers.SerializerMethodField()
    occupied_beds = serializers.SerializerMethodField()
    available_beds = serializers.SerializerMethodField()

    class Meta:
        model = Ward
        fields = ["id", "name", "code", "ward_type", "floor", "status", "total_beds", "occupied_beds", "available_beds"]

    # The viewset annotates counts (one query); fall back to the model properties otherwise.
    def get_total_beds(self, obj):
        v = getattr(obj, "n_total", None)
        return v if v is not None else obj.total_beds

    def get_occupied_beds(self, obj):
        v = getattr(obj, "n_occupied", None)
        return v if v is not None else obj.occupied_beds

    def get_available_beds(self, obj):
        v = getattr(obj, "n_available", None)
        return v if v is not None else obj.available_beds


class BedSerializer(serializers.ModelSerializer):
    ward = serializers.SlugRelatedField(slug_field="name", queryset=Ward.objects.all())
    ward_id = serializers.IntegerField(read_only=True)
    label = serializers.SerializerMethodField()
    patient = serializers.SerializerMethodField()
    admission_id = serializers.SerializerMethodField()

    class Meta:
        model = Bed
        fields = ["id", "ward", "ward_id", "number", "bed_type", "daily_rate", "status", "label", "patient", "admission_id"]

    def _open(self, obj):
        stays = getattr(obj, "open_admissions", None)
        if stays is None:
            stays = list(obj.admissions.filter(discharged_at__isnull=True).select_related("patient"))
        return stays[0] if stays else None

    def get_label(self, obj):
        return f"{obj.ward.code}-{obj.number}"

    def get_patient(self, obj):
        a = self._open(obj)
        return a.patient.name if a else ""

    def get_admission_id(self, obj):
        a = self._open(obj)
        return a.id if a else None

    def validate(self, attrs):
        new = attrs.get("status")
        if new == "occupied" and (self.instance is None or self.instance.status != "occupied"):
            raise serializers.ValidationError("A bed becomes occupied by admitting a patient to it.")
        if new and self.instance and new != self.instance.status and self._open(self.instance):
            raise serializers.ValidationError("This bed has a patient. Discharge or transfer them first.")
        return attrs


class AdmissionSerializer(serializers.ModelSerializer):
    patient = serializers.CharField(source="patient.name", read_only=True)
    patient_code = serializers.CharField(source="patient.code", read_only=True)
    bed = serializers.PrimaryKeyRelatedField(queryset=Bed.objects.select_related("ward"))
    bed_label = serializers.SerializerMethodField()
    ward = serializers.CharField(source="bed.ward.name", read_only=True)
    doctor = serializers.SerializerMethodField()
    active = serializers.BooleanField(source="is_active", read_only=True)
    days = serializers.IntegerField(source="stay_days", read_only=True)
    charge = serializers.IntegerField(source="bed_charge", read_only=True)

    class Meta:
        model = Admission
        fields = ["id", "code", "patient", "patient_code", "bed", "bed_label", "ward", "doctor", "reason",
                  "admitted_at", "expected_discharge", "discharged_at", "active", "days", "charge"]
        read_only_fields = ["code", "admitted_at", "discharged_at"]

    def get_bed_label(self, obj):
        return f"{obj.bed.ward.code}-{obj.bed.number}"

    def get_doctor(self, obj):
        return obj.doctor.name if obj.doctor else ""

    def validate(self, attrs):
        d = self.initial_data
        lookup = {"code": d["patient_code"]} if d.get("patient_code") else {"name": d.get("patient", "")}
        attrs["patient"] = find_or_error(Patient, "patient", **lookup)
        if d.get("doctor"):
            attrs["doctor"] = find_or_error(Doctor, "doctor", name=d["doctor"])
        return attrs

    def create(self, validated_data):
        try:
            return super().create(validated_data)
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.messages)


class WardStaffSerializer(serializers.ModelSerializer):
    ward = serializers.CharField(source="ward.name", read_only=True)
    staff = serializers.CharField(source="staff.email", read_only=True)
    role_label = serializers.CharField(source="get_role_display", read_only=True)

    class Meta:
        model = WardStaffAssignment
        fields = ["id", "ward", "staff", "role", "role_label", "shift", "start_date", "end_date"]
