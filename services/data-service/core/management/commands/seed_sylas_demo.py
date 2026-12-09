from datetime import datetime, time, timedelta

import bcrypt
from django.core.management.base import BaseCommand
from django.utils import timezone

from core.models import (
    AdminRecord,
    Appointment,
    AppointmentStatusHistory,
    Category,
    ProviderProfile,
    Service,
    User,
)


DEMO_PASSWORD = 'SylasDemo2026!'
DEMO_DOMAIN = 'demo.sylas.local'
DEMO_VEHICLE = 'DEMO-MOTO-01'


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
        customer = self.demo_user(
            email=f'client@{DEMO_DOMAIN}',
            name='DÉMO · Aïcha Hounkpatin',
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
            provider_profile.save(update_fields=['transport_modes', 'updated_at'])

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
                customer, provider, service, 'failed', today - timedelta(days=3), time(16, 0),
                'Gbégamey', 'Zogbo', None, None, None,
            ),
            'cancelled': self.demo_appointment(
                customer, provider, service, 'cancelled', today - timedelta(days=4), time(10, 0),
                'Fidjrossè', 'Cadjèhoun', None, None, None,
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
                ('pending', 'Demande de démonstration créée', customer, self.local_datetime(today - timedelta(days=3), time(15, 0))),
                ('failed', 'Échec de démonstration enregistré', admin, self.local_datetime(today - timedelta(days=3), time(16, 30))),
            ],
            'cancelled': [
                ('pending', 'Demande de démonstration créée', customer, self.local_datetime(today - timedelta(days=4), time(9, 30))),
                ('cancelled', 'Annulation de démonstration enregistrée', customer, self.local_datetime(today - timedelta(days=4), time(9, 45))),
            ],
        }
        for key, appointment in deliveries.items():
            self.add_status_history(appointment, status_paths[key])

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
            {'rating': 4.8, 'review_count': 1, 'comment': 'Exemple d’avis de démonstration, modifiable.'},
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
            f'Comptes : admin@{DEMO_DOMAIN}, livreur@{DEMO_DOMAIN}, client@{DEMO_DOMAIN}. '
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
        appointment, _ = Appointment.objects.get_or_create(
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
                'recipient_name': 'Contact démo · réception',
                'recipient_phone': '+229000000002',
                'destination_city': 'Cotonou',
                'destination_district': destination,
                'destination_address': destination_address,
                'package_type': 'small',
                'actual_start_at': actual_start,
                'actual_end_at': actual_end,
                'assigned_vehicle': DEMO_VEHICLE,
                'status': status,
                'amount': amount,
            },
        )
        return appointment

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
        AdminRecord.objects.get_or_create(
            record_type=record_type,
            title=title,
            appointment=appointment,
            defaults={
                'data': data,
                'subject_user': subject_user,
                'created_by': admin,
            },
        )
