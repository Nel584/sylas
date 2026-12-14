from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0017_delivery_audit_events'),
    ]

    operations = [
        migrations.AddField(
            model_name='appointment',
            name='requested_transport_mode',
            field=models.CharField(
                blank=True,
                choices=[('motorcycle', 'Moto'), ('car', 'Voiture'), ('bicycle', 'Vélo')],
                default='',
                max_length=20,
            ),
            preserve_default=False,
        ),
    ]
