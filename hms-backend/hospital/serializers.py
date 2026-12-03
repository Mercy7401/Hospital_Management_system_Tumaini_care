from rest_framework import serializers

from .models import (Appointment, Department, Doctor, MedicalRecord, Medicine, Patient, Prescription,
                     PrescriptionItem)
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
