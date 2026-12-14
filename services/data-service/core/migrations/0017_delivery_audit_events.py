from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0016_appointment_pickup_departure_at'),
    ]

    operations = [
        migrations.AddField(
            model_name='appointment',
            name='pickup_departed_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='appointment',
            name='pickup_arrived_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='appointment',
            name='parcel_collected_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='appointment',
            name='delivery_departed_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='appointment',
            name='destination_arrived_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='appointment',
            name='parcel_handed_over_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='adminrecord',
            name='occurred_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
