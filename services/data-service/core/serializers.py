from datetime import date
from datetime import datetime, timedelta
from decimal import Decimal
from django.utils import timezone
from django.db import IntegrityError, transaction
from rest_framework import serializers
import re
from .models import AdminRecord, Appointment, AppointmentStatusHistory, Category, DeliveryLocationPoint, DeliveryRating, EnterpriseProfile, MobileMoneyPayment, Notification, ProviderProfile, Service, User, WithdrawalRequest


class ProviderProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProviderProfile
        fields = ['business_name', 'bio', 'verified', 'rating', 'review_count', 'service_radius_km']
        read_only_fields = ['verified', 'rating', 'review_count']


class ProviderProfileInput(serializers.Serializer):
    full_name = serializers.CharField(max_length=120, min_length=2, trim_whitespace=True)
    phone = serializers.RegexField(r'^\+[1-9]\d{7,14}$')
    transport_modes = serializers.ListField(
        child=serializers.ChoiceField(choices=['motorcycle', 'car', 'bicycle']),
        min_length=1,
        max_length=3,
    )
    vehicle_make_model = serializers.CharField(max_length=140, allow_blank=True, required=False)
    vehicle_registration = serializers.CharField(max_length=80, allow_blank=True, required=False)

    def validate_transport_modes(self, value):
        if len(set(value)) != len(value):
            raise serializers.ValidationError('Chaque moyen de déplacement ne peut être sélectionné qu’une fois.')
        return value


class DeliveryRatingInput(serializers.Serializer):
    customer_id = serializers.UUIDField()
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(max_length=1000, allow_blank=True, required=False, default='')


class AdminVehicleVerificationInput(serializers.Serializer):
    status = serializers.ChoiceField(choices=['unverified', 'verified', 'incomplete'])
    vehicle_make_model = serializers.CharField(max_length=140, allow_blank=True, required=False)
    vehicle_registration = serializers.CharField(max_length=80, allow_blank=True, required=False)
    note = serializers.CharField(max_length=300, allow_blank=True, required=False, default='')


class ProviderLocationInput(serializers.Serializer):
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=Decimal('-90'), max_value=Decimal('90'))
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=Decimal('-180'), max_value=Decimal('180'))
    accuracy_m = serializers.IntegerField(min_value=0, max_value=100000, required=False, allow_null=True)

class EnterpriseProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = EnterpriseProfile
        exclude = ['user', 'created_at', 'updated_at']
        read_only_fields = ['verified']

class WithdrawalRequestSerializer(serializers.ModelSerializer):
    provider_name = serializers.CharField(source='provider.name', read_only=True)
    provider_email = serializers.EmailField(source='provider.email', read_only=True)

    class Meta:
        model = WithdrawalRequest
        fields = ['id', 'provider', 'provider_name', 'provider_email', 'amount', 'payout_phone', 'status', 'admin_note', 'created_at', 'processed_at']
        read_only_fields = ['id', 'provider', 'provider_name', 'provider_email', 'amount', 'payout_phone', 'status', 'admin_note', 'created_at', 'processed_at']


class WithdrawalRequestCreateInput(serializers.Serializer):
    provider_id = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(role='provider', is_active=True))
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('1'))
    payout_phone = serializers.RegexField(r'^\+[1-9]\d{7,14}$')

    def validate_amount(self, value):
        if value != value.to_integral_value():
            raise serializers.ValidationError('Le montant doit être un nombre entier de FCFA.')
        return value


class WithdrawalRequestReviewInput(serializers.Serializer):
    status = serializers.ChoiceField(choices=['paid', 'rejected'])
    admin_note = serializers.CharField(max_length=500, allow_blank=True, required=False, default='')

class AdminUserStatusInput(serializers.Serializer):
    is_active = serializers.BooleanField()


class UserSerializer(serializers.ModelSerializer):
    provider_profile = ProviderProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'name', 'email', 'phone', 'password_hash', 'role', 'city', 'is_active', 'token_version', 'created_at', 'provider_profile']
        extra_kwargs = {'password_hash': {'write_only': True}}
        read_only_fields = ['created_at', 'token_version']

    def validate_email(self, value):
        normalized = value.strip().lower()
        queryset = User.objects.filter(email__iexact=normalized)
        if self.instance:
            queryset = queryset.exclude(pk=self.instance.pk)
        if queryset.exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def validate_phone(self, value):
        if not value:
            return None
        normalized = re.sub(r'[\s()-]', '', value)
        if not re.fullmatch(r'\+[1-9]\d{7,14}', normalized):
            raise serializers.ValidationError('Enter a phone number in international format, such as +2290123456789.')
        queryset = User.objects.filter(phone=normalized)
        if self.instance:
            queryset = queryset.exclude(pk=self.instance.pk)
        if queryset.exists():
            raise serializers.ValidationError('An account with this phone number already exists.')
        return normalized

    def create(self, validated_data):
        user = super().create(validated_data)
        if user.role == 'provider':
            ProviderProfile.objects.get_or_create(
                user=user,
                defaults={'business_name': user.name, 'bio': 'New HomeServe service provider.'},
            )
        elif user.role == 'enterprise':
            EnterpriseProfile.objects.get_or_create(
                user=user,
                defaults={
                    'business_name': user.name,
                    'phone': user.phone or '',
                    'email': user.email,
                    'address': user.city,
                },
            )
        return user


class InternalUserSerializer(UserSerializer):
    password_hash = serializers.CharField()


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'


class ServiceSerializer(serializers.ModelSerializer):
    provider_name = serializers.SerializerMethodField()
    provider_verified = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()
    category_name = serializers.CharField(source='category.name', read_only=True)
    transport_modes = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = [
            'id', 'provider', 'provider_name', 'provider_verified', 'rating', 'review_count',
            'category', 'category_name', 'title', 'description', 'city', 'price', 'price_unit',
            'duration_minutes', 'image_url', 'is_active', 'transport_modes', 'created_at',
        ]
        read_only_fields = ['created_at']

    def _profile(self, obj):
        try:
            return obj.provider.provider_profile
        except ProviderProfile.DoesNotExist:
            return None

    def get_provider_name(self, obj):
        profile = self._profile(obj)
        return profile.business_name if profile else obj.provider.name

    def get_provider_verified(self, obj):
        profile = self._profile(obj)
        return bool(profile and profile.verified)

    def get_rating(self, obj):
        profile = self._profile(obj)
        return str(profile.rating if profile else 0)

    def get_review_count(self, obj):
        profile = self._profile(obj)
        return profile.review_count if profile else 0

    def get_transport_modes(self, obj):
        profile = self._profile(obj)
        return list(profile.transport_modes) if profile and profile.transport_modes else []

    def validate_provider(self, provider):
        if provider.role != 'provider' or not provider.is_active:
            raise serializers.ValidationError('Services must belong to an active provider account.')
        return provider

class MobileMoneyPaymentSerializer(serializers.ModelSerializer):
    appointment_id = serializers.UUIDField(source='appointment.id', read_only=True)
    delivery_title = serializers.CharField(source='appointment.service.title', read_only=True)
    appointment_date = serializers.DateField(source='appointment.date', read_only=True)
    appointment_status = serializers.CharField(source='appointment.status', read_only=True)

    class Meta:
        model = MobileMoneyPayment
        fields = [
            'id', 'reference', 'appointment_id', 'delivery_title', 'appointment_date',
            'appointment_status', 'amount', 'operator', 'phone_masked', 'status',
            'receipt_url', 'created_at',
        ]

class AppointmentSerializer(serializers.ModelSerializer):
    pickup_departed_at = serializers.DateTimeField(read_only=True)
    pickup_arrived_at = serializers.DateTimeField(read_only=True)
    parcel_collected_at = serializers.DateTimeField(read_only=True)
    delivery_departed_at = serializers.DateTimeField(read_only=True)
    destination_arrived_at = serializers.DateTimeField(read_only=True)
    parcel_handed_over_at = serializers.DateTimeField(read_only=True)
    payment = serializers.SerializerMethodField()
    status_history = serializers.SerializerMethodField()
    is_late = serializers.SerializerMethodField()
    service_title = serializers.CharField(source='service.title', read_only=True)
    service_duration_minutes = serializers.IntegerField(source='service.duration_minutes', read_only=True)
    customer_name = serializers.CharField(source='customer.name', read_only=True)
    customer_email = serializers.EmailField(source='customer.email', read_only=True)
    customer_phone = serializers.CharField(source='customer.phone', read_only=True, allow_null=True)
    provider_email = serializers.EmailField(source='provider.email', read_only=True)
    provider_full_name = serializers.CharField(source='provider.name', read_only=True)
    provider_phone = serializers.CharField(source='provider.phone', read_only=True, allow_null=True)
    provider_name = serializers.SerializerMethodField()
    provider_has_photo = serializers.SerializerMethodField()
    vehicle_summary = serializers.SerializerMethodField()
    customer_rating = serializers.SerializerMethodField()
    incidents = serializers.SerializerMethodField()
    scheduled_deadline_at = serializers.SerializerMethodField()
    next_delivery_event = serializers.SerializerMethodField()
    driver_location = serializers.SerializerMethodField()
    pickup_coordinates = serializers.SerializerMethodField()
    destination_coordinates = serializers.SerializerMethodField()
    route_points = serializers.SerializerMethodField()
    service_id = serializers.PrimaryKeyRelatedField(source='service', queryset=Service.objects.filter(is_active=True))
    customer_id = serializers.PrimaryKeyRelatedField(source='customer', queryset=User.objects.filter(role__in=['customer', 'enterprise'], is_active=True))
    provider_id = serializers.PrimaryKeyRelatedField(source='provider', queryset=User.objects.filter(role='provider', is_active=True))
    payment_operator = serializers.ChoiceField(choices=MobileMoneyPayment.OPERATOR_CHOICES, write_only=True, required=False)
    payment_phone = serializers.RegexField(r'^\+[1-9]\d{7,14}$', write_only=True, required=False)

    class Meta:
        model = Appointment
        fields = [
            'id', 'service_id', 'service_title', 'service_duration_minutes', 'customer_id', 'customer_name', 'customer_email', 'customer_phone',
            'provider_id', 'provider_name', 'provider_full_name', 'provider_email', 'provider_phone', 'provider_has_photo',
            'date', 'time', 'address', 'notes',
            'pickup_contact_name', 'pickup_contact_phone', 'pickup_city', 'pickup_district', 'pickup_address',
            'pickup_latitude', 'pickup_longitude', 'pickup_coordinates',
            'recipient_name', 'recipient_phone', 'destination_city', 'destination_district',
            'destination_address', 'destination_latitude', 'destination_longitude', 'destination_coordinates',
            'package_type', 'requested_transport_mode', 'status', 'amount', 'payment_operator',
            'payment_phone', 'payment', 'status_history', 'driver_location', 'route_points',
            'vehicle_summary', 'customer_rating', 'incidents',
            'pickup_departed_at', 'pickup_arrived_at', 'parcel_collected_at',
            'delivery_departed_at', 'destination_arrived_at', 'parcel_handed_over_at',
            'scheduled_deadline_at', 'next_delivery_event',
            'pickup_departure_at', 'actual_start_at', 'actual_end_at', 'assigned_vehicle', 'used_transport_mode',
            'pickup_departure_weather', 'delivery_departure_at', 'delivery_departure_weather',
            'used_vehicle_make_model', 'used_vehicle_registration', 'used_vehicle_verification_status',
            'used_vehicle_verified_at', 'used_vehicle_verification_note', 'used_vehicle_document_recorded',
            'used_driver_license_recorded',
            'is_late', 'created_at', 'updated_at',
        ]
        read_only_fields = ['amount', 'created_at', 'updated_at']
        extra_kwargs = {
            'pickup_latitude': {'write_only': True, 'required': False, 'allow_null': True},
            'pickup_longitude': {'write_only': True, 'required': False, 'allow_null': True},
            'destination_latitude': {'write_only': True, 'required': False, 'allow_null': True},
            'destination_longitude': {'write_only': True, 'required': False, 'allow_null': True},
        }

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not self.context.get('include_admin_delivery_details'):
            for field in (
                'pickup_departed_at', 'pickup_arrived_at', 'parcel_collected_at',
                'delivery_departed_at', 'destination_arrived_at', 'parcel_handed_over_at',
                'scheduled_deadline_at', 'incidents',
            ):
                data.pop(field, None)
        return data

    def get_scheduled_deadline_at(self, obj):
        scheduled_start = timezone.make_aware(datetime.combine(obj.date, obj.time))
        return (scheduled_start + timedelta(minutes=obj.service.duration_minutes)).isoformat()

    def get_next_delivery_event(self, obj):
        if obj.status == 'in_progress' and obj.pickup_departed_at is None and obj.pickup_arrived_at is None:
            return 'pickup_arrival'
        if obj.status not in {'confirmed', 'in_progress'}:
            return None
        events = (
            ('pickup_departure', 'pickup_departed_at'),
            ('pickup_arrival', 'pickup_arrived_at'),
            ('parcel_collected', 'parcel_collected_at'),
            ('delivery_departure', 'delivery_departed_at'),
            ('destination_arrival', 'destination_arrived_at'),
            ('parcel_handed_over', 'parcel_handed_over_at'),
        )
        if obj.status == 'in_progress' and obj.pickup_departed_at is None:
            events = events[2:]
        for name, field in events:
            if getattr(obj, field) is None:
                return name
        return None

    def get_payment(self, obj):
        try:
            return MobileMoneyPaymentSerializer(obj.payment).data
        except MobileMoneyPayment.DoesNotExist:
            return None

    def get_status_history(self, obj):
        return AppointmentStatusHistorySerializer(obj.status_history.select_related('changed_by'), many=True).data

    def get_is_late(self, obj):
        if obj.status != 'completed' or not obj.actual_end_at:
            return None
        scheduled_end = timezone.make_aware(datetime.combine(obj.date, obj.time)) + timedelta(minutes=obj.service.duration_minutes)
        return obj.actual_end_at > scheduled_end

    def _status_actor(self):
        request = self.context.get('request')
        actor_id = (request.headers.get('X-Status-Actor') or request.headers.get('X-Admin-Actor')) if request else None
        return User.objects.filter(pk=actor_id).first() if actor_id else None

    def get_provider_name(self, obj):
        try:
            return obj.provider.provider_profile.business_name
        except ProviderProfile.DoesNotExist:
            return obj.provider.name

    def get_provider_has_photo(self, obj):
        try:
            return bool(obj.provider.provider_profile.identity_photo)
        except ProviderProfile.DoesNotExist:
            return False

    def _vehicle_records_map(self):
        cache = self.context.get('vehicle_records_by_reg')
        if cache is not None:
            return cache
        records = AdminRecord.objects.filter(record_type='vehicle').order_by('-created_at')
        mapping = {}
        for record in records:
            reg = str((record.data or {}).get('registration', '')).strip().upper()
            if reg and reg not in mapping:
                mapping[reg] = record
        self.context['vehicle_records_by_reg'] = mapping
        return mapping

    def get_vehicle_summary(self, obj):
        try:
            profile = obj.provider.provider_profile
        except ProviderProfile.DoesNotExist:
            profile = None
        transport_modes = list(profile.transport_modes) if profile and profile.transport_modes else []
        has_delivery_vehicle_snapshot = bool(obj.used_transport_mode)
        registration = (obj.used_vehicle_registration if has_delivery_vehicle_snapshot else obj.assigned_vehicle or '').strip()
        if not has_delivery_vehicle_snapshot and not registration and profile and profile.vehicle_registration:
            registration = profile.vehicle_registration.strip()

        matched_record = self._vehicle_records_map().get(registration.upper()) if registration else None
        record_data = (matched_record.data or {}) if matched_record else {}
        make_model = (
            obj.used_vehicle_make_model.strip()
            if has_delivery_vehicle_snapshot
            else str(record_data.get('make_model', '')).strip() or (profile.vehicle_make_model.strip() if profile else '')
        )

        # The driver's profile can list several available vehicle types. Only
        # the type captured when this delivery started identifies what was used.
        vehicle_type = obj.used_transport_mode
        has_vehicle_document = (
            obj.used_vehicle_document_recorded
            if has_delivery_vehicle_snapshot
            else bool(profile and (profile.motorcycle_document or profile.car_document))
        )
        has_driver_license = (
            obj.used_driver_license_recorded
            if has_delivery_vehicle_snapshot
            else bool(profile and profile.driver_license_document)
        )
        verification_status = (
            obj.used_vehicle_verification_status or 'unverified'
            if has_delivery_vehicle_snapshot
            else profile.vehicle_verification_status if profile else 'unverified'
        )

        return {
            'transport_modes': transport_modes,
            'vehicle_type': vehicle_type,
            'make_model': make_model,
            'registration': registration,
            'verification_status': verification_status,
            'verified_at': obj.used_vehicle_verified_at.isoformat() if has_delivery_vehicle_snapshot and obj.used_vehicle_verified_at else (None if has_delivery_vehicle_snapshot else profile.vehicle_verified_at.isoformat() if profile and profile.vehicle_verified_at else None),
            'verification_note': obj.used_vehicle_verification_note if has_delivery_vehicle_snapshot else (profile.vehicle_verification_note if profile else ''),
            'has_vehicle_document': has_vehicle_document,
            'has_driver_license': has_driver_license,
            'vehicle_state': str(record_data.get('state', '')).strip(),
        }

    def get_customer_rating(self, obj):
        try:
            rating = obj.customer_rating
        except DeliveryRating.DoesNotExist:
            return None
        return {
            'id': str(rating.id),
            'rating': rating.rating,
            'comment': rating.comment,
            'created_at': rating.created_at.isoformat(),
        }

    def get_incidents(self, obj):
        records = [record for record in obj.admin_records.all() if record.record_type == 'incident']
        return [
            {
                'id': str(record.id),
                'title': record.title,
                'kind': str((record.data or {}).get('kind', '')),
                'description': str((record.data or {}).get('description', '')),
                'started_at': record.occurred_at.isoformat() if record.occurred_at else str((record.data or {}).get('started_at', '')),
                'occurred_at': record.occurred_at.isoformat() if record.occurred_at else None,
                'ended_at': str((record.data or {}).get('ended_at', '')),
                'vehicle': str((record.data or {}).get('vehicle', '')),
                'consequence': str((record.data or {}).get('consequence', '')),
                'solution': str((record.data or {}).get('solution', '')),
                'cause': str((record.data or {}).get('cause', '')),
            }
            for record in records
        ]

    def get_driver_location(self, obj):
        try:
            profile = obj.provider.provider_profile
        except ProviderProfile.DoesNotExist:
            return None
        if profile.last_latitude is None or profile.last_longitude is None or profile.last_location_updated_at is None:
            return None
        return {
            'latitude': float(profile.last_latitude),
            'longitude': float(profile.last_longitude),
            'accuracy_m': profile.last_location_accuracy_m,
            'updated_at': profile.last_location_updated_at.isoformat(),
        }

    def get_pickup_coordinates(self, obj):
        if obj.pickup_latitude is None or obj.pickup_longitude is None:
            return None
        return {'latitude': float(obj.pickup_latitude), 'longitude': float(obj.pickup_longitude)}

    def get_destination_coordinates(self, obj):
        if obj.destination_latitude is None or obj.destination_longitude is None:
            return None
        return {'latitude': float(obj.destination_latitude), 'longitude': float(obj.destination_longitude)}

    def get_route_points(self, obj):
        return [
            {
                'latitude': float(point.latitude),
                'longitude': float(point.longitude),
                'accuracy_m': point.accuracy_m,
                'recorded_at': point.recorded_at.isoformat(),
            }
            for point in obj.location_points.all()
        ]

    def validate(self, attrs):
        if bool(attrs.get('payment_operator')) != bool(attrs.get('payment_phone')):
            raise serializers.ValidationError('Le moyen de paiement et son numéro doivent être fournis ensemble.')
        delivery_fields = (
            'pickup_contact_name', 'pickup_contact_phone', 'pickup_city', 'pickup_district',
            'pickup_address', 'recipient_name', 'recipient_phone', 'destination_city',
            'destination_district', 'destination_address', 'package_type',
        )
        provided_fields = [field for field in delivery_fields if attrs.get(field)]
        if provided_fields:
            missing_fields = [field for field in delivery_fields if not attrs.get(field)]
            if missing_fields:
                raise serializers.ValidationError({
                    field: 'Ce champ est obligatoire pour une demande de livraison détaillée.'
                    for field in missing_fields
                })
            if attrs.get('payment_operator') or attrs.get('payment_phone'):
                raise serializers.ValidationError('Le paiement sera proposé après confirmation du tarif de la livraison.')
            pickup = tuple(attrs.get(field, '').strip().casefold() for field in (
                'pickup_city', 'pickup_district', 'pickup_address',
            ))
            destination = tuple(attrs.get(field, '').strip().casefold() for field in (
                'destination_city', 'destination_district', 'destination_address',
            ))
            if pickup == destination:
                raise serializers.ValidationError({
                    'destination_address': 'L’adresse d’arrivée doit être différente de l’adresse de départ.'
                })
        instance = self.instance
        service = attrs.get('service') or (instance.service if instance else None)
        customer = attrs.get('customer') or (instance.customer if instance else None)
        provider = attrs.get('provider') or (instance.provider if instance else None)
        visit_date = attrs.get('date') or (instance.date if instance else None)

        if not service or not customer or not provider:
            return attrs
        if customer.role not in ('customer', 'enterprise') or not customer.is_active:
            raise serializers.ValidationError('Appointment customer must have an active customer or enterprise account.')
        if provider.role != 'provider' or not provider.is_active:
            raise serializers.ValidationError('Appointment provider must be an active provider account.')
        if service.provider_id != provider.id:
            raise serializers.ValidationError('Selected provider does not own this service.')
        if not instance and not service.is_active:
            raise serializers.ValidationError('This service is not currently bookable.')
        if not instance and visit_date and visit_date <= date.today():
            raise serializers.ValidationError('Appointments must be booked for a future date.')
        return attrs

    def create(self, validated_data):
        is_detailed_delivery = bool(validated_data.get('pickup_contact_name'))
        validated_data['amount'] = None if is_detailed_delivery else validated_data['service'].price
        payment_operator = validated_data.pop('payment_operator', None)
        payment_phone = validated_data.pop('payment_phone', None)
        try:
            with transaction.atomic():
                appointment = super().create(validated_data)
                if payment_operator and payment_phone:
                    phone_masked = f"{payment_phone[:4]}{'*' * max(0, len(payment_phone) - 6)}{payment_phone[-2:]}"
                    MobileMoneyPayment.objects.create(
                        appointment=appointment,
                        amount=appointment.amount,
                        operator=payment_operator,
                        phone_masked=phone_masked,
                    )
                AppointmentStatusHistory.objects.create(
                    appointment=appointment,
                    status=appointment.status,
                    changed_by=self._status_actor(),
                    note='Création de la livraison',
                )
                return appointment
        except IntegrityError as exc:
            raise serializers.ValidationError('That provider time slot is no longer available or the pending payment could not be recorded.') from exc

    def update(self, instance, validated_data):
        # Appointment ownership and service identity are immutable after booking.
        for field in (
            'service', 'customer', 'provider', 'date', 'time', 'address', 'notes', 'amount',
            'pickup_contact_name', 'pickup_contact_phone', 'pickup_city', 'pickup_district',
            'pickup_address', 'pickup_latitude', 'pickup_longitude',
            'recipient_name', 'recipient_phone', 'destination_city',
            'destination_district', 'destination_address', 'destination_latitude', 'destination_longitude',
            'package_type', 'payment_operator', 'payment_phone',
        ):
            validated_data.pop(field, None)
        previous_status = instance.status
        result = super().update(instance, validated_data)
        if result.status != previous_status:
            AppointmentStatusHistory.objects.create(
                appointment=result,
                status=result.status,
                changed_by=self._status_actor(),
            )
        return result


class AppointmentStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source='changed_by.name', read_only=True, default='')

    class Meta:
        model = AppointmentStatusHistory
        fields = ['id', 'status', 'changed_at', 'changed_by_name', 'note']


class AdminRecordSerializer(serializers.ModelSerializer):
    appointment_id = serializers.PrimaryKeyRelatedField(source='appointment', queryset=Appointment.objects.all(), required=False, allow_null=True)
    subject_user_id = serializers.PrimaryKeyRelatedField(source='subject_user', queryset=User.objects.all(), required=False, allow_null=True)
    subject_user_name = serializers.CharField(source='subject_user.name', read_only=True, default='')
    appointment_reference = serializers.SerializerMethodField()

    class Meta:
        model = AdminRecord
        fields = ['id', 'record_type', 'title', 'data', 'appointment_id', 'subject_user_id', 'subject_user_name', 'appointment_reference', 'occurred_at', 'created_at', 'updated_at']
        read_only_fields = ['id', 'occurred_at', 'created_at', 'updated_at']

    def get_appointment_reference(self, obj):
        return str(obj.appointment_id) if obj.appointment_id else ''

    def validate(self, attrs):
        record_type = attrs.get('record_type', getattr(self.instance, 'record_type', ''))
        data = attrs.get('data', getattr(self.instance, 'data', {})) or {}
        appointment = attrs.get('appointment', getattr(self.instance, 'appointment', None))
        if record_type in {'incident', 'complaint'} and appointment is None:
            raise serializers.ValidationError({'appointment_id': 'Reliez cet enregistrement à une livraison.'})
        subject_user = attrs.get('subject_user', getattr(self.instance, 'subject_user', None))
        if record_type == 'churn' and subject_user is None:
            raise serializers.ValidationError({'subject_user_id': 'Reliez le motif de départ au client concerné.'})
        required_by_type = {
            'incident': ('kind',),
            'expense': ('category', 'amount', 'date'),
            'complaint': ('reason', 'status'),
            'vehicle': ('registration', 'availability'),
            'vehicle_maintenance': ('registration', 'date', 'maintenance_type'),
            'absence': ('category', 'starts_on', 'ends_on'),
            'compensation': ('category', 'amount', 'date'),
            'churn': ('reason',),
            'corrective_action': ('problem', 'action', 'owner', 'due_date', 'metric'),
            'invoice_payment': ('billed_amount', 'paid_amount', 'date'),
            'rating': ('rating', 'review_count'),
        }
        allowed_by_type = {
            'incident': {'kind', 'started_at', 'ended_at', 'vehicle', 'description', 'consequence', 'cost', 'solution', 'cause', 'cause_confidence'},
            'expense': {'category', 'amount', 'date', 'description', 'vehicle'},
            'complaint': {'reason', 'status', 'response', 'resolution_hours', 'refund'},
            'vehicle': {'registration', 'make_model', 'state', 'availability', 'service_due', 'replacement'},
            'vehicle_maintenance': {'registration', 'date', 'maintenance_type', 'status', 'cost', 'downtime_days', 'replacement'},
            'absence': {'category', 'starts_on', 'ends_on'},
            'compensation': {'category', 'amount', 'date', 'previous_rate', 'new_rate', 'note'},
            'churn': {'reason', 'details', 'last_order_date'},
            'corrective_action': {'problem', 'action', 'owner', 'due_date', 'metric', 'status', 'result'},
            'invoice_payment': {'billed_amount', 'paid_amount', 'date', 'paid_date', 'due_date', 'payment_method', 'reference'},
            'rating': {'rating', 'review_count', 'comment'},
        }
        unknown = set(data) - allowed_by_type.get(record_type, set())
        if unknown:
            raise serializers.ValidationError({'data': f"Champs non autorisés pour ce type d’enregistrement : {', '.join(sorted(unknown))}."})
        missing = [key for key in required_by_type.get(record_type, ()) if data.get(key) in (None, '')]
        if record_type == 'incident' and not data.get('started_at') and not getattr(self.instance, 'occurred_at', None):
            missing.append('started_at')
        if missing:
            raise serializers.ValidationError({'data': {key: 'Ce champ est obligatoire.' for key in missing}})
        if record_type == 'absence':
            if data.get('starts_on') and data.get('ends_on') and data['starts_on'] > data['ends_on']:
                raise serializers.ValidationError({'data': 'La date de fin doit être postérieure à la date de début.'})
            if data.get('category') == 'sante':
                attrs['title'] = 'Absence santé'
        amount_fields = {
            'incident': ('cost',),
            'expense': ('amount',),
            'complaint': ('refund',),
            'vehicle_maintenance': ('cost',),
            'compensation': ('amount',),
        }.get(record_type, ())
        for field in amount_fields:
            if data.get(field) in (None, ''):
                continue
            try:
                if Decimal(str(data[field])) < 0:
                    raise serializers.ValidationError({'data': {field: 'Le montant doit être positif ou nul.'}})
            except Exception as exc:
                if isinstance(exc, serializers.ValidationError):
                    raise
                raise serializers.ValidationError({'data': {field: 'Saisissez un montant valide.'}}) from exc
        if record_type == 'invoice_payment':
            try:
                billed = Decimal(str(data.get('billed_amount', 0)))
                paid = Decimal(str(data.get('paid_amount', 0)))
            except Exception as exc:
                raise serializers.ValidationError({'data': 'Saisissez des montants valides.'}) from exc
            if billed < 0 or paid < 0 or paid > billed:
                raise serializers.ValidationError({'data': 'Le montant encaissé doit être compris entre zéro et le montant facturé.'})
            if paid > 0 and not data.get('paid_date'):
                raise serializers.ValidationError({'data': {'paid_date': 'La date réelle d’encaissement est obligatoire si un montant a été reçu.'}})
        if record_type == 'rating':
            try:
                rating = Decimal(str(data.get('rating', 0)))
                review_count = int(data.get('review_count', 0))
            except Exception as exc:
                raise serializers.ValidationError({'data': 'Saisissez une note et un nombre d’avis valides.'}) from exc
            if rating < 1 or rating > 5:
                raise serializers.ValidationError({'data': {'rating': 'La note doit être comprise entre 1 et 5.'}})
            if review_count < 0:
                raise serializers.ValidationError({'data': {'review_count': 'Le nombre d’avis ne peut pas être négatif.'}})
        return attrs

    def create(self, validated_data):
        request = self.context.get('request')
        actor_id = request.headers.get('X-Admin-Actor') if request else None
        validated_data['created_by'] = User.objects.filter(pk=actor_id, role='admin').first() if actor_id else None
        return super().create(validated_data)


class AdminAppointmentOperationsInput(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0'), required=False, allow_null=True)
    assigned_vehicle = serializers.CharField(max_length=160, required=False, allow_blank=True)
    pickup_departure_at = serializers.DateTimeField(required=False, allow_null=True)
    actual_start_at = serializers.DateTimeField(required=False, allow_null=True)
    pickup_departure_weather = serializers.CharField(max_length=200, required=False, allow_blank=True)
    delivery_departure_at = serializers.DateTimeField(required=False, allow_null=True)
    delivery_departure_weather = serializers.CharField(max_length=200, required=False, allow_blank=True)
    actual_end_at = serializers.DateTimeField(required=False, allow_null=True)

    def validate(self, attrs):
        start = attrs.get('actual_start_at')
        end = attrs.get('actual_end_at')
        if start and end and end < start:
            raise serializers.ValidationError({'actual_end_at': 'La fin réelle doit être postérieure au début réel.'})
        return attrs

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = '__all__'
