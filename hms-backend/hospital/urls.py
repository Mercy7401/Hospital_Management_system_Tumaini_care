from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("departments", views.DepartmentViewSet)
router.register("doctors", views.DoctorViewSet)
router.register("patients", views.PatientViewSet)
router.register("appointments", views.AppointmentViewSet)
router.register("medical-records", views.MedicalRecordViewSet)
router.register("prescriptions", views.PrescriptionViewSet)
router.register("medicines", views.MedicineViewSet)
router.register("wards", views.WardViewSet)
router.register("beds", views.BedViewSet)
router.register("admissions", views.AdmissionViewSet)
router.register("ward-staff", views.WardStaffViewSet)

urlpatterns = router.urls