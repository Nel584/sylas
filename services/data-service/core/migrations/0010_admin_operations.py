import uuid
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0009_appointment_destination_address_and_more'),
    ]

    operations = [
        migrations.AlterField(
            model_name='appointment',
            name='status',
            field=models.CharField(choices=[('pending', 'Pending'), ('confirmed', 'Confirmed'), ('in_progress', 'In progress'), ('completion_requested', 'Completion requested'), ('completed', 'Completed'), ('failed', 'Failed'), ('cancelled', 'Cancelled')], default='pending', max_length=20),
        ),
        migrations.AddField(model_name='appointment', name='actual_start_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='appointment', name='actual_end_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='appointment', name='assigned_vehicle', field=models.CharField(blank=True, max_length=160)),
        migrations.CreateModel(
            name='AppointmentStatusHistory',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('status', models.CharField(choices=[('pending', 'Pending'), ('confirmed', 'Confirmed'), ('in_progress', 'In progress'), ('completion_requested', 'Completion requested'), ('completed', 'Completed'), ('failed', 'Failed'), ('cancelled', 'Cancelled')], max_length=24)),
                ('changed_at', models.DateTimeField(auto_now_add=True)),
                ('note', models.CharField(blank=True, max_length=500)),
                ('appointment', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='status_history', to='core.appointment')),
                ('changed_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='appointment_status_changes', to='core.user')),
            ],
            options={'ordering': ['changed_at', 'id']},
        ),
        migrations.CreateModel(
            name='AdminRecord',
            fields=[
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('record_type', models.CharField(choices=[('incident', 'Incident'), ('expense', 'Dépense'), ('complaint', 'Plainte'), ('vehicle', 'Véhicule'), ('vehicle_maintenance', 'Entretien véhicule'), ('absence', 'Absence'), ('compensation', 'Rémunération'), ('churn', 'Départ client'), ('corrective_action', 'Action corrective'), ('invoice_payment', 'Facturation / encaissement'), ('rating', 'Évaluation')], db_index=True, max_length=32)),
                ('title', models.CharField(max_length=180)),
                ('data', models.JSONField(blank=True, default=dict)),
                ('appointment', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='admin_records', to='core.appointment')),
                ('created_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='created_admin_records', to='core.user')),
                ('subject_user', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='admin_records', to='core.user')),
            ],
            options={'ordering': ['-created_at']},
        ),
        migrations.AddIndex(model_name='adminrecord', index=models.Index(fields=['record_type', 'created_at'], name='core_adminr_record__d90013_idx')),
    ]
