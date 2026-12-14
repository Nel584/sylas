from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0013_providerprofile_vehicle_make_model_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='appointment',
            name='used_transport_mode',
            field=models.CharField(blank=True, choices=[('motorcycle', 'Moto'), ('car', 'Voiture'), ('bicycle', 'Vélo')], max_length=20),
        ),
        migrations.AddField(
            model_name='appointment',
            name='used_vehicle_make_model',
            field=models.CharField(blank=True, max_length=140),
        ),
        migrations.AddField(
            model_name='appointment',
            name='used_vehicle_registration',
            field=models.CharField(blank=True, max_length=80),
        ),
        migrations.AddField(
            model_name='appointment',
            name='used_vehicle_verification_status',
            field=models.CharField(blank=True, choices=[('unverified', 'Non vérifié'), ('verified', 'Vérifié'), ('incomplete', 'À compléter')], max_length=20),
        ),
        migrations.AddField(
            model_name='appointment',
            name='used_vehicle_verified_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='appointment',
            name='used_vehicle_verification_note',
            field=models.CharField(blank=True, max_length=300),
        ),
        migrations.AddField(
            model_name='appointment',
            name='used_vehicle_document_recorded',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='appointment',
            name='used_driver_license_recorded',
            field=models.BooleanField(default=False),
        ),
    ]
