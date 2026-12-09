from django.contrib import admin

from .models import (Appointment, Department, Doctor, MedicalRecord, Medicine, Patient, Prescription,
                     PrescriptionItem)


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "head_doctor", "status")
    search_fields = ("name", "code")


@admin.register(Doctor)
class DoctorAdmin(admin.ModelAdmin):
    list_display = ("name", "department", "phone", "status")
    list_filter = ("department", "status")
    search_fields = ("name", "email")


@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "gender", "phone", "blood_group", "status")
    list_filter = ("gender", "status")
    search_fields = ("code", "name", "phone", "email")


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ("code", "date", "time", "patient", "doctor", "department", "status")
    list_filter = ("status", "department", "date")
    search_fields = ("code", "patient__name", "doctor__name")
    autocomplete_fields = ("patient", "doctor")


@admin.register(MedicalRecord)
class MedicalRecordAdmin(admin.ModelAdmin):
    list_display = ("code", "date", "patient", "doctor", "diagnosis", "status")
    list_filter = ("status", "date")
    search_fields = ("code", "patient__name", "diagnosis")
    autocomplete_fields = ("patient", "doctor", "appointment")


@admin.register(Medicine)
class MedicineAdmin(admin.ModelAdmin):
    list_display = ("name", "strength", "category")
    list_filter = ("category",)
    search_fields = ("name",)


class ItemInline(admin.TabularInline):
    model = PrescriptionItem
    extra = 1


@admin.register(Prescription)
class PrescriptionAdmin(admin.ModelAdmin):
    list_display = ("code", "date", "patient", "doctor", "status")
    list_filter = ("status", "date")
    search_fields = ("code", "patient__name")
    autocomplete_fields = ("patient", "doctor")
    inlines = [ItemInline]

