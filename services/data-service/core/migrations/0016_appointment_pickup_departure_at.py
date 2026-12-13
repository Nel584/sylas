from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0015_appointment_delivery_departure_weather'),
    ]

    operations = [
        migrations.AddField(
            model_name='appointment',
            name='pickup_departure_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
