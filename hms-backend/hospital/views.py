from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Count, Prefetch, Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import (Admission, Appointment, Bed, Department, Doctor, MedicalRecord, Medicine, Patient,
                     Prescription, Ward, WardStaffAssignment)
from .serializers import (AdmissionSerializer, AppointmentSerializer, BedSerializer, DepartmentSerializer,
                          DoctorSerializer, MedicalRecordSerializer, MedicineSerializer, PatientSerializer,
                          PrescriptionSerializer, WardSerializer, WardStaffSerializer)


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


class WardViewSet(EditableViewSet):
    queryset = Ward.objects.annotate(
        n_total=Count("beds", filter=Q(beds__status__in=["available", "occupied", "reserved", "cleaning"])),
        n_occupied=Count("beds", filter=Q(beds__status="occupied")),
        n_available=Count("beds", filter=Q(beds__status="available")),
    )
    serializer_class = WardSerializer


class BedViewSet(EditableViewSet):
    queryset = Bed.objects.select_related("ward").prefetch_related(
        Prefetch("admissions",
                 queryset=Admission.objects.filter(discharged_at__isnull=True).select_related("patient"),
                 to_attr="open_admissions"))
    serializer_class = BedSerializer


class AdmissionViewSet(viewsets.ModelViewSet):
    """Admit = POST. Discharge and transfer are actions, so old stays are closed, never edited or deleted."""
    http_method_names = ["get", "post", "head", "options"]
    queryset = Admission.objects.select_related("patient", "bed__ward", "doctor")
    serializer_class = AdmissionSerializer

    @action(detail=True, methods=["post"])
    def discharge(self, request, pk=None):
        adm = self.get_object()
        if adm.discharged_at:
            return Response({"detail": "This patient is already discharged."}, status=400)
        adm.discharged_at = timezone.now()
        adm.save()
        return Response(self.get_serializer(adm).data)

    @action(detail=True, methods=["post"])
    def transfer(self, request, pk=None):
        adm = self.get_object()
        if adm.discharged_at:
            return Response({"detail": "This stay is already closed."}, status=400)
        try:
            bed = Bed.objects.get(pk=int(request.data.get("bed")))
        except (TypeError, ValueError, Bed.DoesNotExist):
            return Response({"detail": "Choose a bed to transfer to."}, status=400)
        try:
            with transaction.atomic():
                adm.discharged_at = timezone.now()
                adm.save()
                new = Admission(patient=adm.patient, bed=bed, doctor=adm.doctor, reason=adm.reason,
                                expected_discharge=adm.expected_discharge)
                new.save()
        except DjangoValidationError as e:
            return Response({"detail": e.messages[0]}, status=400)
        return Response(self.get_serializer(new).data, status=201)


class WardStaffViewSet(viewsets.ReadOnlyModelViewSet):
    # Rosters are entered in the Django admin for now.
    queryset = WardStaffAssignment.objects.select_related("ward", "staff")
    serializer_class = WardStaffSerializer
