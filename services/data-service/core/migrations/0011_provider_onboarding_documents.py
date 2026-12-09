from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0010_admin_operations'),
    ]

    operations = [
        migrations.AddField(
            model_name='providerprofile',
            name='transport_modes',
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='identity_document',
            field=models.FileField(blank=True, max_length=255, upload_to='private/provider-documents/'),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='identity_document_name',
            field=models.CharField(blank=True, max_length=180),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='identity_document_content_type',
            field=models.CharField(blank=True, max_length=100),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='identity_photo',
            field=models.FileField(blank=True, max_length=255, upload_to='private/provider-documents/'),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='identity_photo_name',
            field=models.CharField(blank=True, max_length=180),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='identity_photo_content_type',
            field=models.CharField(blank=True, max_length=100),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='driver_license_document',
            field=models.FileField(blank=True, max_length=255, upload_to='private/provider-documents/'),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='driver_license_document_name',
            field=models.CharField(blank=True, max_length=180),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='driver_license_document_content_type',
            field=models.CharField(blank=True, max_length=100),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='motorcycle_document',
            field=models.FileField(blank=True, max_length=255, upload_to='private/provider-documents/'),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='motorcycle_document_name',
            field=models.CharField(blank=True, max_length=180),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='motorcycle_document_content_type',
            field=models.CharField(blank=True, max_length=100),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='car_document',
            field=models.FileField(blank=True, max_length=255, upload_to='private/provider-documents/'),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='car_document_name',
            field=models.CharField(blank=True, max_length=180),
        ),
        migrations.AddField(
            model_name='providerprofile',
            name='car_document_content_type',
            field=models.CharField(blank=True, max_length=100),
        ),
    ]
