import hmac
import re
import uuid
from urllib.parse import unquote
from datetime import date, datetime, timedelta
from decimal import Decimal
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import IntegrityError, transaction
from django.db.models import Avg, Count, Prefetch, Q, Sum
from django.db.models.functions import Lower
from django.http import FileResponse, Http404, JsonResponse
from rest_framework import filters, serializers, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone
from .models import AdminRecord, Appointment, AppointmentStatusHistory, AuthOtpChallenge, Category, DeliveryLocationPoint, DeliveryRating, EnterpriseProfile, MobileMoneyPayment, Notification, PasswordResetChallenge, ProviderProfile, Service, User, WithdrawalRequest
from .serializers import AdminAppointmentOperationsInput, AdminRecordSerializer, AdminUserStatusInput, AdminVehicleVerificationInput, AppointmentSerializer, CategorySerializer, DeliveryRatingInput, EnterpriseProfileSerializer, InternalUserSerializer, MobileMoneyPaymentSerializer, NotificationSerializer, ProviderLocationInput, ProviderProfileInput, ServiceSerializer, UserSerializer, WithdrawalRequestCreateInput, WithdrawalRequestReviewInput, WithdrawalRequestSerializer

def health_view(_request):
    # Keep container health independent from DRF authentication, renderers,
    # database access, and the private internal-key middleware.
    return JsonResponse({'status': 'ok', 'service': 'data-service'})

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    filterset_fields = ['role', 'city', 'is_active']

class UserByEmailView(APIView):
    def get(self, request):
        try:
            user = User.objects.get(email__iexact=request.query_params.get('email', ''))
        except User.DoesNotExist as exc:
            raise Http404 from exc
        return Response(InternalUserSerializer(user).data)

class UserByPhoneView(APIView):
    def get(self, request):
        try:
            user = User.objects.get(phone=request.query_params.get('phone', ''))
        except User.DoesNotExist as exc:
            raise Http404 from exc
        return Response(InternalUserSerializer(user).data)

class AuthOtpChallengeInput(serializers.Serializer):
    kind = serializers.ChoiceField(choices=['login', 'register'])
    email = serializers.EmailField(max_length=254)
    phone = serializers.RegexField(r'^\+[1-9]\d{7,14}$', required=False)
    name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=['customer', 'provider', 'enterprise'], required=False, default='customer')
    city = serializers.CharField(max_length=80, required=False, default='Cotonou')
    password_hash = serializers.CharField(min_length=60, max_length=255, required=False, allow_blank=True)
    code_hash = serializers.RegexField(r'^[0-9a-f]{64}$')
    expires_at = serializers.DateTimeField()

    def validate_email(self, value):
        return value.strip().lower()

    def validate(self, attrs):
        role = attrs['role']
        if not attrs.get('phone'):
            raise serializers.ValidationError({'phone': 'Un numéro au format international est requis pour recevoir le code SMS.'})
        if role in ['provider', 'enterprise'] and len(attrs.get('name', '').strip()) < 2:
            raise serializers.ValidationError({'name': 'Ce champ est requis.'})
        if not attrs.get('name'):
            attrs['name'] = attrs['email'].split('@', 1)[0][:120]
        if not attrs.get('password_hash'):
            raise serializers.ValidationError({'password_hash': 'Champ requis.'})
        return attrs


class AuthOtpChallengeCreateView(APIView):
    def post(self, request):
        body = AuthOtpChallengeInput(data=request.data)
        body.is_valid(raise_exception=True)
        values = body.validated_data
        now = timezone.now()
        AuthOtpChallenge.objects.filter(created_at__lt=now - timedelta(days=1)).delete()

        if User.objects.filter(email__iexact=values['email']).exists():
            return Response({'message': 'Un compte existe déjà avec cette adresse e-mail.'}, status=status.HTTP_409_CONFLICT)
        if User.objects.filter(phone=values['phone']).exists():
            return Response({'message': 'Un compte existe déjà avec ce numéro de téléphone.'}, status=status.HTTP_409_CONFLICT)
        phone = values['phone']

        recent = AuthOtpChallenge.objects.filter(created_at__gte=now - timedelta(minutes=15))
        if recent.filter(email__iexact=values['email']).count() >= 3 or (phone and recent.filter(phone=phone).count() >= 3):
            return Response({'message': 'Trop de codes demandés. Réessayez dans quelques minutes.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)

        with transaction.atomic():
            AuthOtpChallenge.objects.filter(
                email__iexact=values['email'],
                consumed_at__isnull=True,
            ).update(consumed_at=now)
            challenge = AuthOtpChallenge.objects.create(
                kind=values['kind'],
                email=values['email'],
                phone=phone,
                name=values.get('name', ''),
                role=values.get('role', 'customer'),
                city=values.get('city', 'Cotonou'),
                password_hash=values.get('password_hash', ''),
                code_hash=values['code_hash'],
                expires_at=values['expires_at'],
            )
        return Response({'id': str(challenge.id), 'phone': phone}, status=status.HTTP_201_CREATED)


class AuthOtpVerifyInput(serializers.Serializer):
    code_hash = serializers.RegexField(r'^[0-9a-f]{64}$')


class AuthOtpChallengeVerifyView(APIView):
    def post(self, request, challenge_id):
        body = AuthOtpVerifyInput(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            try:
                challenge = AuthOtpChallenge.objects.select_for_update().get(pk=challenge_id)
            except AuthOtpChallenge.DoesNotExist as exc:
                raise Http404 from exc

            now = timezone.now()
            if challenge.consumed_at or challenge.expires_at <= now or challenge.attempts >= 5:
                return Response({'message': 'Code invalide ou expiré. Demandez un nouveau code.'}, status=status.HTTP_400_BAD_REQUEST)
            challenge.attempts += 1
            valid_code = hmac.compare_digest(challenge.code_hash, body.validated_data['code_hash'])
            if not valid_code:
                challenge.save(update_fields=['attempts', 'updated_at'])
                return Response({'message': 'Code invalide ou expiré. Demandez un nouveau code.'}, status=status.HTTP_400_BAD_REQUEST)

            try:
                with transaction.atomic():
                    user = User.objects.create(
                        name=challenge.name,
                        email=challenge.email,
                        phone=challenge.phone,
                        password_hash=challenge.password_hash,
                        role=challenge.role,
                        city=challenge.city,
                        is_active=True,
                    )
                    if user.role == 'provider':
                        ProviderProfile.objects.create(user=user, business_name=user.name, bio='Nouveau prestataire Sylas.')
                    elif user.role == 'enterprise':
                        EnterpriseProfile.objects.create(
                            user=user,
                            business_name=user.name,
                            phone=user.phone or '',
                            email=user.email,
                            address=user.city,
                        )
            except IntegrityError:
                challenge.consumed_at = now
                challenge.save(update_fields=['attempts', 'consumed_at', 'updated_at'])
                return Response(
                    {'message': 'Un compte existe déjà avec cette adresse e-mail ou ce numéro de téléphone.'},
                    status=status.HTTP_409_CONFLICT,
                )

            challenge.consumed_at = now
            challenge.save(update_fields=['attempts', 'consumed_at', 'updated_at'])
            return Response({'user': InternalUserSerializer(user).data})


class AdminUserListView(APIView):
    def get(self, request):
        users = User.objects.exclude(role='admin').order_by('-created_at')
        return Response(UserSerializer(users, many=True).data)

class AdminDriverAssignmentsView(APIView):
    def get(self, request):
        appointment_queryset = Appointment.objects.select_related(
            'service', 'customer', 'provider', 'provider__provider_profile', 'payment', 'customer_rating',
        ).prefetch_related(
            'location_points',
            'status_history__changed_by',
            'admin_records',
        ).order_by('-date', '-time', '-created_at')
        assigned_providers = User.objects.filter(
            role='provider',
            provider_appointments__isnull=False,
        ).select_related('provider_profile').prefetch_related(
            Prefetch('provider_appointments', queryset=appointment_queryset, to_attr='assigned_appointments'),
        ).distinct().order_by('name')
        assigned_provider_ids = [provider.pk for provider in assigned_providers]

        vehicle_records_map = {}
        for record in AdminRecord.objects.filter(record_type='vehicle').order_by('-created_at'):
            reg = str((record.data or {}).get('registration', '')).strip().upper()
            if reg and reg not in vehicle_records_map:
                vehicle_records_map[reg] = record

        ratings_by_provider = {}
        for item in DeliveryRating.objects.filter(provider_id__in=assigned_provider_ids).select_related('customer').order_by('-created_at'):
            ratings_by_provider.setdefault(item.provider_id, []).append(item)

        assigned_drivers = []
        for provider in assigned_providers:
            try:
                profile = provider.provider_profile
            except ProviderProfile.DoesNotExist:
                profile = None
            provider_ratings = ratings_by_provider.get(provider.pk, [])
            review_count = len(provider_ratings)
            avg_rating = (
                f'{sum(item.rating for item in provider_ratings) / review_count:.2f}'
                if review_count > 0
                else None
            )
            assigned_drivers.append({
                'id': str(provider.pk),
                'name': provider.name,
                'phone': provider.phone,
                'city': provider.city,
                'has_photo': bool(profile and profile.identity_photo),
                'transport_modes': list(profile.transport_modes) if profile and profile.transport_modes else [],
                'vehicle_make_model': profile.vehicle_make_model if profile else '',
                'vehicle_registration': profile.vehicle_registration if profile else '',
                'vehicle_verification_status': profile.vehicle_verification_status if profile else 'unverified',
                'vehicle_verified_at': profile.vehicle_verified_at.isoformat() if profile and profile.vehicle_verified_at else None,
                'vehicle_verification_note': profile.vehicle_verification_note if profile else '',
                'has_vehicle_document': bool(profile and (profile.motorcycle_document or profile.car_document)),
                'has_driver_license': bool(profile and profile.driver_license_document),
                'rating': avg_rating,
                'review_count': review_count,
                'ratings': [
                    {
                        'id': str(item.id),
                        'appointment_id': str(item.appointment_id),
                        'rating': item.rating,
                        'comment': item.comment,
                        'customer_name': item.customer.name,
                        'created_at': item.created_at.isoformat(),
                    }
                    for item in provider_ratings
                ],
                'deliveries': AppointmentSerializer(
                    provider.assigned_appointments,
                    many=True,
                    context={
                        'vehicle_records_by_reg': vehicle_records_map,
                        'include_admin_delivery_details': True,
                    },
                ).data,
            })

        service_only_providers = User.objects.filter(
            role='provider',
            is_active=True,
            services__is_active=True,
        ).exclude(
            pk__in=assigned_provider_ids,
        ).annotate(
            active_service_count=Count('services', filter=Q(services__is_active=True), distinct=True),
        ).select_related('provider_profile').distinct().order_by('name')

        service_only_drivers = [{
            'id': str(provider.pk),
            'name': provider.name,
            'phone': provider.phone,
            'city': provider.city,
            'service_count': provider.active_service_count,
        } for provider in service_only_providers]

        return Response({
            'assigned_drivers': assigned_drivers,
            'service_only_drivers': service_only_drivers,
        })


class AdminDriverVehicleVerificationView(APIView):
    def patch(self, request, user_id):
        body = AdminVehicleVerificationInput(data=request.data)
        body.is_valid(raise_exception=True)
        try:
            user = User.objects.get(pk=user_id, role='provider')
        except User.DoesNotExist as exc:
            raise Http404 from exc
        profile, _ = ProviderProfile.objects.get_or_create(
            user=user,
            defaults={'business_name': user.name, 'bio': 'Livreur Sylas.'},
        )
        values = body.validated_data
        verification_status = values['status']
        if 'vehicle_make_model' in values:
            profile.vehicle_make_model = values['vehicle_make_model'].strip()
        if 'vehicle_registration' in values:
            profile.vehicle_registration = values['vehicle_registration'].strip()
        profile.vehicle_verification_status = verification_status
        profile.vehicle_verification_note = values.get('note', '').strip()
        profile.vehicle_verified_at = timezone.now() if verification_status == 'verified' else None
        profile.save(update_fields=[
            'vehicle_make_model', 'vehicle_registration', 'vehicle_verification_status',
            'vehicle_verification_note', 'vehicle_verified_at', 'updated_at',
        ])
        return Response({
            'driver_id': str(user.id),
            'vehicle_make_model': profile.vehicle_make_model,
            'vehicle_registration': profile.vehicle_registration,
            'vehicle_verification_status': profile.vehicle_verification_status,
            'vehicle_verified_at': profile.vehicle_verified_at.isoformat() if profile.vehicle_verified_at else None,
            'vehicle_verification_note': profile.vehicle_verification_note,
        })


class AdminDriverPhotoView(APIView):
    def get(self, _request, user_id):
        try:
            user = User.objects.select_related('provider_profile').get(pk=user_id, role='provider')
            profile = user.provider_profile
        except (User.DoesNotExist, ProviderProfile.DoesNotExist) as exc:
            raise Http404 from exc
        if not profile.identity_photo:
            raise Http404
        response = FileResponse(
            profile.identity_photo.open('rb'),
            as_attachment=False,
            filename=profile.identity_photo_name or 'photo-livreur',
            content_type=profile.identity_photo_content_type or 'application/octet-stream',
        )
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response


class DeliveryRatingCreateView(APIView):
    def post(self, request, appointment_id):
        body = DeliveryRatingInput(data=request.data)
        body.is_valid(raise_exception=True)
        values = body.validated_data
        with transaction.atomic():
            try:
                appointment = Appointment.objects.select_for_update().select_related('provider', 'customer').get(pk=appointment_id)
            except Appointment.DoesNotExist as exc:
                raise Http404 from exc
            if str(appointment.customer_id) != str(values['customer_id']):
                return Response({'message': 'Vous ne pouvez évaluer que vos propres livraisons.'}, status=status.HTTP_403_FORBIDDEN)
            if appointment.status != 'completed':
                return Response({'message': 'Une évaluation ne peut être envoyée qu’après une livraison terminée.'}, status=status.HTTP_409_CONFLICT)
            if DeliveryRating.objects.filter(appointment=appointment).exists():
                return Response({'message': 'Vous avez déjà évalué cette livraison.'}, status=status.HTTP_409_CONFLICT)

            rating = DeliveryRating.objects.create(
                appointment=appointment,
                customer=appointment.customer,
                provider=appointment.provider,
                rating=values['rating'],
                comment=values.get('comment', '').strip(),
            )
            stats = DeliveryRating.objects.filter(provider=appointment.provider).aggregate(
                avg=Avg('rating'),
                total=Count('id'),
            )
            profile, _ = ProviderProfile.objects.get_or_create(
                user=appointment.provider,
                defaults={'business_name': appointment.provider.name, 'bio': 'Livreur Sylas.'},
            )
            profile.rating = round(float(stats['avg'] or 0), 2)
            profile.review_count = int(stats['total'] or 0)
            profile.save(update_fields=['rating', 'review_count', 'updated_at'])

        return Response({
            'id': str(rating.id),
            'appointment_id': str(appointment.id),
            'rating': rating.rating,
            'comment': rating.comment,
            'created_at': rating.created_at.isoformat(),
            'provider_rating': float(profile.rating),
            'provider_review_count': profile.review_count,
        }, status=status.HTTP_201_CREATED)


class AdminRecordListCreateView(APIView):
    def get(self, request):
        queryset = AdminRecord.objects.select_related('appointment', 'subject_user', 'created_by')
        record_type = request.query_params.get('type')
        appointment_id = request.query_params.get('appointment_id')
        subject_user_id = request.query_params.get('subject_user_id')
        if record_type:
            queryset = queryset.filter(record_type=record_type)
        if appointment_id:
            queryset = queryset.filter(appointment_id=appointment_id)
        if subject_user_id:
            queryset = queryset.filter(subject_user_id=subject_user_id)
        return Response(AdminRecordSerializer(queryset, many=True).data)

    def post(self, request):
        serializer = AdminRecordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class AdminRecordDetailView(APIView):
    def patch(self, request, record_id):
        try:
            record = AdminRecord.objects.select_related('appointment', 'subject_user').get(pk=record_id)
        except AdminRecord.DoesNotExist as exc:
            raise Http404 from exc
        serializer = AdminRecordSerializer(record, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, _request, record_id):
        deleted, _ = AdminRecord.objects.filter(pk=record_id).delete()
        if not deleted:
            raise Http404
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminAppointmentOperationsView(APIView):
    def patch(self, request, appointment_id):
        body = AdminAppointmentOperationsInput(data=request.data, partial=True)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            try:
                appointment = Appointment.objects.select_for_update().select_related('service', 'customer', 'provider').get(pk=appointment_id)
            except Appointment.DoesNotExist as exc:
                raise Http404 from exc
            for field, value in body.validated_data.items():
                setattr(appointment, field, value)
            appointment.save(update_fields=[*body.validated_data.keys(), 'updated_at'])
        return Response(AppointmentSerializer(appointment, context={'request': request}).data)


class ProviderDeliveryEventView(APIView):
    event_fields = (
        ('pickup_departure', 'pickup_departed_at'),
        ('pickup_arrival', 'pickup_arrived_at'),
        ('parcel_collected', 'parcel_collected_at'),
        ('delivery_departure', 'delivery_departed_at'),
        ('destination_arrival', 'destination_arrived_at'),
        ('parcel_handed_over', 'parcel_handed_over_at'),
    )

    def post(self, request, appointment_id):
        body = serializers.Serializer(data=request.data)
        body.fields['event'] = serializers.ChoiceField(choices=[event for event, _field in self.event_fields])
        body.fields['transport_mode'] = serializers.ChoiceField(
            choices=['motorcycle', 'car', 'bicycle'], required=False,
        )
        body.is_valid(raise_exception=True)
        event = body.validated_data['event']
        actor_id = request.headers.get('X-Provider-Actor')
        provider = User.objects.filter(pk=actor_id, role='provider', is_active=True).first()
        if provider is None:
            return Response({'message': 'Livreur non autorisé.'}, status=status.HTTP_403_FORBIDDEN)

        with transaction.atomic():
            try:
                appointment = Appointment.objects.select_for_update().select_related(
                    'service', 'provider', 'provider__provider_profile', 'customer',
                ).get(pk=appointment_id)
            except Appointment.DoesNotExist as exc:
                raise Http404 from exc
            if appointment.provider_id != provider.pk:
                return Response({'message': 'Cette livraison ne vous est pas affectée.'}, status=status.HTTP_403_FORBIDDEN)

            event_index = next(index for index, item in enumerate(self.event_fields) if item[0] == event)
            prior_fields = [field for _name, field in self.event_fields[:event_index]]
            field = self.event_fields[event_index][1]
            if event == 'pickup_arrival' and appointment.status == 'in_progress' and appointment.pickup_departed_at is None:
                # Legacy active deliveries have no trusted departure event.
                # Allow recording the next real click while leaving that time blank.
                prior_fields = []
            elif appointment.status == 'in_progress' and appointment.pickup_departed_at is None:
                # Continue legacy deliveries without pretending their departure
                # timestamp was captured by the new workflow.
                prior_fields = [prior for prior in prior_fields if prior != 'pickup_departed_at']
            if any(getattr(appointment, prior) is None for prior in prior_fields):
                return Response({'message': 'Effectuez d’abord l’étape précédente.'}, status=status.HTTP_409_CONFLICT)
            if getattr(appointment, field) is not None:
                return Response({'message': 'Cette étape a déjà été enregistrée.'}, status=status.HTTP_409_CONFLICT)

            now = timezone.now()
            changed_fields = [field, 'updated_at']
            if event == 'pickup_departure':
                if appointment.status != 'confirmed':
                    return Response({'message': 'La livraison doit être confirmée avant le départ.'}, status=status.HTTP_409_CONFLICT)
                scheduled_start = timezone.make_aware(datetime.combine(appointment.date, appointment.time))
                if now < scheduled_start:
                    return Response({'message': 'Vous ne pouvez pas partir avant l’heure prévue.'}, status=status.HTTP_409_CONFLICT)
                transport_mode = body.validated_data.get('transport_mode')
                try:
                    profile = provider.provider_profile
                except ProviderProfile.DoesNotExist:
                    profile = None
                allowed_modes = list(profile.transport_modes) if profile and profile.transport_modes else []
                if not transport_mode or transport_mode not in allowed_modes:
                    return Response({'message': 'Choisissez un moyen de déplacement enregistré dans votre profil.'}, status=status.HTTP_400_BAD_REQUEST)
                appointment.status = 'in_progress'
                appointment.actual_start_at = now
                appointment.used_transport_mode = transport_mode
                appointment.used_vehicle_make_model = str(profile.vehicle_make_model or '').strip()
                appointment.used_vehicle_registration = str(profile.vehicle_registration or '').strip()
                appointment.used_vehicle_verification_status = profile.vehicle_verification_status or 'unverified'
                appointment.used_vehicle_verified_at = profile.vehicle_verified_at
                appointment.used_vehicle_verification_note = str(profile.vehicle_verification_note or '').strip()
                appointment.used_vehicle_document_recorded = bool(profile.motorcycle_document or profile.car_document)
                appointment.used_driver_license_recorded = bool(profile.driver_license_document)
                changed_fields.extend([
                    'status', 'actual_start_at', 'used_transport_mode', 'used_vehicle_make_model',
                    'used_vehicle_registration', 'used_vehicle_verification_status', 'used_vehicle_verified_at',
                    'used_vehicle_verification_note', 'used_vehicle_document_recorded', 'used_driver_license_recorded',
                ])
            elif appointment.status != 'in_progress':
                return Response({'message': 'Cette étape n’est disponible que pendant une livraison en cours.'}, status=status.HTTP_409_CONFLICT)

            setattr(appointment, field, now)
            if event == 'parcel_handed_over':
                appointment.status = 'completion_requested'
                appointment.actual_end_at = now
                changed_fields.extend(['status', 'actual_end_at'])
            appointment.save(update_fields=list(dict.fromkeys(changed_fields)))
            if event in {'pickup_departure', 'parcel_handed_over'}:
                AppointmentStatusHistory.objects.create(
                    appointment=appointment,
                    status=appointment.status,
                    changed_by=provider,
                )

        next_event = next(
            (name for name, event_field in self.event_fields if getattr(appointment, event_field) is None),
            None,
        )
        return Response({'event': event, 'next_event': next_event, 'status': appointment.status})


class ProviderDeliveryIncidentView(APIView):
    INCIDENT_KINDS = {
        'accident', 'panne', 'colis_endommage', 'client_absent', 'autre',
    }

    def post(self, request, appointment_id):
        body = serializers.Serializer(data=request.data)
        body.fields['kind'] = serializers.ChoiceField(choices=sorted(self.INCIDENT_KINDS))
        body.fields['description'] = serializers.CharField(max_length=2000, allow_blank=False, trim_whitespace=True)
        body.is_valid(raise_exception=True)
        actor_id = request.headers.get('X-Provider-Actor')
        provider = User.objects.filter(pk=actor_id, role='provider', is_active=True).first()
        if provider is None:
            return Response({'message': 'Livreur non autorisé.'}, status=status.HTTP_403_FORBIDDEN)

        with transaction.atomic():
            try:
                appointment = Appointment.objects.select_for_update().get(pk=appointment_id)
            except Appointment.DoesNotExist as exc:
                raise Http404 from exc
            if appointment.provider_id != provider.pk:
                return Response({'message': 'Cette livraison ne vous est pas affectée.'}, status=status.HTTP_403_FORBIDDEN)
            AdminRecord.objects.create(
                record_type='incident',
                title=f"Incident livreur : {body.validated_data['kind']}",
                data={
                    'kind': body.validated_data['kind'],
                    'description': body.validated_data['description'],
                },
                occurred_at=timezone.now(),
                appointment=appointment,
                subject_user=provider,
                created_by=provider,
            )
        return Response({'recorded': True}, status=status.HTTP_201_CREATED)


def _delete_admin_managed_users(users):
    users = list(users)
    if not users:
        return 0

    user_ids = [user.pk for user in users]
    normalized_emails = [user.email.lower() for user in users]
    Appointment.objects.filter(
        Q(customer_id__in=user_ids)
        | Q(provider_id__in=user_ids)
        | Q(service__provider_id__in=user_ids),
    ).delete()
    WithdrawalRequest.objects.filter(provider_id__in=user_ids).delete()
    AuthOtpChallenge.objects.annotate(normalized_email=Lower('email')).filter(
        normalized_email__in=normalized_emails,
    ).delete()
    User.objects.filter(pk__in=user_ids).delete()
    return len(user_ids)


class AdminUserStatusView(APIView):
    def patch(self, request, user_id):
        body = AdminUserStatusInput(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            try:
                user = User.objects.select_for_update().get(pk=user_id)
            except User.DoesNotExist as exc:
                raise Http404 from exc
            if user.role not in ['provider', 'customer', 'enterprise']:
                return Response({'message': 'Ce type de compte ne peut pas être modifié ici.'}, status=status.HTTP_403_FORBIDDEN)
            is_active = body.validated_data['is_active']
            if user.is_active != is_active:
                user.is_active = is_active
                if not is_active:
                    user.token_version += 1
                user.save(update_fields=['is_active', 'token_version', 'updated_at'])
        return Response(UserSerializer(user).data)


class AdminUserDeleteView(APIView):
    def delete(self, _request, user_id):
        with transaction.atomic():
            try:
                user = User.objects.select_for_update().get(pk=user_id)
            except User.DoesNotExist as exc:
                raise Http404 from exc
            if user.role not in ['provider', 'customer', 'enterprise']:
                return Response({'message': 'Ce type de compte ne peut pas être supprimé ici.'}, status=status.HTTP_403_FORBIDDEN)

            _delete_admin_managed_users([user])
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminUserDeleteAllView(APIView):
    def delete(self, _request):
        with transaction.atomic():
            users = User.objects.select_for_update().filter(
                role__in=['provider', 'customer', 'enterprise'],
            )
            deleted_count = _delete_admin_managed_users(users)
        return Response({'deleted_count': deleted_count})


class WithdrawalRequestListCreateView(APIView):
    def get(self, request):
        queryset = WithdrawalRequest.objects.select_related('provider')
        provider_id = request.query_params.get('provider_id')
        if provider_id:
            queryset = queryset.filter(provider_id=provider_id)
        status_filter = request.query_params.get('status')
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return Response(WithdrawalRequestSerializer(queryset, many=True).data)

    def post(self, request):
        body = WithdrawalRequestCreateInput(data=request.data)
        body.is_valid(raise_exception=True)
        provider = body.validated_data['provider_id']
        amount = body.validated_data['amount']
        payout_phone = body.validated_data['payout_phone']

        try:
            with transaction.atomic():
                provider = User.objects.select_for_update().get(pk=provider.pk, role='provider', is_active=True)
                completed_total = Appointment.objects.filter(
                    provider=provider,
                    status='completed',
                ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
                reserved_total = WithdrawalRequest.objects.filter(
                    provider=provider,
                    status__in=['pending', 'paid'],
                ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
                available_balance = completed_total - reserved_total
                if amount > available_balance:
                    return Response(
                        {'message': 'Le montant demandé dépasse le solde de prestations terminées disponible.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                withdrawal = WithdrawalRequest.objects.create(
                    provider=provider,
                    amount=amount,
                    payout_phone=payout_phone,
                )
        except User.DoesNotExist:
            return Response({'message': 'Le compte livreur n’est plus actif.'}, status=status.HTTP_403_FORBIDDEN)
        return Response(WithdrawalRequestSerializer(withdrawal).data, status=status.HTTP_201_CREATED)


class ProviderEarningsView(APIView):
    def get(self, request):
        provider_id = serializers.UUIDField().run_validation(request.query_params.get('provider_id'))
        try:
            provider = User.objects.get(pk=provider_id, role='provider')
        except User.DoesNotExist as exc:
            raise Http404 from exc
        completed_total = Appointment.objects.filter(
            provider=provider,
            status='completed',
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
        reserved_total = WithdrawalRequest.objects.filter(
            provider=provider,
            status__in=['pending', 'paid'],
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0')
        return Response({
            'completed_total': completed_total,
            'available_balance': max(Decimal('0'), completed_total - reserved_total),
        })


class WithdrawalRequestReviewView(APIView):
    def patch(self, request, withdrawal_id):
        body = WithdrawalRequestReviewInput(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            try:
                withdrawal = WithdrawalRequest.objects.select_for_update().select_related('provider').get(pk=withdrawal_id)
            except WithdrawalRequest.DoesNotExist as exc:
                raise Http404 from exc
            if withdrawal.status != 'pending':
                return Response(
                    {'message': 'Cette demande de retrait a déjà été traitée.'},
                    status=status.HTTP_409_CONFLICT,
                )
            withdrawal.status = body.validated_data['status']
            withdrawal.admin_note = body.validated_data['admin_note']
            withdrawal.processed_at = timezone.now()
            withdrawal.save(update_fields=['status', 'admin_note', 'processed_at', 'updated_at'])
        return Response(WithdrawalRequestSerializer(withdrawal).data)


class EnterpriseProfileView(APIView):
    def get_object(self, user_id):
        user = User.objects.get(pk=user_id, role='enterprise')
        profile, _ = EnterpriseProfile.objects.get_or_create(
            user=user,
            defaults={
                'business_name': user.name,
                'phone': user.phone or '',
                'email': user.email,
                'address': user.city,
            },
        )
        return profile

    def get(self, request, user_id):
        try:
            profile = self.get_object(user_id)
        except User.DoesNotExist as exc:
            raise Http404 from exc
        return Response(EnterpriseProfileSerializer(profile).data)

    def patch(self, request, user_id):
        try:
            profile = self.get_object(user_id)
        except User.DoesNotExist as exc:
            raise Http404 from exc
        serializer = EnterpriseProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


PROVIDER_DOCUMENT_FIELDS = {
    'identity_document': ('identity_document', 'identity_document_name', 'identity_document_content_type'),
    'identity_photo': ('identity_photo', 'identity_photo_name', 'identity_photo_content_type'),
    'driver_license_document': ('driver_license_document', 'driver_license_document_name', 'driver_license_document_content_type'),
    'motorcycle_document': ('motorcycle_document', 'motorcycle_document_name', 'motorcycle_document_content_type'),
    'car_document': ('car_document', 'car_document_name', 'car_document_content_type'),
}
PROVIDER_DOCUMENT_TYPES = {
    'application/pdf': {'.pdf'},
    'image/jpeg': {'.jpg', '.jpeg'},
    'image/png': {'.png'},
    'image/webp': {'.webp'},
}
MAX_PROVIDER_DOCUMENT_BYTES = 5 * 1024 * 1024


def serialize_provider_location(profile):
    if (
        profile is None
        or profile.last_latitude is None
        or profile.last_longitude is None
        or profile.last_location_updated_at is None
    ):
        return None
    return {
        'latitude': float(profile.last_latitude),
        'longitude': float(profile.last_longitude),
        'accuracy_m': profile.last_location_accuracy_m,
        'updated_at': profile.last_location_updated_at.isoformat(),
    }


def provider_profile_payload(user, profile):
    documents = {}
    for kind, (file_field, name_field, _content_type_field) in PROVIDER_DOCUMENT_FIELDS.items():
        documents[kind] = {
            'uploaded': bool(getattr(profile, file_field)),
            'file_name': getattr(profile, name_field),
        }
    return {
        'full_name': user.name,
        'phone': user.phone or '',
        'transport_modes': profile.transport_modes or [],
        'vehicle_make_model': profile.vehicle_make_model,
        'vehicle_registration': profile.vehicle_registration,
        'vehicle_verification_status': profile.vehicle_verification_status,
        'documents': documents,
        'location': serialize_provider_location(profile),
    }


def valid_provider_document_signature(content, content_type):
    if content_type == 'application/pdf':
        return content.startswith(b'%PDF-')
    if content_type == 'image/jpeg':
        return content.startswith(b'\xff\xd8\xff')
    if content_type == 'image/png':
        return content.startswith(b'\x89PNG\r\n\x1a\n')
    if content_type == 'image/webp':
        return len(content) >= 12 and content.startswith(b'RIFF') and content[8:12] == b'WEBP'
    return False


class ProviderProfileView(APIView):
    def get_objects(self, user_id):
        user = User.objects.get(pk=user_id, role='provider')
        profile, _ = ProviderProfile.objects.get_or_create(
            user=user,
            defaults={'business_name': user.name, 'bio': 'Livreur Sylas.'},
        )
        return user, profile

    def get(self, _request, user_id):
        try:
            user, profile = self.get_objects(user_id)
        except User.DoesNotExist as exc:
            raise Http404 from exc
        return Response(provider_profile_payload(user, profile))

    def patch(self, request, user_id):
        body = ProviderProfileInput(data=request.data)
        body.is_valid(raise_exception=True)
        try:
            user, profile = self.get_objects(user_id)
        except User.DoesNotExist as exc:
            raise Http404 from exc
        values = body.validated_data
        if User.objects.filter(phone=values['phone']).exclude(pk=user.pk).exists():
            raise serializers.ValidationError({'phone': 'Ce numéro est déjà associé à un autre compte.'})
        with transaction.atomic():
            user.name = values['full_name']
            user.phone = values['phone']
            user.save(update_fields=['name', 'phone', 'updated_at'])
            profile.transport_modes = values['transport_modes']
            profile_update_fields = ['transport_modes', 'updated_at']
            if 'vehicle_make_model' in values:
                profile.vehicle_make_model = values['vehicle_make_model'].strip()
                profile_update_fields.append('vehicle_make_model')
            if 'vehicle_registration' in values:
                profile.vehicle_registration = values['vehicle_registration'].strip()
                profile_update_fields.append('vehicle_registration')
            profile.save(update_fields=profile_update_fields)
        return Response(provider_profile_payload(user, profile))


class ProviderLocationView(APIView):
    def post(self, request, user_id):
        body = ProviderLocationInput(data=request.data)
        body.is_valid(raise_exception=True)
        try:
            user = User.objects.get(pk=user_id, role='provider', is_active=True)
        except User.DoesNotExist as exc:
            raise Http404 from exc
        profile, _ = ProviderProfile.objects.get_or_create(
            user=user,
            defaults={'business_name': user.name, 'bio': 'Livreur Sylas.'},
        )
        values = body.validated_data
        now = timezone.now()
        with transaction.atomic():
            profile.last_latitude = values['latitude']
            profile.last_longitude = values['longitude']
            profile.last_location_accuracy_m = values.get('accuracy_m')
            profile.last_location_updated_at = now
            profile.save(update_fields=[
                'last_latitude', 'last_longitude', 'last_location_accuracy_m', 'last_location_updated_at', 'updated_at',
            ])
            active_deliveries = list(
                Appointment.objects.filter(provider=user, status='in_progress').only('id')
            )
            for delivery in active_deliveries:
                latest_point = delivery.location_points.order_by('-recorded_at', '-id').first()
                if (
                    latest_point is not None
                    and latest_point.latitude == values['latitude']
                    and latest_point.longitude == values['longitude']
                    and (now - latest_point.recorded_at).total_seconds() < 5
                ):
                    continue
                DeliveryLocationPoint.objects.create(
                    appointment=delivery,
                    provider=user,
                    latitude=values['latitude'],
                    longitude=values['longitude'],
                    accuracy_m=values.get('accuracy_m'),
                    recorded_at=now,
                )
        return Response({
            'provider_id': str(user.id),
            'latitude': float(values['latitude']),
            'longitude': float(values['longitude']),
            'accuracy_m': values.get('accuracy_m'),
            'updated_at': now.isoformat(),
            'active_appointment_ids': [str(item.id) for item in active_deliveries],
        }, status=status.HTTP_200_OK)


class AdminTrackingView(APIView):
    def get(self, _request):
        deliveries = Appointment.objects.select_related(
            'service', 'customer', 'provider', 'provider__provider_profile', 'payment',
        ).prefetch_related(
            'location_points',
            'status_history__changed_by',
        ).order_by('-date', '-time', '-created_at')

        drivers = User.objects.filter(role='provider', is_active=True).select_related('provider_profile').order_by('name')
        driver_rows = []
        for driver in drivers:
            try:
                profile = driver.provider_profile
            except ProviderProfile.DoesNotExist:
                profile = None
            driver_rows.append({
                'id': str(driver.id),
                'name': driver.name,
                'business_name': profile.business_name if profile else driver.name,
                'phone': driver.phone,
                'city': driver.city,
                'transport_modes': profile.transport_modes if profile else [],
                'location': serialize_provider_location(profile),
            })

        records = AdminRecord.objects.filter(
            Q(appointment__isnull=False) | Q(record_type='vehicle'),
        ).select_related('appointment', 'subject_user')

        return Response({
            'deliveries': AppointmentSerializer(
                deliveries, many=True, context={'include_admin_delivery_details': True},
            ).data,
            'drivers': driver_rows,
            'records': AdminRecordSerializer(records, many=True).data,
        })


class ProviderProfileDocumentView(APIView):
    def get_objects(self, user_id, kind):
        fields = PROVIDER_DOCUMENT_FIELDS.get(kind)
        if fields is None:
            raise Http404
        try:
            user = User.objects.get(pk=user_id, role='provider')
        except User.DoesNotExist as exc:
            raise Http404 from exc
        profile, _ = ProviderProfile.objects.get_or_create(
            user=user,
            defaults={'business_name': user.name, 'bio': 'Livreur Sylas.'},
        )
        return profile, fields

    def post(self, request, user_id, kind):
        profile, (file_field, name_field, content_type_field) = self.get_objects(user_id, kind)
        content = request._request.body
        content_type = request.META.get('HTTP_X_DOCUMENT_CONTENT_TYPE', '').lower()
        encoded_name = request.META.get('HTTP_X_DOCUMENT_NAME', '')
        try:
            original_name = unquote(encoded_name)
        except Exception:
            original_name = ''
        original_name = original_name.replace('\\', '/').split('/')[-1]
        original_name = re.sub(r'[\x00-\x1f\x7f]', '', original_name).strip()[:180]
        if content_type not in PROVIDER_DOCUMENT_TYPES or (kind == 'identity_photo' and not content_type.startswith('image/')):
            return Response({'message': 'Format accepté : PDF, JPEG, PNG ou WebP (image uniquement pour la photo).'}, status=status.HTTP_400_BAD_REQUEST)
        suffix = original_name.rsplit('.', 1)[-1].lower() if '.' in original_name else ''
        expected_extensions = PROVIDER_DOCUMENT_TYPES.get(content_type, set())

        if not content or len(content) > MAX_PROVIDER_DOCUMENT_BYTES:
            return Response({'message': 'Le fichier est vide ou dépasse la limite de 5 Mo.'}, status=status.HTTP_400_BAD_REQUEST)
        if suffix and f'.{suffix}' not in expected_extensions:
            return Response({'message': 'Le format du fichier ne correspond pas à son type.'}, status=status.HTTP_400_BAD_REQUEST)
        if not valid_provider_document_signature(content, content_type):
            return Response({'message': 'Le contenu du fichier ne correspond pas à un document valide de ce format.'}, status=status.HTTP_400_BAD_REQUEST)

        canonical_extension = sorted(expected_extensions)[0]
        if not original_name:
            original_name = f'{kind}{canonical_extension}'
        stored_file = getattr(profile, file_field)
        previous_name = stored_file.name
        extension = f'.{suffix}' if suffix in {item.lstrip('.') for item in expected_extensions} else canonical_extension
        stored_file.save(
            f'{profile.user_id}/{kind}/{uuid.uuid4().hex}{extension}',
            ContentFile(content),
            save=False,
        )
        setattr(profile, name_field, original_name)
        setattr(profile, content_type_field, content_type)
        profile.save(update_fields=[file_field, name_field, content_type_field, 'updated_at'])
        if previous_name and previous_name != stored_file.name:
            default_storage.delete(previous_name)
        return Response({'kind': kind, 'uploaded': True, 'file_name': original_name}, status=status.HTTP_201_CREATED)

    def get(self, _request, user_id, kind):
        profile, (file_field, name_field, content_type_field) = self.get_objects(user_id, kind)
        stored_file = getattr(profile, file_field)
        if not stored_file:
            raise Http404
        response = FileResponse(
            stored_file.open('rb'),
            as_attachment=False,
            filename=getattr(profile, name_field) or 'document',
            content_type=getattr(profile, content_type_field) or 'application/octet-stream',
        )
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response

class PasswordResetRequestInput(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    code_hash = serializers.RegexField(r'^[0-9a-f]{64}$')
    expires_at = serializers.DateTimeField()


class PasswordResetVerifyInput(serializers.Serializer):
    code_hash = serializers.RegexField(r'^[0-9a-f]{64}$')
    reset_token_hash = serializers.RegexField(r'^[0-9a-f]{64}$')
    reset_expires_at = serializers.DateTimeField()


class PasswordResetCompleteInput(serializers.Serializer):
    token_hash = serializers.RegexField(r'^[0-9a-f]{64}$')
    password_hash = serializers.CharField(min_length=60, max_length=60)


class PasswordResetRequestView(APIView):
    def post(self, request):
        body = PasswordResetRequestInput(data=request.data)
        body.is_valid(raise_exception=True)
        email = body.validated_data['email'].strip().lower()

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is None:
            return Response({'id': None}, status=status.HTTP_202_ACCEPTED)

        now = timezone.now()
        PasswordResetChallenge.objects.filter(created_at__lt=now - timedelta(days=1)).delete()
        with transaction.atomic():
            locked_user = User.objects.select_for_update().get(pk=user.pk)
            if not locked_user.is_active:
                return Response({'id': None}, status=status.HTTP_202_ACCEPTED)
            recent_requests = PasswordResetChallenge.objects.filter(
                user=locked_user,
                created_at__gte=now - timedelta(minutes=15),
            ).count()
            if recent_requests >= 3:
                return Response({'id': None}, status=status.HTTP_202_ACCEPTED)
            PasswordResetChallenge.objects.filter(user=locked_user, used_at__isnull=True).update(used_at=now)
            challenge = PasswordResetChallenge.objects.create(
                user=locked_user,
                code_hash=body.validated_data['code_hash'],
                expires_at=body.validated_data['expires_at'],
            )
        return Response({'id': str(challenge.id)}, status=status.HTTP_201_CREATED)

class PasswordResetVerifyView(APIView):
    def post(self, request, challenge_id):
        body = PasswordResetVerifyInput(data=request.data)
        body.is_valid(raise_exception=True)

        with transaction.atomic():
            try:
                challenge = PasswordResetChallenge.objects.select_for_update().get(pk=challenge_id)
            except PasswordResetChallenge.DoesNotExist:
                return Response({'message': 'Invalid or expired code'}, status=status.HTTP_400_BAD_REQUEST)

            now = timezone.now()
            if challenge.used_at or challenge.verified_at or challenge.expires_at <= now or challenge.attempts >= 5:
                return Response({'message': 'Invalid or expired code'}, status=status.HTTP_400_BAD_REQUEST)
            challenge.attempts += 1
            valid_code = hmac.compare_digest(challenge.code_hash, body.validated_data['code_hash'])
            if valid_code:
                challenge.verified_at = now
                challenge.reset_token_hash = body.validated_data['reset_token_hash']
                challenge.reset_expires_at = body.validated_data['reset_expires_at']
                challenge.save(update_fields=['attempts', 'verified_at', 'reset_token_hash', 'reset_expires_at', 'updated_at'])
            else:
                challenge.save(update_fields=['attempts', 'updated_at'])

        if not valid_code:
            return Response({'message': 'Invalid or expired code'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'verified': True})

class PasswordResetCompleteView(APIView):
    def post(self, request, challenge_id):
        body = PasswordResetCompleteInput(data=request.data)
        body.is_valid(raise_exception=True)

        with transaction.atomic():
            try:
                challenge = PasswordResetChallenge.objects.select_for_update().select_related('user').get(pk=challenge_id)
            except PasswordResetChallenge.DoesNotExist:
                return Response({'message': 'Invalid or expired reset session'}, status=status.HTTP_400_BAD_REQUEST)

            now = timezone.now()
            if (
                challenge.used_at
                or not challenge.verified_at
                or not challenge.reset_expires_at
                or challenge.reset_expires_at <= now
                or not hmac.compare_digest(challenge.reset_token_hash, body.validated_data['token_hash'])
            ):
                return Response({'message': 'Invalid or expired reset session'}, status=status.HTTP_400_BAD_REQUEST)
            challenge.user.password_hash = body.validated_data['password_hash']
            challenge.user.token_version += 1
            challenge.user.save(update_fields=['password_hash', 'token_version', 'updated_at'])
            challenge.used_at = now
            challenge.save(update_fields=['used_at', 'updated_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)

class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.filter(is_active=True).order_by('created_at', 'id')
    serializer_class = CategorySerializer

class ServiceViewSet(viewsets.ModelViewSet):
    queryset = Service.objects.select_related('provider', 'provider__provider_profile', 'category').filter(provider__is_active=True)
    serializer_class = ServiceSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'description', 'provider__provider_profile__business_name']
    ordering_fields = ['price', 'created_at', 'provider__provider_profile__rating']

    def get_queryset(self):
        queryset = super().get_queryset()
        for field in ['category', 'city', 'provider', 'is_active']:
            value = self.request.query_params.get(field)
            if value is None:
                continue
            if field == 'is_active':
                normalized = value.strip().lower()
                if normalized not in {'true', 'false', '1', '0'}:
                    continue
                value = normalized in {'true', '1'}
            queryset = queryset.filter(**{field: value})
        return queryset

class AppointmentViewSet(viewsets.ModelViewSet):
    queryset = Appointment.objects.select_related(
        'service', 'customer', 'provider', 'provider__provider_profile', 'payment', 'customer_rating',
    ).prefetch_related('location_points', 'status_history__changed_by', 'admin_records')
    serializer_class = AppointmentSerializer
    filterset_fields = ['customer', 'provider', 'status', 'date']

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.request.query_params.get('include_admin_delivery_details') == 'true':
            context['include_admin_delivery_details'] = True
        return context

class CustomerPaymentListView(APIView):
    def get(self, request):
        customer_id = serializers.UUIDField().run_validation(request.query_params.get('customer_id'))
        payments = MobileMoneyPayment.objects.select_related('appointment', 'appointment__service').filter(
            appointment__customer_id=customer_id,
        )
        return Response(MobileMoneyPaymentSerializer(payments, many=True).data)

class NotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.select_related('user')
    serializer_class = NotificationSerializer
    filterset_fields = ['user_id']

class AnalyticsView(APIView):
    def get(self, request):
        today = timezone.localdate()
        start = serializers.DateField().run_validation(request.query_params.get('from') or today.replace(day=1))
        end = serializers.DateField().run_validation(request.query_params.get('to') or today)
        if start > end:
            raise serializers.ValidationError({'from': 'La date de début doit précéder la date de fin.'})

        def summarize(period_start, period_end):
            jobs = list(Appointment.objects.filter(created_at__date__range=(period_start, period_end)).select_related('service'))
            counts = {key: 0 for key, _ in Appointment.STATUS_CHOICES}
            for job in jobs:
                counts[job.status] = counts.get(job.status, 0) + 1
            delivery_events = list(Appointment.objects.filter(
                status='completed', actual_end_at__date__range=(period_start, period_end),
            ).select_related('service'))
            classified = [job for job in delivery_events if job.actual_end_at]
            punctual = 0
            late = 0
            for job in classified:
                expected = timezone.make_aware(datetime.combine(job.date, job.time)) + timedelta(minutes=job.service.duration_minutes)
                if job.actual_end_at <= expected:
                    punctual += 1
                else:
                    late += 1

            all_records = list(AdminRecord.objects.all())
            def record_event_date(record):
                value = record.data.get('date') or record.data.get('starts_on') or record.data.get('started_at') or timezone.localdate(record.created_at).isoformat()
                try:
                    return date.fromisoformat(str(value)[:10])
                except ValueError:
                    return timezone.localdate(record.created_at)
            records = [record for record in all_records if period_start <= record_event_date(record) <= period_end]
            invoices = [record for record in all_records if record.record_type == 'invoice_payment']
            billed_invoices = [record for record in invoices if period_start <= record_event_date(record) <= period_end]
            paid_invoices = []
            for record in invoices:
                try:
                    paid_on = date.fromisoformat(str(record.data.get('paid_date', ''))[:10])
                except ValueError:
                    continue
                if period_start <= paid_on <= period_end:
                    paid_invoices.append(record)
            expenses = [record for record in records if record.record_type in {'expense', 'compensation'}]
            invoice_appointment_ids = {record.appointment_id for record in billed_invoices if record.appointment_id}
            billed = sum((Decimal(str(record.data.get('billed_amount', 0))) for record in billed_invoices), Decimal('0'))
            billed += sum((
                job.amount for job in jobs
                if job.amount is not None and job.pk not in invoice_appointment_ids
            ), Decimal('0'))
            admin_collected = sum((
                Decimal(str(record.data.get('paid_amount', 0))) for record in paid_invoices
                if record.data.get('payment_method') != 'mobile_money'
            ), Decimal('0'))
            mobile_payments = MobileMoneyPayment.objects.filter(status='paid', updated_at__date__range=(period_start, period_end))
            collected = admin_collected + (mobile_payments.aggregate(total=Sum('amount'))['total'] or Decimal('0'))
            expenses_total = sum((Decimal(str(record.data.get('amount', 0))) for record in expenses), Decimal('0'))
            complaints = sum(record.record_type == 'complaint' for record in records)
            counts['failed'] = AppointmentStatusHistory.objects.filter(status='failed', changed_at__date__range=(period_start, period_end)).values('appointment_id').distinct().count()
            counts['cancelled'] = AppointmentStatusHistory.objects.filter(status='cancelled', changed_at__date__range=(period_start, period_end)).values('appointment_id').distinct().count()
            total = len(jobs)
            return {
                'from': period_start,
                'to': period_end,
                'total': total,
                'statuses': counts,
                'on_time': punctual,
                'late': late,
                'punctuality_rate': round(punctual / len(classified) * 100, 1) if classified else None,
                'punctuality_sample': len(classified),
                'failure_rate': round(counts.get('failed', 0) / total * 100, 1) if total else 0,
                'complaints': complaints,
                'billed': billed,
                'collected': collected,
                'outstanding': max(Decimal('0'), billed - collected),
                'expenses': expenses_total,
                'estimated_result': billed - expenses_total,
            }

        duration = (end - start).days + 1
        previous_end = start - timedelta(days=1)
        previous_start = previous_end - timedelta(days=duration - 1)
        completed = Appointment.objects.filter(status='completed')
        return Response({
            'users': User.objects.values('role').annotate(count=Count('id')),
            'appointments_by_status': Appointment.objects.values('status').annotate(count=Count('id')),
            'completed_jobs': completed.count(),
            'gross_booking_value': completed.aggregate(total=Sum('amount'))['total'] or 0,
            'active_services': Service.objects.filter(is_active=True).count(),
            'current_period': summarize(start, end),
            'previous_period': summarize(previous_start, previous_end),
        })
