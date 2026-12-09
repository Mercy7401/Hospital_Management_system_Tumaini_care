# Hand-ordered version of the generated migration: Ward is created first and every
# foreign key is created inline, so TiDB never has to ALTER an existing table to add one.

import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('hospital', '0001_initial'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Ward',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=100, unique=True)),
                ('code', models.CharField(max_length=10, unique=True)),
                ('ward_type', models.CharField(choices=[('general', 'General'), ('icu', 'ICU'), ('maternity', 'Maternity'), ('pediatric', 'Pediatric'), ('surgical', 'Surgical'), ('emergency', 'Emergency'), ('isolation', 'Isolation')], default='general', max_length=12)),
                ('floor', models.CharField(blank=True, help_text="Floor / building, e.g. 'Block A, 2nd floor'", max_length=60)),
                ('status', models.CharField(choices=[('active', 'Active'), ('maintenance', 'Under maintenance'), ('closed', 'Closed')], default='active', max_length=12)),
            ],
            options={
                'ordering': ['name'],
            },
        ),
        migrations.CreateModel(
            name='Bed',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('number', models.CharField(help_text='Room / bay / bed number, unique within the ward', max_length=20)),
                ('bed_type', models.CharField(choices=[('standard', 'Standard'), ('private', 'Private'), ('icu', 'ICU bed'), ('isolation', 'Isolation')], default='standard', max_length=10)),
                ('daily_rate', models.PositiveIntegerField(default=0, help_text='Whole KES per day, used for billing')),
                ('status', models.CharField(choices=[('available', 'Available'), ('occupied', 'Occupied'), ('reserved', 'Reserved'), ('cleaning', 'Cleaning'), ('maintenance', 'Maintenance')], default='available', max_length=12)),
                ('ward', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='beds', to='hospital.ward')),
            ],
            options={
                'ordering': ['ward__name', 'number'],
                'constraints': [models.UniqueConstraint(fields=('ward', 'number'), name='unique_bed_number_per_ward')],
            },
        ),
        migrations.CreateModel(
            name='Admission',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('code', models.CharField(blank=True, editable=False, max_length=20, null=True, unique=True)),
                ('reason', models.CharField(blank=True, max_length=255)),
                ('admitted_at', models.DateTimeField(default=django.utils.timezone.now)),
                ('expected_discharge', models.DateField(blank=True, null=True)),
                ('discharged_at', models.DateTimeField(blank=True, help_text='Empty while the patient is in the bed', null=True)),
                ('doctor', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='admissions', to='hospital.doctor')),
                ('patient', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='admissions', to='hospital.patient')),
                ('bed', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='admissions', to='hospital.bed')),
            ],
            options={
                'ordering': ['-admitted_at'],
            },
        ),
        migrations.CreateModel(
            name='WardStaffAssignment',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('role', models.CharField(choices=[('in_charge', 'Ward in-charge'), ('nurse', 'Nurse'), ('physician', 'Attending physician')], default='nurse', max_length=12)),
                ('shift', models.CharField(choices=[('day', 'Day'), ('night', 'Night'), ('any', 'Any shift')], default='any', max_length=5)),
                ('start_date', models.DateField(default=django.utils.timezone.localdate)),
                ('end_date', models.DateField(blank=True, null=True)),
                ('staff', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='ward_assignments', to=settings.AUTH_USER_MODEL)),
                ('ward', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='staff_assignments', to='hospital.ward')),
            ],
            options={
                'ordering': ['ward__name', '-start_date'],
            },
        ),
    ]