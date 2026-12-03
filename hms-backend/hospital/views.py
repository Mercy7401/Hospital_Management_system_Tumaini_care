from rest_framework import viewsets

from .models import Appointment, Department, Doctor, MedicalRecord, Medicine, Patient, Prescription
from .serializers import (AppointmentSerializer, DepartmentSerializer, DoctorSerializer, MedicalRecordSerializer,
                          MedicineSerializer, PatientSerializer, PrescriptionSerializer)


class EditableViewSet(viewsets.ModelViewSet):
    """List, create and edit. No delete: patient data is deactivated, not erased."""
    http_method_names = ["get", "post", "patch", "head", "options"]


class DepartmentViewSet(EditableViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer


class DoctorViewSet(EditableViewSet):
    queryset = Doctor.objects.select_related("department")
    serializer_class = DoctorSerializer


class PatientViewSet(EditableViewSet):
    queryset = Patient.objects.all()
    serializer_class = PatientSerializer


class AppointmentViewSet(EditableViewSet):
    queryset = Appointment.objects.select_related("patient", "doctor", "department")
    serializer_class = AppointmentSerializer


# Records, prescriptions and medicines are entered in the Django admin for now.
class MedicalRecordViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MedicalRecord.objects.select_related("patient", "doctor__department", "appointment")
    serializer_class = MedicalRecordSerializer


class PrescriptionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Prescription.objects.select_related("patient", "doctor").prefetch_related("items")
    serializer_class = PrescriptionSerializer


class MedicineViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Medicine.objects.all()
    serializer_class = MedicineSerializer
