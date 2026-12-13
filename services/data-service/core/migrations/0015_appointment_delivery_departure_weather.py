from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0014_appointment_vehicle_snapshot'),
    ]

    operations = [
        migrations.AddField(
            model_name='appointment',
            name='pickup_departure_weather',
            field=models.CharField(blank=True, max_length=200),
        ),
        migrations.AddField(
            model_name='appointment',
            name='delivery_departure_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='appointment',
            name='delivery_departure_weather',
            field=models.CharField(blank=True, max_length=200),
        ),
    ]
