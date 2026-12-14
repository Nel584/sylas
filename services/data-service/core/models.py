import uuid
from django.db import models
from django.db.models import Q
from django.utils import timezone

class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    class Meta:
        abstract = True

class User(TimeStampedModel):
    ROLE_CHOICES = [('customer', 'Customer'), ('provider', 'Provider'), ('enterprise', 'Enterprise'), ('admin', 'Admin')]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=120)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=16, unique=True, null=True, blank=True)
    password_hash = models.CharField(max_length=255)
    token_version = models.PositiveIntegerField(default=0)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='customer')
    city = models.CharField(max_length=80)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.email

class PasswordResetChallenge(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='password_reset_challenges')
    code_hash = models.CharField(max_length=64)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    verified_at = models.DateTimeField(null=True, blank=True)
    reset_token_hash = models.CharField(max_length=64, blank=True)
    reset_expires_at = models.DateTimeField(null=True, blank=True)
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=['user', 'created_at'])]

class AuthOtpChallenge(TimeStampedModel):
    KIND_CHOICES = [('register', 'Register')]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    kind = models.CharField(max_length=10, choices=KIND_CHOICES)
    email = models.EmailField()
    name = models.CharField(max_length=120, blank=True)
    phone = models.CharField(max_length=16, blank=True)
    role = models.CharField(max_length=20, choices=User.ROLE_CHOICES, default='customer')
    city = models.CharField(max_length=80, blank=True)
    password_hash = models.CharField(max_length=255, blank=True)
    code_hash = models.CharField(max_length=64)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    consumed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=['email', 'created_at']), models.Index(fields=['phone', 'created_at'])]

class Category(TimeStampedModel):
    id = models.SlugField(primary_key=True, max_length=60)
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    icon = models.CharField(max_length=80, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name

class ProviderProfile(TimeStampedModel):
    VEHICLE_VERIFICATION_CHOICES = [
        ('unverified', 'Non vérifié'),
        ('verified', 'Vérifié'),
        ('incomplete', 'À compléter'),
    ]
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='provider_profile')
    business_name = models.CharField(max_length=140)
    bio = models.TextField(blank=True)
    verified = models.BooleanField(default=False)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    review_count = models.PositiveIntegerField(default=0)
    service_radius_km = models.PositiveIntegerField(default=15)
    transport_modes = models.JSONField(default=list, blank=True)
    vehicle_make_model = models.CharField(max_length=140, blank=True)
    vehicle_registration = models.CharField(max_length=80, blank=True)
    vehicle_verification_status = models.CharField(max_length=20, choices=VEHICLE_VERIFICATION_CHOICES, default='unverified')
    vehicle_verified_at = models.DateTimeField(null=True, blank=True)
    vehicle_verification_note = models.CharField(max_length=300, blank=True)
    identity_document = models.FileField(upload_to='private/provider-documents/', blank=True, max_length=255)
    identity_document_name = models.CharField(max_length=180, blank=True)
    identity_document_content_type = models.CharField(max_length=100, blank=True)
    identity_photo = models.FileField(upload_to='private/provider-documents/', blank=True, max_length=255)
    identity_photo_name = models.CharField(max_length=180, blank=True)
    identity_photo_content_type = models.CharField(max_length=100, blank=True)
    driver_license_document = models.FileField(upload_to='private/provider-documents/', blank=True, max_length=255)
    driver_license_document_name = models.CharField(max_length=180, blank=True)
    driver_license_document_content_type = models.CharField(max_length=100, blank=True)
    motorcycle_document = models.FileField(upload_to='private/provider-documents/', blank=True, max_length=255)
    motorcycle_document_name = models.CharField(max_length=180, blank=True)
    motorcycle_document_content_type = models.CharField(max_length=100, blank=True)
    car_document = models.FileField(upload_to='private/provider-documents/', blank=True, max_length=255)
    car_document_name = models.CharField(max_length=180, blank=True)
    car_document_content_type = models.CharField(max_length=100, blank=True)
    last_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_location_accuracy_m = models.PositiveIntegerField(null=True, blank=True)
    last_location_updated_at = models.DateTimeField(null=True, blank=True)

class EnterpriseProfile(TimeStampedModel):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='enterprise_profile')
    business_name = models.CharField(max_length=140)
    sector = models.CharField(max_length=100, blank=True)
    rccm = models.CharField(max_length=80, blank=True)
    founded_on = models.DateField(null=True, blank=True)
    description = models.TextField(blank=True)
    phone = models.CharField(max_length=16, blank=True)
    email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    business_days = models.CharField(max_length=100, blank=True)
    opens_at = models.TimeField(null=True, blank=True)
    closes_at = models.TimeField(null=True, blank=True)
    website = models.URLField(blank=True)
    logo_url = models.URLField(blank=True)
    cover_url = models.URLField(blank=True)
    verified = models.BooleanField(default=False)

class WithdrawalRequest(TimeStampedModel):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('paid', 'Paid'),
        ('rejected', 'Rejected'),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.ForeignKey(User, on_delete=models.PROTECT, related_name='withdrawal_requests')
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payout_phone = models.CharField(max_length=16)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='pending')
    admin_note = models.CharField(max_length=500, blank=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

class Service(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.ForeignKey(User, on_delete=models.CASCADE, related_name='services', limit_choices_to={'role': 'provider'})
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name='services')
    title = models.CharField(max_length=160)
    description = models.TextField()
    city = models.CharField(max_length=80)
    price = models.DecimalField(max_digits=12, decimal_places=2)
    price_unit = models.CharField(max_length=50, default='visit')
    duration_minutes = models.PositiveIntegerField(default=60)
    image_url = models.URLField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['-created_at']

class Appointment(TimeStampedModel):
    STATUS_CHOICES = [('pending','Pending'),('confirmed','Confirmed'),('in_progress','In progress'),('completion_requested','Completion requested'),('completed','Completed'),('failed','Failed'),('cancelled','Cancelled')]
    PACKAGE_TYPE_CHOICES = [
        ('document', 'Document'),
        ('small', 'Petit colis'),
        ('medium', 'Colis moyen'),
        ('large', 'Colis volumineux'),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    service = models.ForeignKey(Service, on_delete=models.PROTECT, related_name='appointments')
    customer = models.ForeignKey(User, on_delete=models.PROTECT, related_name='customer_appointments')
    provider = models.ForeignKey(User, on_delete=models.PROTECT, related_name='provider_appointments')
    date = models.DateField()
    time = models.TimeField()
    address = models.TextField()
    notes = models.TextField(blank=True)
    pickup_contact_name = models.CharField(max_length=120, blank=True)
    pickup_contact_phone = models.CharField(max_length=20, blank=True)
    pickup_city = models.CharField(max_length=100, blank=True)
    pickup_district = models.CharField(max_length=120, blank=True)
    pickup_address = models.CharField(max_length=500, blank=True)
    pickup_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    pickup_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    recipient_name = models.CharField(max_length=120, blank=True)
    recipient_phone = models.CharField(max_length=20, blank=True)
    destination_city = models.CharField(max_length=100, blank=True)
    destination_district = models.CharField(max_length=120, blank=True)
    destination_address = models.CharField(max_length=500, blank=True)
    destination_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    destination_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    package_type = models.CharField(max_length=12, choices=PACKAGE_TYPE_CHOICES, blank=True)
    requested_transport_mode = models.CharField(max_length=20, choices=[('motorcycle', 'Moto'), ('car', 'Voiture'), ('bicycle', 'Vélo')], blank=True)
    # Delivery audit events are recorded by the server when the assigned
    # courier performs each action. Keep these separate from the older,
    # administrator-editable operational timestamps below.
    pickup_departed_at = models.DateTimeField(null=True, blank=True)
    pickup_arrived_at = models.DateTimeField(null=True, blank=True)
    parcel_collected_at = models.DateTimeField(null=True, blank=True)
    delivery_departed_at = models.DateTimeField(null=True, blank=True)
    destination_arrived_at = models.DateTimeField(null=True, blank=True)
    parcel_handed_over_at = models.DateTimeField(null=True, blank=True)
    pickup_departure_at = models.DateTimeField(null=True, blank=True)
    actual_start_at = models.DateTimeField(null=True, blank=True)
    pickup_departure_weather = models.CharField(max_length=200, blank=True)
    delivery_departure_at = models.DateTimeField(null=True, blank=True)
    delivery_departure_weather = models.CharField(max_length=200, blank=True)
    actual_end_at = models.DateTimeField(null=True, blank=True)
    assigned_vehicle = models.CharField(max_length=160, blank=True)
    used_transport_mode = models.CharField(max_length=20, choices=[('motorcycle', 'Moto'), ('car', 'Voiture'), ('bicycle', 'Vélo')], blank=True)
    used_vehicle_make_model = models.CharField(max_length=140, blank=True)
    used_vehicle_registration = models.CharField(max_length=80, blank=True)
    used_vehicle_verification_status = models.CharField(max_length=20, choices=ProviderProfile.VEHICLE_VERIFICATION_CHOICES, blank=True)
    used_vehicle_verified_at = models.DateTimeField(null=True, blank=True)
    used_vehicle_verification_note = models.CharField(max_length=300, blank=True)
    used_vehicle_document_recorded = models.BooleanField(default=False)
    used_driver_license_recorded = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    class Meta:
        ordering = ['-date', '-time']
        constraints = [
            models.UniqueConstraint(fields=['provider', 'date', 'time'], condition=~Q(status='cancelled'), name='unique_active_provider_slot')
        ]

class AppointmentStatusHistory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    appointment = models.ForeignKey(Appointment, on_delete=models.CASCADE, related_name='status_history')
    status = models.CharField(max_length=24, choices=Appointment.STATUS_CHOICES)
    changed_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='appointment_status_changes')
    changed_at = models.DateTimeField(auto_now_add=True)
    note = models.CharField(max_length=500, blank=True)

    class Meta:
        ordering = ['changed_at', 'id']

class DeliveryLocationPoint(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    appointment = models.ForeignKey(Appointment, on_delete=models.CASCADE, related_name='location_points')
    provider = models.ForeignKey(User, on_delete=models.CASCADE, related_name='delivery_location_points')
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    accuracy_m = models.PositiveIntegerField(null=True, blank=True)
    recorded_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['recorded_at', 'id']
        indexes = [models.Index(fields=['appointment', 'recorded_at'])]


class DeliveryRating(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    appointment = models.OneToOneField(Appointment, on_delete=models.CASCADE, related_name='customer_rating')
    customer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='given_delivery_ratings')
    provider = models.ForeignKey(User, on_delete=models.CASCADE, related_name='received_delivery_ratings')
    rating = models.PositiveSmallIntegerField()
    comment = models.TextField(max_length=1000, blank=True)

    class Meta:
        ordering = ['-created_at']

class AdminRecord(TimeStampedModel):
    RECORD_TYPES = [
        ('incident', 'Incident'), ('expense', 'Dépense'), ('complaint', 'Plainte'),
        ('vehicle', 'Véhicule'), ('vehicle_maintenance', 'Entretien véhicule'), ('absence', 'Absence'), ('compensation', 'Rémunération'),
        ('churn', 'Départ client'), ('corrective_action', 'Action corrective'),
        ('invoice_payment', 'Facturation / encaissement'), ('rating', 'Évaluation'),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    record_type = models.CharField(max_length=32, choices=RECORD_TYPES, db_index=True)
    title = models.CharField(max_length=180)
    data = models.JSONField(default=dict, blank=True)
    occurred_at = models.DateTimeField(null=True, blank=True)
    appointment = models.ForeignKey(Appointment, null=True, blank=True, on_delete=models.SET_NULL, related_name='admin_records')
    subject_user = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='admin_records')
    created_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='created_admin_records')

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['record_type', 'created_at'], name='core_adminr_record__d90013_idx')]

def generate_mobile_money_reference():
    return f'SYL-{uuid.uuid4().hex[:12].upper()}'

class MobileMoneyPayment(TimeStampedModel):
    OPERATOR_CHOICES = [
        ('mtn', 'MTN Mobile Money'),
        ('moov', 'Moov Money'),
        ('celtiis', 'Celtiis'),
    ]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('paid', 'Paid'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    appointment = models.OneToOneField(Appointment, on_delete=models.CASCADE, related_name='payment')
    reference = models.CharField(max_length=16, unique=True, default=generate_mobile_money_reference)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    operator = models.CharField(max_length=12, choices=OPERATOR_CHOICES)
    phone_masked = models.CharField(max_length=20)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default='pending')
    receipt_url = models.URLField(blank=True)

    class Meta:
        ordering = ['-created_at']

class Notification(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=140)
    message = models.TextField()
    kind = models.CharField(max_length=60, default='general')
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
