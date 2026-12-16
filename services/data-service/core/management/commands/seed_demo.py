from datetime import date, time, timedelta
import bcrypt
from django.core.management.base import BaseCommand
from core.models import Appointment, Category, Notification, ProviderProfile, Service, User

PASSWORD = 'Password123!'


class Command(BaseCommand):
    help = 'Create deterministic demo accounts and marketplace data.'

    def handle(self, *args, **options):
        password_hash = bcrypt.hashpw(PASSWORD.encode(), bcrypt.gensalt(rounds=12)).decode()

        admin, _ = User.objects.update_or_create(
            email='admin@homeserve.local',
            defaults={'name': 'Sylas', 'password_hash': password_hash, 'role': 'admin', 'city': 'Cotonou', 'is_active': True},
        )
        provider, _ = User.objects.update_or_create(
            email='provider@homeserve.local',
            defaults={'name': 'Koffi Agossou', 'password_hash': password_hash, 'role': 'provider', 'city': 'Cotonou', 'is_active': True},
        )
        customer, _ = User.objects.update_or_create(
            email='customer@homeserve.local',
            defaults={'name': 'Aïcha Hounkpatin', 'password_hash': password_hash, 'role': 'customer', 'city': 'Cotonou', 'is_active': True},
        )
        mariam, _ = User.objects.update_or_create(
            email='mariam@homeserve.local',
            defaults={'name': 'Mariam Soglo', 'password_hash': password_hash, 'role': 'customer', 'city': 'Cotonou', 'is_active': True},
        )
        bilal, _ = User.objects.update_or_create(
            email='bilal@homeserve.local',
            defaults={'name': 'Romuald Dossou', 'password_hash': password_hash, 'role': 'customer', 'city': 'Cotonou', 'is_active': True},
        )
        nida, _ = User.objects.update_or_create(
            email='nida@homeserve.local',
            defaults={'name': 'Idrissou Bio', 'password_hash': password_hash, 'role': 'customer', 'city': 'Cotonou', 'is_active': True},
        )

        ProviderProfile.objects.update_or_create(
            user=provider,
            defaults={
                'business_name': 'Sylas Express',
                'bio': 'Livraison rapide et fiable à Cotonou et environs.',
                'verified': True,
                'rating': 4.90,
                'review_count': 428,
            },
        )

        other_providers = []
        provider_rows = [
            ('pharma@sylas.local', 'Jean Kouadio', 'Pharmacie Centrale', 'Cotonou', 'Médicaments et produits de santé livrés rapidement.', 4.80, 311),
            ('resto@sylas.local', 'Fatou Barry', 'Chez Fatou', 'Cotonou', 'Spécialités locales livrées chez vous.', 4.90, 207),
            ('supermarket@sylas.local', 'Moussa Traoré', 'Super Marché Sylas', 'Cotonou', 'Vos courses du quotidien livrées.', 4.70, 189),
        ]
        for email, name, business, city, bio, rating, reviews in provider_rows:
            provider_user, _ = User.objects.update_or_create(
                email=email,
                defaults={'name': name, 'password_hash': password_hash, 'role': 'provider', 'city': city, 'is_active': True},
            )
            ProviderProfile.objects.update_or_create(
                user=provider_user,
                defaults={'business_name': business, 'bio': bio, 'verified': True, 'rating': rating, 'review_count': reviews},
            )
            other_providers.append(provider_user)

        category_data = [
            ('cleaning', 'Cleaning', 'Deep cleaning, sofa, carpet and move-in care', 'Sparkles'),
            ('appliance', 'Appliance Repair', 'AC, refrigerator and washer repair', 'WashingMachine'),
            ('electrical', 'Electrical', 'Safe diagnostics, fixtures and wiring', 'Zap'),
            ('plumbing', 'Plumbing', 'Leaks, drainage and water systems', 'Droplets'),
            ('restaurants-restauration', 'Restaurants et restauration', 'Plats préparés, repas et commandes de restaurants', 'Utensils'),
            ('courses-supermarches', 'Courses et supermarchés', 'Courses du quotidien et produits de supermarché', 'ShoppingBasket'),
            ('pharmacies-parapharmacies', 'Pharmacies et parapharmacies', 'Médicaments et produits de parapharmacie', 'Pill'),
            ('boulangeries-patisseries', 'Boulangeries et pâtisseries', 'Pains, viennoiseries, gâteaux et pâtisseries', 'Croissant'),
            ('fruits-legumes', 'Fruits et légumes', 'Fruits frais, légumes et produits du marché', 'Carrot'),
            ('mode-accessoires', 'Mode et accessoires', 'Vêtements, chaussures et accessoires', 'Shirt'),
            ('electronique-informatique', 'Électronique et informatique', 'Appareils électroniques, accessoires et informatique', 'Laptop'),
            ('colis-documents', 'Colis et documents', 'Transport et livraison de colis et documents', 'Package'),
            ('boissons-eau', 'Boissons et eau', 'Boissons, eau et commandes de rafraîchissements', 'GlassWater'),
            ('cadeaux-fleurs', 'Cadeaux et fleurs', 'Bouquets, cadeaux et petites attentions', 'Flower2'),
            ('pressing-blanchisserie', 'Pressing et blanchisserie', 'Nettoyage, repassage et entretien du linge', 'WashingMachine'),
        ]
        for slug, name, description, icon in category_data:
            Category.objects.update_or_create(id=slug, defaults={'name': name, 'description': description, 'icon': icon, 'is_active': True})

        def service(owner, title, **defaults):
            return Service.objects.update_or_create(provider=owner, title=title, defaults=defaults)[0]

        deep_clean = service(
            provider,
            'Livraison Express Cotonou',
            category_id='colis-documents',
            description='Livraison rapide de colis et documents dans Cotonou et environs.',
            city='Cotonou', price=2500, price_unit='course', duration_minutes=60,
            image_url='https://images.unsplash.com/photo-1566576912321-d58ddd7a6088', is_active=True,
        )
        sofa_clean = service(
            provider,
            'Livraison Courses & Supermarché',
            category_id='courses-supermarches',
            description='Vos courses livrées à domicile depuis les supermarchés partenaires.',
            city='Cotonou', price=3000, price_unit='course', duration_minutes=90,
            image_url='https://images.unsplash.com/photo-1542838132-92c53300491e', is_active=True,
        )
        service(
            other_providers[0],
            'Livraison Pharmacie',
            category_id='pharmacies-parapharmacies',
            description='Médicaments et produits de parapharmacie livrés en urgence.',
            city='Cotonou', price=2000, price_unit='course', duration_minutes=45,
            image_url='https://images.unsplash.com/photo-1587854692152-cbe660dbde88', is_active=True,
        )
        service(
            other_providers[1],
            'Livraison Repas Restaurant',
            category_id='restaurants-restauration',
            description='Vos plats préférés livrés chauds depuis les meilleurs restaurants.',
            city='Cotonou', price=2500, price_unit='course', duration_minutes=45,
            image_url='https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445', is_active=True,
        )
        service(
            other_providers[2],
            'Livraison Courses Quotidiennes',
            category_id='courses-supermarches',
            description='Produits frais, épicerie et boissons livrés à votre porte.',
            city='Cotonou', price=3000, price_unit='course', duration_minutes=90,
            image_url='https://images.unsplash.com/photo-1542838132-92c53300491e', is_active=True,
        )

        appointment_rows = [
            (deep_clean, customer, date.today() + timedelta(days=2), time(10, 30), 'confirmed', 'Quartier Agla, Cotonou'),
            (sofa_clean, customer, date.today() - timedelta(days=3), time(14, 0), 'completed', 'Quartier Agla, Cotonou'),
            (deep_clean, mariam, date.today() + timedelta(days=1), time(9, 0), 'pending', 'Quartier Zogbo, Cotonou'),
            (sofa_clean, bilal, date.today() + timedelta(days=1), time(13, 30), 'confirmed', 'Quartier Fidjrossè, Cotonou'),
            (deep_clean, nida, date.today(), time(16, 0), 'in_progress', 'Quartier Akassato, Cotonou'),
        ]
        for booked_service, booked_customer, visit_date, visit_time, status, address in appointment_rows:
            Appointment.objects.update_or_create(
                service=booked_service,
                customer=booked_customer,
                provider=booked_service.provider,
                defaults={
                    'date': visit_date,
                    'time': visit_time,
                    'address': address,
                    'status': status,
                    'amount': booked_service.price,
                },
            )

        Notification.objects.get_or_create(
            user=customer,
            title='Livraison confirmée',
            defaults={'message': 'Sylas Express a confirmé votre livraison.', 'kind': 'booking_status'},
        )
        self.stdout.write(self.style.SUCCESS('Demo data ready.'))
