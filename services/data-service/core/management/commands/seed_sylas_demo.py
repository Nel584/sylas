from datetime import datetime, time, timedelta

import bcrypt
from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import (
    AdminRecord,
    Appointment,
    AppointmentStatusHistory,
    Category,
    DeliveryLocationPoint,
    DeliveryRating,
    MobileMoneyPayment,
    ProviderProfile,
    Service,
    User,
)


DEMO_PASSWORD = 'SylasDemo2026!'
DEMO_DOMAIN = 'demo.sylas.local'
DEMO_VEHICLE = 'DEMO-MOTO-01'
DEMO_COTONOU_ZONES = {
    'Cadjèhoun': (6.3577, 2.3907),
    'Fidjrossè': (6.3488, 2.3541),
    'Gbégamey': (6.3666, 2.4172),
    'Zogbo': (6.3693, 2.4028),
    'Akpakpa': (6.3655, 2.4541),
    'Agla': (6.3894, 2.3727),
}


class Command(BaseCommand):
    help = 'Create editable Sylas demo accounts and delivery workflows.'

    def handle(self, *args, **options):
        admin = self.demo_user(
            email=f'admin@{DEMO_DOMAIN}',
            name='DÉMO · Administration Sylas',
            role='admin',
        )
        provider = self.demo_user(
            email=f'livreur@{DEMO_DOMAIN}',
            name='DÉMO · Koffi Agossou',
            role='provider',
        )
        bicycle_provider = self.demo_user(
            email=f'livreur-velo@{DEMO_DOMAIN}',
            name='DÉMO · Mariam Soglo',
            role='provider',
        )
        customer = self.demo_user(
            email=f'client@{DEMO_DOMAIN}',
            name='DÉMO · Aïcha Hounkpatin',
            role='customer',
        )
        second_customer = self.demo_user(
            email=f'client-2@{DEMO_DOMAIN}',
            name='DÉMO · Julien Adékambi',
            role='customer',
        )
        inactive_customer = self.demo_user(
            email=f'client-inactif@{DEMO_DOMAIN}',
            name='DÉMO · Client régulier inactif',
            role='customer',
        )

        provider_profile, _ = ProviderProfile.objects.get_or_create(
            user=provider,
            defaults={
                'business_name': 'Livreur Sylas (démo)',
                'bio': 'Profil de démonstration pour parcourir le suivi des livraisons.',
                'verified': True,
                'rating': 4.8,
                'review_count': 1,
                'transport_modes': ['motorcycle'],
            },
        )
        if not provider_profile.transport_modes:
            provider_profile.transport_modes = ['motorcycle']
        vehicle_profile_fields = ['transport_modes', 'updated_at']
        if not provider_profile.vehicle_make_model:
            provider_profile.vehicle_make_model = 'Yamaha Crypton · démo'
            vehicle_profile_fields.append('vehicle_make_model')
        if not provider_profile.vehicle_registration:
            provider_profile.vehicle_registration = DEMO_VEHICLE
            vehicle_profile_fields.append('vehicle_registration')
        if provider_profile.vehicle_verification_status == 'unverified':
            provider_profile.vehicle_verification_status = 'verified'
            provider_profile.vehicle_verified_at = timezone.now()
            provider_profile.vehicle_verification_note = 'Vérification simulée pour les essais de démonstration.'
            vehicle_profile_fields.extend(['vehicle_verification_status', 'vehicle_verified_at', 'vehicle_verification_note'])
        provider_profile.save(update_fields=list(dict.fromkeys(vehicle_profile_fields)))

        bicycle_profile, _ = ProviderProfile.objects.get_or_create(
            user=bicycle_provider,
            defaults={
                'business_name': 'Livreuse vélo Sylas (démo)',
                'bio': 'Profil de démonstration distinct pour essayer le suivi multi-livreur.',
                'transport_modes': ['bicycle'],
                'vehicle_make_model': 'Vélo cargo · démo',
                'vehicle_verification_status': 'incomplete',
                'vehicle_verification_note': 'Profil de démonstration à compléter.',
            },
        )
        if not bicycle_profile.transport_modes:
            bicycle_profile.transport_modes = ['bicycle']
            bicycle_profile.save(update_fields=['transport_modes', 'updated_at'])

        category, _ = Category.objects.get_or_create(
            id='colis-documents',
            defaults={
                'name': 'Colis et documents',
                'description': 'Transport et livraison de colis et documents.',
                'icon': 'Package',
                'is_active': True,
            },
        )
        service, _ = Service.objects.get_or_create(
            provider=provider,
            title='Livraison de colis · Démonstration',
            defaults={
                'category': category,
                'description': 'Service de démonstration pour parcourir les étapes d’une livraison Sylas.',
                'city': 'Cotonou',
                'price': 1500,
                'price_unit': 'course',
                'duration_minutes': 60,
                'image_url': '/images/sylas-home-courier.png',
                'is_active': True,
            },
        )
        bicycle_service, _ = Service.objects.get_or_create(
            provider=bicycle_provider,
            title='Livraison à vélo · Démonstration',
            defaults={
                'category': category,
                'description': 'Course de démonstration à vélo pour essayer le suivi de plusieurs livreurs.',
                'city': 'Cotonou',
                'price': 1200,
                'price_unit': 'course',
                'duration_minutes': 50,
                'image_url': '/images/sylas-home-courier.png',
                'is_active': True,
            },
        )

        now = timezone.localtime(timezone.now())
        today = timezone.localdate()
        completed_start = self.local_datetime(today - timedelta(days=2), time(9, 0))
        completed_end = completed_start + timedelta(minutes=42)
        in_progress_start = now - timedelta(minutes=25)
        in_progress_start = in_progress_start.replace(second=0, microsecond=0)
        confirmed_schedule = now - timedelta(minutes=60)
        confirmed_schedule = confirmed_schedule.replace(second=0, microsecond=0)
        waiting_start = self.local_datetime(today - timedelta(days=1), time(14, 0))
        waiting_end = waiting_start + timedelta(minutes=58)
        incident_start = now - timedelta(minutes=20)
        incident_end = now - timedelta(minutes=8)
        bicycle_start = now - timedelta(minutes=12)
        bicycle_start = bicycle_start.replace(second=0, microsecond=0)
        bicycle_completed_start = self.local_datetime(today - timedelta(days=1), time(11, 0))
        bicycle_completed_end = bicycle_completed_start + timedelta(minutes=36)
        second_completed_start = self.local_datetime(today - timedelta(days=5), time(15, 0))
        second_completed_end = second_completed_start + timedelta(minutes=51)
        failed_start = self.local_datetime(today - timedelta(days=3), time(16, 0))
        failed_at = self.local_datetime(today - timedelta(days=3), time(16, 30))

        deliveries = {
            'pending': self.demo_appointment(
                customer, provider, service, 'pending', today + timedelta(days=1), time(9, 0),
                'Zogbo', 'Cadjèhoun', None, None, None,
            ),
            'confirmed': self.demo_appointment(
                customer, provider, service, 'confirmed', confirmed_schedule.date(), confirmed_schedule.time(),
                'Fidjrossè', 'Gbégamey', None, None, None,
            ),
            'in_progress': self.demo_appointment(
                customer, provider, service, 'in_progress', in_progress_start.date(), in_progress_start.time(),
                'Zogbo', 'Cadjèhoun', None, in_progress_start, None,
            ),
            'completion_requested': self.demo_appointment(
                customer, provider, service, 'completion_requested', waiting_start.date(), waiting_start.time(),
                'Cadjèhoun', 'Fidjrossè', None, waiting_start, waiting_end,
            ),
            'completed': self.demo_appointment(
                customer, provider, service, 'completed', completed_start.date(), completed_start.time(),
                'Zogbo', 'Gbégamey', 1500, completed_start, completed_end,
            ),
            'failed': self.demo_appointment(
                customer, provider, service, 'failed', failed_start.date(), failed_start.time(),
                'Gbégamey', 'Zogbo', None, failed_start, None,
            ),
            'cancelled': self.demo_appointment(
                customer, provider, service, 'cancelled', today - timedelta(days=4), time(10, 0),
                'Fidjrossè', 'Cadjèhoun', None, None, None,
            ),
            'bicycle_in_progress': self.demo_appointment(
                second_customer, bicycle_provider, bicycle_service, 'in_progress', bicycle_start.date(), bicycle_start.time(),
                'Cadjèhoun', 'Akpakpa', None, bicycle_start, None,
            ),
            'bicycle_completed': self.demo_appointment(
                second_customer, bicycle_provider, bicycle_service, 'completed', bicycle_completed_start.date(), bicycle_completed_start.time(),
                'Agla', 'Fidjrossè', 1200, bicycle_completed_start, bicycle_completed_end,
            ),
            'second_completed': self.demo_appointment(
                second_customer, provider, service, 'completed', second_completed_start.date(), second_completed_start.time(),
                'Akpakpa', 'Zogbo', 1500, second_completed_start, second_completed_end,
            ),
        }

        status_paths = {
            'pending': [('pending', 'Demande de démonstration créée', customer, now)],
            'confirmed': [
                ('pending', 'Demande de démonstration créée', customer, now - timedelta(minutes=5)),
                ('confirmed', 'Course de démonstration acceptée', provider, now),
            ],
            'in_progress': [
                ('pending', 'Demande de démonstration créée', customer, in_progress_start - timedelta(minutes=10)),
                ('confirmed', 'Course de démonstration acceptée', provider, in_progress_start - timedelta(minutes=5)),
                ('in_progress', 'Prise en charge de démonstration commencée', provider, in_progress_start),
            ],
            'completion_requested': [
                ('pending', 'Demande de démonstration créée', customer, waiting_start - timedelta(minutes=90)),
                ('confirmed', 'Course de démonstration acceptée', provider, waiting_start - timedelta(minutes=60)),
                ('in_progress', 'Prise en charge de démonstration commencée', provider, waiting_start),
                ('completion_requested', 'Remise de démonstration à confirmer par le client', provider, waiting_end),
            ],
            'completed': [
                ('pending', 'Demande de démonstration créée', customer, completed_start - timedelta(minutes=90)),
                ('confirmed', 'Course de démonstration acceptée', provider, completed_start - timedelta(minutes=60)),
                ('in_progress', 'Prise en charge de démonstration commencée', provider, completed_start),
                ('completion_requested', 'Remise de démonstration à confirmer par le client', provider, completed_end - timedelta(minutes=1)),
                ('completed', 'Livraison de démonstration confirmée par le client', customer, completed_end),
            ],
            'failed': [
                ('pending', 'Demande de démonstration créée', customer, failed_start - timedelta(minutes=15)),
                ('confirmed', 'Course de démonstration acceptée', provider, failed_start - timedelta(minutes=10)),
                ('in_progress', 'Colis de démonstration récupéré', provider, failed_start),
                ('failed', 'Échec de démonstration enregistré', admin, failed_at),
            ],
            'cancelled': [
                ('pending', 'Demande de démonstration créée', customer, self.local_datetime(today - timedelta(days=4), time(9, 30))),
                ('cancelled', 'Annulation de démonstration enregistrée', customer, self.local_datetime(today - timedelta(days=4), time(9, 45))),
            ],
            'bicycle_in_progress': [
                ('pending', 'Demande de démonstration créée', second_customer, bicycle_start - timedelta(minutes=20)),
                ('confirmed', 'Course de démonstration acceptée', bicycle_provider, bicycle_start - timedelta(minutes=15)),
                ('in_progress', 'Colis de démonstration récupéré à vélo', bicycle_provider, bicycle_start),
            ],
            'bicycle_completed': [
                ('pending', 'Demande de démonstration créée', second_customer, bicycle_completed_start - timedelta(minutes=70)),
                ('confirmed', 'Course de démonstration acceptée', bicycle_provider, bicycle_completed_start - timedelta(minutes=50)),
                ('in_progress', 'Colis de démonstration récupéré à vélo', bicycle_provider, bicycle_completed_start),
                ('completion_requested', 'Remise de démonstration signalée au destinataire', bicycle_provider, bicycle_completed_end - timedelta(minutes=1)),
                ('completed', 'Livraison de démonstration confirmée par le client', second_customer, bicycle_completed_end),
            ],
            'second_completed': [
                ('pending', 'Demande de démonstration créée', second_customer, second_completed_start - timedelta(minutes=75)),
                ('confirmed', 'Course de démonstration acceptée', provider, second_completed_start - timedelta(minutes=55)),
                ('in_progress', 'Colis de démonstration récupéré', provider, second_completed_start),
                ('completion_requested', 'Remise de démonstration signalée au destinataire', provider, second_completed_end - timedelta(minutes=1)),
                ('completed', 'Livraison de démonstration confirmée par le client', second_customer, second_completed_end),
            ],
        }
        for key, appointment in deliveries.items():
            self.add_status_history(appointment, status_paths[key])

        route_windows = {
            'in_progress': (in_progress_start, now - timedelta(minutes=2)),
            'bicycle_in_progress': (bicycle_start, now - timedelta(minutes=1)),
            'completed': (completed_start, completed_end),
            'bicycle_completed': (bicycle_completed_start, bicycle_completed_end),
            'second_completed': (second_completed_start, second_completed_end),
            'failed': (failed_start, failed_at - timedelta(minutes=2)),
        }
        for key, (started_at, ended_at) in route_windows.items():
            self.add_demo_location_points(deliveries[key], started_at, ended_at)

        for profile, delivery in [
            (provider_profile, deliveries['in_progress']),
            (bicycle_profile, deliveries['bicycle_in_progress']),
        ]:
            latest_point = delivery.location_points.order_by('-recorded_at').first()
            if latest_point:
                profile.last_latitude = latest_point.latitude
                profile.last_longitude = latest_point.longitude
                profile.last_location_accuracy_m = latest_point.accuracy_m
                profile.last_location_updated_at = timezone.now()
                profile.save(update_fields=[
                    'last_latitude', 'last_longitude', 'last_location_accuracy_m',
                    'last_location_updated_at', 'updated_at',
                ])

        demo_ratings = [
            (deliveries['completed'], customer, provider, 5, 'Colis remis rapidement et en bon état. Avis de démonstration.'),
            (deliveries['second_completed'], second_customer, provider, 3, 'Course correcte, délai un peu long. Avis de démonstration.'),
            (deliveries['bicycle_completed'], second_customer, bicycle_provider, 4, 'Bonne communication pendant la course. Avis de démonstration.'),
        ]
        for appointment, reviewer, rated_provider, score, comment in demo_ratings:
            DeliveryRating.objects.get_or_create(
                appointment=appointment,
                defaults={
                    'customer': reviewer,
                    'provider': rated_provider,
                    'rating': score,
                    'comment': comment,
                },
            )

        for rated_provider, profile in [(provider, provider_profile), (bicycle_provider, bicycle_profile)]:
            ratings = list(DeliveryRating.objects.filter(provider=rated_provider))
            if ratings:
                profile.rating = round(sum(item.rating for item in ratings) / len(ratings), 2)
                profile.review_count = len(ratings)
                profile.save(update_fields=['rating', 'review_count', 'updated_at'])

        for appointment, reference, operator, status_value in [
            (deliveries['completed'], 'DEMO-PAID-001', 'mtn', 'paid'),
            (deliveries['in_progress'], 'DEMO-PEND-002', 'moov', 'pending'),
            (deliveries['failed'], 'DEMO-FAIL-003', 'celtiis', 'failed'),
        ]:
            MobileMoneyPayment.objects.get_or_create(
                appointment=appointment,
                defaults={
                    'reference': reference,
                    'amount': appointment.amount or service.price,
                    'operator': operator,
                    'phone_masked': '+229 •• •• •• 01',
                    'status': status_value,
                },
            )

        self.add_record(
            'vehicle', '[DÉMO] Moto affectée',
            {'registration': DEMO_VEHICLE, 'make_model': 'Moto de démonstration', 'state': 'good', 'availability': 'assigned', 'service_due': (today + timedelta(days=10)).isoformat(), 'replacement': ''},
            admin=admin, subject_user=provider,
        )
        self.add_record(
            'vehicle_maintenance', '[DÉMO] Entretien périodique prévu',
            {'registration': DEMO_VEHICLE, 'date': (today + timedelta(days=10)).isoformat(), 'maintenance_type': 'Entretien périodique', 'status': 'planned', 'cost': 0, 'downtime_days': 0, 'replacement': ''},
            admin=admin, subject_user=provider,
        )
        self.add_record(
            'incident', '[DÉMO] Circulation ralentie pendant une course',
            {'kind': 'circulation', 'started_at': incident_start.isoformat(timespec='minutes'), 'ended_at': incident_end.isoformat(timespec='minutes'), 'vehicle': DEMO_VEHICLE, 'consequence': 'Exemple : retard estimé de 12 minutes sur le trajet.', 'cost': 0, 'solution': 'Exemple : le client a été informé et le trajet a été adapté.', 'cause': 'Circulation dense', 'cause_confidence': 'suspected'},
            admin=admin, subject_user=provider, appointment=deliveries['in_progress'],
        )
        self.add_record(
            'complaint', '[DÉMO] Demande de suivi après un échec',
            {'reason': 'bad_experience', 'status': 'resolved', 'response': 'Exemple : reprise proposée au client, sans remboursement enregistré.', 'resolution_hours': 4, 'refund': 0},
            admin=admin, subject_user=customer, appointment=deliveries['failed'],
        )
        self.add_record(
            'rating', '[DÉMO] Avis après livraison',
            {'rating': 4.0, 'review_count': 2, 'comment': 'Moyenne de deux avis de démonstration; les notes détaillées sont liées aux livraisons terminées.'},
            admin=admin, subject_user=provider, appointment=deliveries['completed'],
        )
        self.add_record(
            'invoice_payment', '[DÉMO] Facture à régler',
            {'billed_amount': 1500, 'paid_amount': 0, 'date': (today - timedelta(days=2)).isoformat(), 'due_date': (today + timedelta(days=5)).isoformat(), 'payment_method': '', 'reference': 'DEMO-FACTURE-001'},
            admin=admin, subject_user=customer, appointment=deliveries['completed'],
        )
        self.add_record(
            'expense', '[DÉMO] Carburant utilisé sur une livraison',
            {'category': 'fuel', 'amount': 300, 'date': (today - timedelta(days=2)).isoformat(), 'description': 'Exemple de dépense de démonstration.', 'vehicle': DEMO_VEHICLE},
            admin=admin, subject_user=provider, appointment=deliveries['completed'],
        )
        self.add_record(
            'compensation', '[DÉMO] Commission de livraison',
            {'category': 'commission', 'amount': 500, 'date': (today - timedelta(days=2)).isoformat(), 'note': 'Montant d’exemple enregistré; aucun versement n’est simulé.'},
            admin=admin, subject_user=provider, appointment=deliveries['completed'],
        )
        self.add_record(
            'absence', '[DÉMO] Congé du livreur planifié',
            {'category': 'conge', 'starts_on': (today + timedelta(days=14)).isoformat(), 'ends_on': (today + timedelta(days=15)).isoformat()},
            admin=admin, subject_user=provider,
        )
        self.add_record(
            'churn', '[DÉMO] Client régulier ayant cessé de commander',
            {'reason': 'delay', 'details': 'Exemple de motif connu à confirmer avec le client.', 'last_order_date': (today - timedelta(days=60)).isoformat()},
            admin=admin, subject_user=inactive_customer,
        )
        self.add_record(
            'corrective_action', '[DÉMO] Réduire les retards liés à la circulation',
            {'problem': 'Exemple : retards sur les trajets aux heures de pointe.', 'action': 'Exemple : vérifier les itinéraires et prévenir le client dès qu’un retard est estimé.', 'owner': 'Administration Sylas (démo)', 'due_date': (today + timedelta(days=7)).isoformat(), 'metric': 'Livraisons à l’heure sur la période', 'status': 'in_progress', 'result': ''},
            admin=admin, subject_user=provider, appointment=deliveries['in_progress'],
        )

        self.stdout.write(self.style.SUCCESS(
            'Données de démonstration Sylas créées ou conservées. '
            f'Comptes : admin@{DEMO_DOMAIN}, livreur@{DEMO_DOMAIN}, livreur-velo@{DEMO_DOMAIN}, '
            f'client@{DEMO_DOMAIN}, client-2@{DEMO_DOMAIN}. '
            f'Mot de passe initial : {DEMO_PASSWORD}'
        ))

    @staticmethod
    def demo_user(*, email, name, role):
        password_hash = bcrypt.hashpw(DEMO_PASSWORD.encode(), bcrypt.gensalt(rounds=12)).decode()
        user, _ = User.objects.get_or_create(
            email=email,
            defaults={
                'name': name,
                'password_hash': password_hash,
                'role': role,
                'city': 'Cotonou',
                'is_active': True,
            },
        )
        return user

    @staticmethod
    def local_datetime(day, at):
        return timezone.make_aware(datetime.combine(day, at), timezone.get_current_timezone())

    @classmethod
    def demo_appointment(cls, customer, provider, service, status, day, at, pickup, destination, amount, actual_start, actual_end):
        pickup_address = f'Adresse de démonstration, quartier {pickup}'
        destination_address = f'Adresse de démonstration, quartier {destination}'
        note = f'Exemple de démonstration modifiable · commande {status}.'
        pickup_coordinates = DEMO_COTONOU_ZONES.get(pickup, (6.3600, 2.4000))
        destination_coordinates = DEMO_COTONOU_ZONES.get(destination, (6.3600, 2.4000))
        try:
            provider_profile = provider.provider_profile
        except ProviderProfile.DoesNotExist:
            provider_profile = None
        transport_modes = list(provider_profile.transport_modes) if provider_profile and provider_profile.transport_modes else []
        vehicle_registration = provider_profile.vehicle_registration if provider_profile else ''
        vehicle_snapshot = bool(actual_start)
        appointment, created = Appointment.objects.get_or_create(
            customer=customer,
            service=service,
            notes=note,
            defaults={
                'provider': provider,
                'date': day,
                'time': at,
                'address': f'{destination_address}, Cotonou',
                'pickup_contact_name': 'Contact démo · départ',
                'pickup_contact_phone': '+229000000001',
                'pickup_city': 'Cotonou',
                'pickup_district': pickup,
                'pickup_address': pickup_address,
                'pickup_latitude': pickup_coordinates[0],
                'pickup_longitude': pickup_coordinates[1],
                'recipient_name': 'Contact démo · réception',
                'recipient_phone': '+229000000002',
                'destination_city': 'Cotonou',
                'destination_district': destination,
                'destination_address': destination_address,
                'destination_latitude': destination_coordinates[0],
                'destination_longitude': destination_coordinates[1],
                'package_type': 'small',
                'actual_start_at': actual_start,
                'actual_end_at': actual_end,
                'assigned_vehicle': vehicle_registration if vehicle_snapshot else '',
                'used_transport_mode': transport_modes[0] if vehicle_snapshot and len(transport_modes) == 1 else '',
                'used_vehicle_make_model': provider_profile.vehicle_make_model if vehicle_snapshot and provider_profile else '',
                'used_vehicle_registration': vehicle_registration if vehicle_snapshot else '',
                'used_vehicle_verification_status': provider_profile.vehicle_verification_status if vehicle_snapshot and provider_profile else '',
                'used_vehicle_verified_at': provider_profile.vehicle_verified_at if vehicle_snapshot and provider_profile else None,
                'used_vehicle_verification_note': provider_profile.vehicle_verification_note if vehicle_snapshot and provider_profile else '',
                'used_vehicle_document_recorded': bool(vehicle_snapshot and provider_profile and (provider_profile.motorcycle_document or provider_profile.car_document)),
                'used_driver_license_recorded': bool(vehicle_snapshot and provider_profile and provider_profile.driver_license_document),
                'status': status,
                'amount': amount,
            },
        )
        if not created:
            changed_fields = []
            for field, value in [
                ('pickup_latitude', pickup_coordinates[0]),
                ('pickup_longitude', pickup_coordinates[1]),
                ('destination_latitude', destination_coordinates[0]),
                ('destination_longitude', destination_coordinates[1]),
            ]:
                if getattr(appointment, field) is None:
                    setattr(appointment, field, value)
                    changed_fields.append(field)
            if actual_start and appointment.actual_start_at is None:
                appointment.actual_start_at = actual_start
                changed_fields.append('actual_start_at')
            if actual_end and appointment.actual_end_at is None:
                appointment.actual_end_at = actual_end
                changed_fields.append('actual_end_at')
            if vehicle_snapshot and not appointment.used_transport_mode and provider_profile:
                appointment.used_transport_mode = transport_modes[0] if len(transport_modes) == 1 else ''
                appointment.used_vehicle_make_model = provider_profile.vehicle_make_model
                appointment.used_vehicle_registration = vehicle_registration
                appointment.used_vehicle_verification_status = provider_profile.vehicle_verification_status
                appointment.used_vehicle_verified_at = provider_profile.vehicle_verified_at
                appointment.used_vehicle_verification_note = provider_profile.vehicle_verification_note
                appointment.used_vehicle_document_recorded = bool(provider_profile.motorcycle_document or provider_profile.car_document)
                appointment.used_driver_license_recorded = bool(provider_profile.driver_license_document)
                changed_fields.extend([
                    'used_transport_mode', 'used_vehicle_make_model', 'used_vehicle_registration',
                    'used_vehicle_verification_status', 'used_vehicle_verified_at',
                    'used_vehicle_verification_note', 'used_vehicle_document_recorded',
                    'used_driver_license_recorded',
                ])
            if changed_fields:
                appointment.save(update_fields=[*changed_fields, 'updated_at'])
        return appointment

    @staticmethod
    def add_demo_location_points(appointment, started_at, ended_at):
        if appointment.location_points.exists():
            return
        pickup = DEMO_COTONOU_ZONES.get(appointment.pickup_district, (6.3600, 2.4000))
        destination = DEMO_COTONOU_ZONES.get(appointment.destination_district, (6.3600, 2.4000))
        duration = max(0, (ended_at - started_at).total_seconds())
        try:
            provider = appointment.provider
        except User.DoesNotExist:
            return
        for index in range(5):
            fraction = index / 4
            DeliveryLocationPoint.objects.create(
                appointment=appointment,
                provider=provider,
                latitude=round(pickup[0] + (destination[0] - pickup[0]) * fraction, 6),
                longitude=round(pickup[1] + (destination[1] - pickup[1]) * fraction, 6),
                accuracy_m=25 + index * 3,
                recorded_at=started_at + timedelta(seconds=duration * fraction),
            )

    @staticmethod
    def add_status_history(appointment, events):
        for status, note, actor, changed_at in events:
            history, created = AppointmentStatusHistory.objects.get_or_create(
                appointment=appointment,
                status=status,
                note=note,
                defaults={'changed_by': actor},
            )
            if created:
                AppointmentStatusHistory.objects.filter(pk=history.pk).update(changed_at=changed_at)

    @staticmethod
    def add_record(record_type, title, data, *, admin, subject_user=None, appointment=None):
        record, created = AdminRecord.objects.get_or_create(
            record_type=record_type,
            title=title,
            appointment=appointment,
            defaults={
                'data': data,
                'subject_user': subject_user,
                'created_by': admin,
            },
        )
        if not created and record_type == 'rating' and title.startswith('[DÉMO]'):
            record.data = data
            record.subject_user = subject_user
            record.save(update_fields=['data', 'subject_user', 'updated_at'])
