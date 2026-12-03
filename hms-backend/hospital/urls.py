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

urlpatterns = router.urls
