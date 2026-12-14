import hashlib
from datetime import date, time, timedelta
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from .models import Appointment, AppointmentStatusHistory, AuthOtpChallenge, Category, DeliveryLocationPoint, DeliveryRating, EnterpriseProfile, MobileMoneyPayment, PasswordResetChallenge, ProviderProfile, Service, User, WithdrawalRequest


class AppointmentRulesTests(TestCase):
    def setUp(self):
        self.customer = User.objects.create(name='Customer', email='c@example.com', password_hash='x', role='customer', city='Karachi')
        self.provider = User.objects.create(name='Provider', email='p@example.com', password_hash='x', role='provider', city='Karachi')
        ProviderProfile.objects.create(user=self.provider, business_name='Test Provider')
        category = Category.objects.create(id='cleaning', name='Cleaning')
        self.service = Service.objects.create(provider=self.provider, category=category, title='Deep cleaning', description='Test service description', city='Karachi', price=5000)

    def test_provider_slot_collision_is_prevented(self):
        visit_date = date.today() + timedelta(days=1)
        Appointment.objects.create(service=self.service, customer=self.customer, provider=self.provider, date=visit_date, time=time(10, 0), address='Valid address', amount=5000)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Appointment.objects.create(service=self.service, customer=self.customer, provider=self.provider, date=visit_date, time=time(10, 0), address='Another address', amount=5000)

    def test_serializer_rejects_provider_service_mismatch(self):
        other_provider = User.objects.create(name='Other Provider', email='other@example.com', password_hash='x', role='provider', city='Karachi')
        ProviderProfile.objects.create(user=other_provider, business_name='Other Provider')
        client = APIClient()
        response = client.post('/internal/appointments/', {
            'service_id': str(self.service.id),
            'customer_id': str(self.customer.id),
            'provider_id': str(other_provider.id),
            'date': str(date.today() + timedelta(days=2)),
            'time': '10:00',
            'address': 'A valid customer address',
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 400)

    def test_enterprise_account_can_book_a_service(self):
        enterprise = User.objects.create(
            name='Enterprise',
            email='enterprise@example.com',
            password_hash='x',
            role='enterprise',
            city='Karachi',
        )
        response = APIClient().post('/internal/appointments/', {
            'service_id': str(self.service.id),
            'customer_id': str(enterprise.id),
            'provider_id': str(self.provider.id),
            'date': str(date.today() + timedelta(days=3)),
            'time': '10:00',
            'address': 'Enterprise office address',
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 201)

    def test_mobile_money_booking_creates_only_a_pending_payment_with_masked_phone(self):
        response = APIClient().post('/internal/appointments/', {
            'service_id': str(self.service.id),
            'customer_id': str(self.customer.id),
            'provider_id': str(self.provider.id),
            'date': str(date.today() + timedelta(days=4)),
            'time': '10:00',
            'address': 'A valid customer address',
            'payment_operator': 'mtn',
            'payment_phone': '+2290123456789',
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 201)
        payment = MobileMoneyPayment.objects.get(appointment_id=response.json()['id'])
        self.assertEqual(payment.status, 'pending')
        self.assertEqual(payment.operator, 'mtn')
        self.assertEqual(payment.phone_masked, '+229********89')
        self.assertNotIn('+2290123456789', str(response.json()))
        self.assertEqual(response.json()['payment']['reference'], payment.reference)

        payments = APIClient().get(
            f'/internal/payments/?customer_id={self.customer.id}',
            HTTP_X_INTERNAL_KEY='development-internal-key-change-me',
        )
        self.assertEqual(payments.status_code, 200)
        self.assertEqual(len(payments.json()), 1)
        self.assertEqual(payments.json()[0]['appointment_id'], response.json()['id'])

    def test_mobile_money_operator_and_phone_are_required_together(self):
        response = APIClient().post('/internal/appointments/', {
            'service_id': str(self.service.id),
            'customer_id': str(self.customer.id),
            'provider_id': str(self.provider.id),
            'date': str(date.today() + timedelta(days=5)),
            'time': '10:00',
            'address': 'A valid customer address',
            'payment_operator': 'mtn',
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 400)
        self.assertFalse(MobileMoneyPayment.objects.exists())

    def test_detailed_delivery_saves_both_contacts_and_addresses_without_inventing_a_price(self):
        response = APIClient().post('/internal/appointments/', {
            'service_id': str(self.service.id),
            'customer_id': str(self.customer.id),
            'provider_id': str(self.provider.id),
            'date': str(date.today() + timedelta(days=6)),
            'time': '10:30',
            'address': 'Rue des Palmiers, Zogbo, Cotonou',
            'pickup_contact_name': 'Awa',
            'pickup_contact_phone': '+2290102030405',
            'pickup_city': 'Cotonou',
            'pickup_district': 'Cadjehoun',
            'pickup_address': 'Rue 123',
            'recipient_name': 'Moussa',
            'recipient_phone': '+2290506070809',
            'destination_city': 'Cotonou',
            'destination_district': 'Zogbo',
            'destination_address': 'Rue des Palmiers',
            'package_type': 'small',
            'notes': 'Appeler à l’arrivée',
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')

        self.assertEqual(response.status_code, 201)
        payload = response.json()
        self.assertIsNone(payload['amount'])
        self.assertEqual(payload['pickup_contact_phone'], '+2290102030405')
        self.assertEqual(payload['recipient_phone'], '+2290506070809')
        self.assertEqual(payload['pickup_address'], 'Rue 123')
        self.assertEqual(payload['destination_address'], 'Rue des Palmiers')
        self.assertEqual(payload['status'], 'pending')
        self.assertFalse(MobileMoneyPayment.objects.filter(appointment_id=payload['id']).exists())

    def test_detailed_delivery_rejects_missing_fields_and_identical_addresses(self):
        delivery = {
            'service_id': str(self.service.id),
            'customer_id': str(self.customer.id),
            'provider_id': str(self.provider.id),
            'date': str(date.today() + timedelta(days=7)),
            'time': '10:30',
            'address': 'Rue 123, Cadjehoun, Cotonou',
            'pickup_contact_name': 'Awa',
            'pickup_contact_phone': '+2290102030405',
            'pickup_city': 'Cotonou',
            'pickup_district': 'Cadjehoun',
            'pickup_address': 'Rue 123',
            'recipient_name': 'Moussa',
            'recipient_phone': '+2290506070809',
            'destination_city': 'Cotonou',
            'destination_district': 'Cadjehoun',
            'destination_address': 'Rue 123',
            'package_type': 'small',
        }
        client = APIClient()
        missing_field = client.post(
            '/internal/appointments/',
            {**delivery, 'recipient_name': ''},
            format='json',
            HTTP_X_INTERNAL_KEY='development-internal-key-change-me',
        )
        same_address = client.post(
            '/internal/appointments/',
            delivery,
            format='json',
            HTTP_X_INTERNAL_KEY='development-internal-key-change-me',
        )
        self.assertEqual(missing_field.status_code, 400)
        self.assertEqual(same_address.status_code, 400)
        self.assertFalse(Appointment.objects.exists())


class RegistrationRulesTests(TestCase):
    def test_provider_registration_creates_profile(self):
        client = APIClient()
        response = client.post('/internal/users/', {
            'name': 'New Provider',
            'email': 'PROVIDER2@example.com',
            'password_hash': 'hashed-password',
            'role': 'provider',
            'city': 'Karachi',
            'is_active': True,
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email='provider2@example.com')
        self.assertTrue(ProviderProfile.objects.filter(user=user).exists())

    def test_email_uniqueness_is_case_insensitive(self):
        User.objects.create(name='Existing', email='existing@example.com', password_hash='x', role='customer', city='Karachi')
        client = APIClient()
        response = client.post('/internal/users/', {
            'name': 'Duplicate',
            'email': 'EXISTING@example.com',
            'password_hash': 'x',
            'role': 'customer',
            'city': 'Karachi',
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 400)

    def test_enterprise_registration_saves_optional_phone(self):
        client = APIClient()
        response = client.post('/internal/users/', {
            'name': 'Sylas Enterprise',
            'email': 'business@example.com',
            'phone': '+2290123456789',
            'password_hash': 'hashed-password',
            'role': 'enterprise',
            'city': 'Cotonou',
            'is_active': True,
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email='business@example.com')
        self.assertEqual(user.phone, '+2290123456789')
        self.assertEqual(user.role, 'enterprise')
        self.assertTrue(EnterpriseProfile.objects.filter(user=user, business_name=user.name).exists())

    def test_enterprise_registration_can_omit_phone(self):
        response = APIClient().post('/internal/users/', {
            'name': 'Sylas Enterprise',
            'email': 'business-without-phone@example.com',
            'password_hash': 'hashed-password',
            'role': 'enterprise',
            'city': 'Cotonou',
            'is_active': True,
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email='business-without-phone@example.com')
        self.assertIsNone(user.phone)
        self.assertTrue(EnterpriseProfile.objects.filter(user=user, business_name=user.name).exists())

    def test_phone_number_must_be_unique(self):
        User.objects.create(name='Existing', email='existing@example.com', phone='+2290123456789', password_hash='x', city='Cotonou')
        client = APIClient()
        response = client.post('/internal/users/', {
            'name': 'Duplicate',
            'email': 'duplicate@example.com',
            'phone': '+2290123456789',
            'password_hash': 'x',
            'role': 'customer',
            'city': 'Cotonou',
        }, format='json', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(response.status_code, 400)

class AuthOtpFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.internal_key = 'development-internal-key-change-me'
        self.code_hash = hashlib.sha256(b'123456').hexdigest()

    def request(self, method, path, data=None):
        return getattr(self.client, method)(
            path,
            data,
            format='json',
            HTTP_X_INTERNAL_KEY=self.internal_key,
        )

    def create_registration_challenge(self, **overrides):
        payload = {
            'kind': 'register',
            'email': 'new-provider@example.com',
            'name': 'New Provider',
            'phone': '+2290123456789',
            'role': 'provider',
            'city': 'Cotonou',
            'password_hash': 'x' * 60,
            'code_hash': self.code_hash,
            'expires_at': (timezone.now() + timedelta(minutes=5)).isoformat(),
        }
        payload.update(overrides)
        return self.request('post', '/internal/auth-otp-challenges/', payload)

    def test_registration_creates_account_only_after_valid_sms_code(self):
        started = self.create_registration_challenge()
        self.assertEqual(started.status_code, 201)
        self.assertEqual(started.json()['phone'], '+2290123456789')
        self.assertFalse(User.objects.filter(email='new-provider@example.com').exists())

        verified = self.request(
            'post',
            f"/internal/auth-otp-challenges/{started.json()['id']}/verify/",
            {'code_hash': self.code_hash},
        )
        self.assertEqual(verified.status_code, 200)
        user = User.objects.get(email='new-provider@example.com')
        self.assertEqual(user.role, 'provider')
        self.assertTrue(ProviderProfile.objects.filter(user=user).exists())
        self.assertEqual(verified.json()['user']['id'], str(user.id))

    def test_enterprise_registration_saves_company_identity_and_phone(self):
        started = self.create_registration_challenge(
            email='company@example.com',
            name='Sylas Logistics',
            phone='+2290123456780',
            role='enterprise',
        )
        self.assertEqual(started.status_code, 201)
        verified = self.request(
            'post',
            f"/internal/auth-otp-challenges/{started.json()['id']}/verify/",
            {'code_hash': self.code_hash},
        )
        self.assertEqual(verified.status_code, 200)
        user = User.objects.get(email='company@example.com')
        profile = EnterpriseProfile.objects.get(user=user)
        self.assertEqual(profile.business_name, 'Sylas Logistics')
        self.assertEqual(profile.phone, '+2290123456780')

    def test_invalid_code_increments_attempt_count_and_valid_code_is_one_time(self):
        started = self.create_registration_challenge()
        challenge_id = started.json()['id']

        invalid = self.request(
            'post',
            f'/internal/auth-otp-challenges/{challenge_id}/verify/',
            {'code_hash': hashlib.sha256(b'654321').hexdigest()},
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(AuthOtpChallenge.objects.get(pk=challenge_id).attempts, 1)

        valid = self.request(
            'post',
            f'/internal/auth-otp-challenges/{challenge_id}/verify/',
            {'code_hash': self.code_hash},
        )
        self.assertEqual(valid.status_code, 200)

        replay = self.request(
            'post',
            f'/internal/auth-otp-challenges/{challenge_id}/verify/',
            {'code_hash': self.code_hash},
        )
        self.assertEqual(replay.status_code, 400)

    def test_expired_code_is_rejected(self):
        started = self.create_registration_challenge(expires_at=(timezone.now() - timedelta(seconds=1)).isoformat())
        response = self.request(
            'post',
            f"/internal/auth-otp-challenges/{started.json()['id']}/verify/",
            {'code_hash': self.code_hash},
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(email='new-provider@example.com').exists())


class PasswordResetFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.internal_key = 'development-internal-key-change-me'
        self.user = User.objects.create(
            name='Customer',
            email='customer@example.com',
            password_hash='old-hash',
            role='customer',
            city='Cotonou',
        )

    def create_challenge(self, **overrides):
        values = {
            'user': self.user,
            'code_hash': hashlib.sha256(b'123456').hexdigest(),
            'expires_at': timezone.now() + timedelta(minutes=5),
        }
        values.update(overrides)
        return PasswordResetChallenge.objects.create(**values)

    def post_internal(self, path, body):
        return self.client.post(
            path,
            body,
            format='json',
            HTTP_X_INTERNAL_KEY=self.internal_key,
        )

    def test_valid_code_allows_one_password_reset(self):
        challenge = self.create_challenge()
        token_hash = 'b' * 64
        verify = self.post_internal(f'/internal/password-resets/{challenge.id}/verify/', {
            'code_hash': hashlib.sha256(b'123456').hexdigest(),
            'reset_token_hash': token_hash,
            'reset_expires_at': (timezone.now() + timedelta(minutes=10)).isoformat(),
        })
        self.assertEqual(verify.status_code, 200)

        complete = self.post_internal(f'/internal/password-resets/{challenge.id}/complete/', {
            'token_hash': token_hash,
            'password_hash': 'c' * 60,
        })
        self.assertEqual(complete.status_code, 204)
        self.user.refresh_from_db()
        challenge.refresh_from_db()
        self.assertEqual(self.user.password_hash, 'c' * 60)
        self.assertEqual(self.user.token_version, 1)
        self.assertIsNotNone(challenge.used_at)

        replay = self.post_internal(f'/internal/password-resets/{challenge.id}/complete/', {
            'token_hash': token_hash,
            'password_hash': 'd' * 60,
        })
        self.assertEqual(replay.status_code, 400)

    def test_wrong_code_increments_attempt_count(self):
        challenge = self.create_challenge()
        response = self.post_internal(f'/internal/password-resets/{challenge.id}/verify/', {
            'code_hash': 'a' * 64,
            'reset_token_hash': 'b' * 64,
            'reset_expires_at': (timezone.now() + timedelta(minutes=10)).isoformat(),
        })
        challenge.refresh_from_db()
        self.assertEqual(response.status_code, 400)
        self.assertEqual(challenge.attempts, 1)

    def test_code_is_rejected_after_five_wrong_attempts(self):
        challenge = self.create_challenge()
        wrong_code = {
            'code_hash': 'a' * 64,
            'reset_token_hash': 'b' * 64,
            'reset_expires_at': (timezone.now() + timedelta(minutes=10)).isoformat(),
        }
        for _ in range(5):
            self.assertEqual(
                self.post_internal(f'/internal/password-resets/{challenge.id}/verify/', wrong_code).status_code,
                400,
            )
        challenge.refresh_from_db()
        self.assertEqual(challenge.attempts, 5)
        correct_code = {
            **wrong_code,
            'code_hash': hashlib.sha256(b'123456').hexdigest(),
        }
        self.assertEqual(
            self.post_internal(f'/internal/password-resets/{challenge.id}/verify/', correct_code).status_code,
            400,
        )

    def test_expired_code_cannot_be_verified(self):
        challenge = self.create_challenge(expires_at=timezone.now() - timedelta(seconds=1))
        response = self.post_internal(f'/internal/password-resets/{challenge.id}/verify/', {
            'code_hash': hashlib.sha256(b'123456').hexdigest(),
            'reset_token_hash': 'b' * 64,
            'reset_expires_at': (timezone.now() + timedelta(minutes=10)).isoformat(),
        })
        self.assertEqual(response.status_code, 400)

    def test_reset_request_for_unknown_email_does_not_create_challenge(self):
        response = self.post_internal('/internal/password-resets/', {
            'email': 'unknown@example.com',
            'code_hash': 'a' * 64,
            'expires_at': (timezone.now() + timedelta(minutes=5)).isoformat(),
        })
        self.assertEqual(response.status_code, 202)
        self.assertIsNone(response.json()['id'])
        self.assertEqual(PasswordResetChallenge.objects.count(), 0)

class EnterpriseProfileTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create(
            name='Pharmacie Eden',
            email='eden@example.com',
            password_hash='x',
            role='enterprise',
            city='Cotonou',
        )
        self.path = f'/internal/enterprise-profiles/{self.user.id}/'

    def request(self, method, path, data=None):
        return getattr(self.client, method)(
            path,
            data,
            format='json',
            HTTP_X_INTERNAL_KEY='development-internal-key-change-me',
        )

    def test_profile_is_created_from_the_authenticated_business_account(self):
        response = self.request('get', self.path)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['business_name'], 'Pharmacie Eden')
        self.assertEqual(response.json()['email'], 'eden@example.com')

    def test_enterprise_can_save_its_business_details(self):
        self.request('get', self.path)
        response = self.request('patch', self.path, {
            'sector': 'Pharmacie',
            'rccm': 'RCCM-12345-BN',
            'description': 'Pharmacie et produits de santé.',
            'business_days': 'Lundi - Samedi',
            'opens_at': '07:00',
            'closes_at': '20:00',
        })
        self.assertEqual(response.status_code, 200)
        profile = EnterpriseProfile.objects.get(user=self.user)
        self.assertEqual(profile.sector, 'Pharmacie')
        self.assertEqual(profile.rccm, 'RCCM-12345-BN')
        self.assertEqual(str(profile.opens_at), '07:00:00')

    def test_non_enterprise_account_cannot_open_an_enterprise_profile(self):
        customer = User.objects.create(
            name='Customer',
            email='customer-profile@example.com',
            password_hash='x',
            role='customer',
            city='Cotonou',
        )
        response = self.request('get', f'/internal/enterprise-profiles/{customer.id}/')
        self.assertEqual(response.status_code, 404)


class AdminAccountManagementTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.internal_key = 'development-internal-key-change-me'
        self.provider = User.objects.create(
            name='Provider',
            email='provider-admin@example.com',
            password_hash='x',
            role='provider',
            city='Cotonou',
        )
        self.customer = User.objects.create(
            name='Customer',
            email='customer-admin@example.com',
            password_hash='x',
            role='customer',
            city='Cotonou',
        )
        self.admin = User.objects.create(
            name='Admin',
            email='admin@example.com',
            password_hash='x',
            role='admin',
            city='Cotonou',
        )

    def request(self, method, path, data=None):
        return getattr(self.client, method)(
            path,
            data,
            format='json',
            HTTP_X_INTERNAL_KEY=self.internal_key,
        )

    def test_account_listing_excludes_admins_and_password_hashes(self):
        response = self.request('get', '/internal/admin/users/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual({row['id'] for row in response.json()}, {str(self.provider.id), str(self.customer.id)})
        self.assertNotIn('password_hash', response.json()[0])
        self.assertIn('token_version', response.json()[0])

    def test_disabling_an_account_invalidates_its_sessions(self):
        response = self.request('patch', f'/internal/admin/users/{self.provider.id}/status/', {'is_active': False})
        self.assertEqual(response.status_code, 200)
        self.provider.refresh_from_db()
        self.assertFalse(self.provider.is_active)
        self.assertEqual(self.provider.token_version, 1)

    def test_administrator_accounts_cannot_be_disabled_from_account_management(self):
        response = self.request('patch', f'/internal/admin/users/{self.admin.id}/status/', {'is_active': False})
        self.assertEqual(response.status_code, 403)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_active)

    def test_account_deletion_removes_linked_history_and_account_data(self):
        category = Category.objects.create(id='admin-delete-test', name='Test')
        service = Service.objects.create(
            provider=self.provider,
            category=category,
            title='Provider service',
            description='Service used to verify permanent account deletion.',
            city='Cotonou',
            price=1000,
        )
        appointment = Appointment.objects.create(
            service=service,
            customer=self.customer,
            provider=self.provider,
            date=date.today() + timedelta(days=1),
            time=time(10, 0),
            address='Cotonou, quartier central',
            amount=1000,
        )
        withdrawal = WithdrawalRequest.objects.create(
            provider=self.provider,
            amount=1000,
            payout_phone='+2290123456789',
        )

        response = self.request('delete', f'/internal/admin/users/{self.provider.id}/')

        self.assertEqual(response.status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.provider.id).exists())
        self.assertFalse(Appointment.objects.filter(pk=appointment.id).exists())
        self.assertFalse(Service.objects.filter(pk=service.id).exists())
        self.assertFalse(WithdrawalRequest.objects.filter(pk=withdrawal.id).exists())
        self.assertTrue(User.objects.filter(pk=self.customer.id).exists())

    def test_administrator_accounts_cannot_be_deleted_from_account_management(self):
        response = self.request('delete', f'/internal/admin/users/{self.admin.id}/')
        self.assertEqual(response.status_code, 403)
        self.assertTrue(User.objects.filter(pk=self.admin.id).exists())

    def test_bulk_account_deletion_removes_all_non_admin_accounts_and_linked_data(self):
        category = Category.objects.create(id='admin-delete-all-test', name='Test')
        service = Service.objects.create(
            provider=self.provider,
            category=category,
            title='Provider service',
            description='Service used to verify bulk account deletion.',
            city='Cotonou',
            price=1000,
        )
        appointment = Appointment.objects.create(
            service=service,
            customer=self.customer,
            provider=self.provider,
            date=date.today() + timedelta(days=1),
            time=time(11, 0),
            address='Cotonou, quartier central',
            amount=1000,
        )
        WithdrawalRequest.objects.create(
            provider=self.provider,
            amount=1000,
            payout_phone='+2290123456789',
        )

        response = self.request('delete', '/internal/admin/users/delete-all/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'deleted_count': 2})
        self.assertFalse(User.objects.filter(pk__in=[self.provider.id, self.customer.id]).exists())
        self.assertFalse(Appointment.objects.filter(pk=appointment.id).exists())
        self.assertFalse(Service.objects.filter(pk=service.id).exists())
        self.assertFalse(WithdrawalRequest.objects.exists())
        self.assertTrue(User.objects.filter(pk=self.admin.id).exists())

    def test_disabling_a_provider_hides_their_services(self):
        category = Category.objects.create(id='admin-account-test', name='Test')
        Service.objects.create(
            provider=self.provider,
            category=category,
            title='Provider service',
            description='Service used to verify disabled providers are hidden.',
            city='Cotonou',
            price=1000,
        )
        self.request('patch', f'/internal/admin/users/{self.provider.id}/status/', {'is_active': False})
        response = self.request('get', '/internal/services/', {'is_active': 'true'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['count'], 0)


class WithdrawalRequestTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.internal_key = 'development-internal-key-change-me'
        self.provider = User.objects.create(
            name='Provider',
            email='provider-withdrawal@example.com',
            password_hash='x',
            role='provider',
            city='Cotonou',
        )
        self.customer = User.objects.create(
            name='Customer',
            email='customer-withdrawal@example.com',
            password_hash='x',
            role='customer',
            city='Cotonou',
        )
        category = Category.objects.create(id='withdrawal-test', name='Test')
        service = Service.objects.create(
            provider=self.provider,
            category=category,
            title='Completed service',
            description='Service used to test a withdrawal request.',
            city='Cotonou',
            price=5000,
        )
        Appointment.objects.create(
            service=service,
            customer=self.customer,
            provider=self.provider,
            date=date.today(),
            time=time(10, 0),
            address='Customer address for completed service',
            amount=5000,
            status='completed',
        )

    def request(self, method, path, data=None):
        return getattr(self.client, method)(
            path,
            data,
            format='json',
            HTTP_X_INTERNAL_KEY=self.internal_key,
        )

    def create_withdrawal(self, amount):
        return self.request('post', '/internal/withdrawals/', {
            'provider_id': str(self.provider.id),
            'amount': amount,
            'payout_phone': '+2290123456789',
        })

    def test_withdrawal_requests_cannot_exceed_unreserved_completed_amounts(self):
        response = self.create_withdrawal('4000')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.create_withdrawal('1001').status_code, 400)
        self.assertEqual(self.create_withdrawal('0.5').status_code, 400)

    def test_only_pending_withdrawals_can_be_processed_and_paid_amount_stays_reserved(self):
        withdrawal = self.create_withdrawal('5000')
        self.assertEqual(withdrawal.status_code, 201)
        withdrawal_id = withdrawal.json()['id']

        processed = self.request('patch', f'/internal/withdrawals/{withdrawal_id}/', {'status': 'paid'})
        self.assertEqual(processed.status_code, 200)
        self.assertEqual(self.create_withdrawal('1').status_code, 400)
        self.assertEqual(self.request('patch', f'/internal/withdrawals/{withdrawal_id}/', {'status': 'rejected'}).status_code, 409)

    def test_rejected_withdrawal_releases_the_reserved_amount(self):
        withdrawal = self.create_withdrawal('5000')
        response = self.request('patch', f"/internal/withdrawals/{withdrawal.json()['id']}/", {'status': 'rejected'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.create_withdrawal('5000').status_code, 201)

    def test_provider_earnings_include_all_completed_services_and_reserved_requests(self):
        self.assertEqual(self.create_withdrawal('1500').status_code, 201)
        response = self.request('get', f'/internal/provider-earnings/?provider_id={self.provider.id}')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['completed_total'], 5000.0)
        self.assertEqual(response.json()['available_balance'], 3500.0)


class HealthEndpointTests(TestCase):
    def test_health_endpoint_is_public_and_returns_ok(self):
        response = self.client.get('/health/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'status': 'ok', 'service': 'data-service'})

    def test_internal_endpoint_still_requires_service_key(self):
        response = self.client.get('/internal/services/')
        self.assertEqual(response.status_code, 401)


class DeliveryCategoryTests(TestCase):
    def test_delivery_categories_are_available_to_service_filters(self):
        response = self.client.get(
            '/internal/categories/',
            HTTP_X_INTERNAL_KEY='development-internal-key-change-me',
        )
        self.assertEqual(response.status_code, 200)
        categories = {item['id']: item['name'] for item in response.json()['results']}
        self.assertEqual(categories['restaurants-restauration'], 'Restaurants et restauration')
        self.assertEqual(categories['courses-supermarches'], 'Courses et supermarchés')
        self.assertEqual(categories['pharmacies-parapharmacies'], 'Pharmacies et parapharmacies')
        self.assertEqual(categories['boulangeries-patisseries'], 'Boulangeries et pâtisseries')
        self.assertEqual(categories['fruits-legumes'], 'Fruits et légumes')
        self.assertEqual(categories['mode-accessoires'], 'Mode et accessoires')
        self.assertEqual(categories['electronique-informatique'], 'Électronique et informatique')
        self.assertEqual(categories['colis-documents'], 'Colis et documents')
        self.assertEqual(categories['boissons-eau'], 'Boissons et eau')
        self.assertEqual(categories['cadeaux-fleurs'], 'Cadeaux et fleurs')
        self.assertEqual(categories['pressing-blanchisserie'], 'Pressing et blanchisserie')


class AdminDriverAssignmentsTests(TestCase):
    def test_admin_driver_list_uses_recorded_appointments_and_separates_service_only_providers(self):
        customer = User.objects.create(
            name='Customer',
            email='driver-assignments-customer@example.com',
            password_hash='x',
            role='customer',
            city='Cotonou',
        )
        assigned_provider = User.objects.create(
            name='Assigned Driver',
            email='assigned-driver@example.com',
            phone='+2290123456789',
            password_hash='x',
            role='provider',
            city='Porto-Novo',
        )
        service_only_provider = User.objects.create(
            name='Service Only Driver',
            email='service-only-driver@example.com',
            password_hash='x',
            role='provider',
            city='Parakou',
        )
        ProviderProfile.objects.create(
            user=assigned_provider,
            business_name='Assigned Driver',
            transport_modes=['motorcycle', 'car'],
            vehicle_make_model='Current profile vehicle',
            vehicle_registration='OLD-REG',
            vehicle_verification_status='unverified',
        )
        category = Category.objects.create(id='driver-assignment-test', name='Test')
        assigned_service = Service.objects.create(
            provider=assigned_provider,
            category=category,
            title='Assigned delivery service',
            description='Service used to verify a recorded driver assignment.',
            city='Porto-Novo',
            price=5000,
        )
        Service.objects.create(
            provider=service_only_provider,
            category=category,
            title='Unassigned delivery service',
            description='Service used to verify service-only providers are separated.',
            city='Parakou',
            price=3000,
        )
        appointment = Appointment.objects.create(
            service=assigned_service,
            customer=customer,
            provider=assigned_provider,
            date=date.today() + timedelta(days=1),
            time=time(10, 0),
            address='Legacy destination address',
            destination_city='Abomey-Calavi',
            destination_district='Zogbadjè',
            destination_address='Rue du marché',
            amount=5000,
            status='completed',
            actual_start_at=timezone.now(),
            actual_end_at=timezone.now(),
            used_transport_mode='car',
            used_vehicle_make_model='Toyota Corolla',
            used_vehicle_registration='BJ-1234-AB',
            used_vehicle_verification_status='verified',
            used_vehicle_verified_at=timezone.now() - timedelta(days=1),
            used_vehicle_verification_note='Pièces contrôlées',
            used_vehicle_document_recorded=True,
            used_driver_license_recorded=True,
        )
        AppointmentStatusHistory.objects.create(appointment=appointment, status='in_progress', changed_by=assigned_provider)
        AppointmentStatusHistory.objects.create(appointment=appointment, status='completed', changed_by=customer)
        DeliveryRating.objects.create(
            appointment=appointment,
            customer=customer,
            provider=assigned_provider,
            rating=4,
            comment='Livraison soignée.',
        )

        response = APIClient().get(
            '/internal/admin/drivers/',
            HTTP_X_INTERNAL_KEY='development-internal-key-change-me',
        )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(len(payload['assigned_drivers']), 1)
        assigned_driver = payload['assigned_drivers'][0]
        self.assertEqual(assigned_driver['id'], str(assigned_provider.id))
        self.assertEqual(assigned_driver['name'], 'Assigned Driver')
        self.assertEqual(assigned_driver['phone'], '+2290123456789')
        self.assertEqual(assigned_driver['city'], 'Porto-Novo')
        self.assertEqual(len(assigned_driver['deliveries']), 1)
        self.assertEqual(assigned_driver['deliveries'][0]['id'], str(appointment.id))
        self.assertEqual(assigned_driver['deliveries'][0]['provider_id'], str(assigned_provider.id))
        self.assertEqual(assigned_driver['deliveries'][0]['destination_address'], 'Rue du marché')
        self.assertEqual(assigned_driver['deliveries'][0]['status'], 'completed')
        self.assertEqual(assigned_driver['deliveries'][0]['used_transport_mode'], 'car')
        self.assertEqual(assigned_driver['deliveries'][0]['vehicle_summary']['vehicle_type'], 'car')
        self.assertEqual(assigned_driver['deliveries'][0]['vehicle_summary']['make_model'], 'Toyota Corolla')
        self.assertEqual(assigned_driver['deliveries'][0]['vehicle_summary']['registration'], 'BJ-1234-AB')
        self.assertEqual(assigned_driver['deliveries'][0]['vehicle_summary']['verification_status'], 'verified')
        self.assertTrue(assigned_driver['deliveries'][0]['vehicle_summary']['has_vehicle_document'])
        self.assertTrue(assigned_driver['deliveries'][0]['vehicle_summary']['has_driver_license'])
        self.assertEqual(assigned_driver['deliveries'][0]['customer_rating']['rating'], 4)
        self.assertEqual(assigned_driver['deliveries'][0]['customer_rating']['comment'], 'Livraison soignée.')
        self.assertEqual(assigned_driver['review_count'], 1)
        self.assertEqual(payload['service_only_drivers'], [{
            'id': str(service_only_provider.id),
            'name': 'Service Only Driver',
            'phone': None,
            'city': 'Parakou',
            'service_count': 1,
        }])

    def test_admin_driver_list_requires_internal_service_key(self):
        response = APIClient().get('/internal/admin/drivers/')
        self.assertEqual(response.status_code, 401)


class SylasDemoSeedTests(TestCase):
    def test_seed_creates_multi_driver_tracking_examples_and_is_idempotent(self):
        call_command('seed_sylas_demo', verbosity=0)

        demo_appointments = Appointment.objects.filter(notes__startswith='Exemple de démonstration')
        self.assertEqual(demo_appointments.count(), 10)
        self.assertEqual(DeliveryRating.objects.count(), 3)
        self.assertEqual(MobileMoneyPayment.objects.count(), 3)
        self.assertEqual(DeliveryLocationPoint.objects.count(), 30)

        active_deliveries = demo_appointments.filter(status='in_progress')
        self.assertEqual(active_deliveries.count(), 2)
        self.assertTrue(all(delivery.used_transport_mode for delivery in active_deliveries))
        self.assertTrue(all(delivery.location_points.count() == 5 for delivery in active_deliveries))

        courier = User.objects.get(email='livreur@demo.sylas.local')
        profile = courier.provider_profile
        self.assertEqual(profile.review_count, 2)
        self.assertEqual(float(profile.rating), 4.0)
        self.assertTrue(profile.last_location_updated_at)

        call_command('seed_sylas_demo', verbosity=0)
        self.assertEqual(Appointment.objects.filter(notes__startswith='Exemple de démonstration').count(), 10)
        self.assertEqual(DeliveryRating.objects.count(), 3)
        self.assertEqual(MobileMoneyPayment.objects.count(), 3)
        self.assertEqual(DeliveryLocationPoint.objects.count(), 30)


class GpsTrackingTests(TestCase):
    def setUp(self):
        self.customer = User.objects.create(
            name='Client Test',
            email='gps-client@example.com',
            phone='+2290196000001',
            password_hash='x',
            role='customer',
            city='Cotonou',
        )
        self.provider = User.objects.create(
            name='Livreur GPS',
            email='gps-driver@example.com',
            phone='+2290197000002',
            password_hash='x',
            role='provider',
            city='Cotonou',
        )
        ProviderProfile.objects.create(user=self.provider, business_name='Livreur GPS')
        category = Category.objects.create(id='colis-gps', name='Colis GPS')
        self.service = Service.objects.create(
            provider=self.provider,
            category=category,
            title='Course Cotonou',
            description='Livraison rapide avec suivi.',
            city='Cotonou',
            price=1500,
        )
        self.appointment = Appointment.objects.create(
            service=self.service,
            customer=self.customer,
            provider=self.provider,
            date=date.today() + timedelta(days=1),
            time=time(10, 0),
            address='Akpakpa, Cotonou',
            status='in_progress',
        )

    def test_admin_tracking_starts_with_null_gps_and_records_real_provider_location(self):
        client = APIClient()
        initial = client.get('/internal/admin/tracking/', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(initial.status_code, 200)
        initial_payload = initial.json()
        self.assertIsNone(initial_payload['drivers'][0]['location'])
        self.assertIsNone(initial_payload['deliveries'][0]['driver_location'])
        self.assertEqual(initial_payload['deliveries'][0]['route_points'], [])
        self.assertEqual(initial_payload['deliveries'][0]['provider_phone'], '+2290197000002')

        ping = client.post(
            f'/internal/provider-profiles/{self.provider.id}/location/',
            {'latitude': 6.370312, 'longitude': 2.391234, 'accuracy_m': 14},
            format='json',
            HTTP_X_INTERNAL_KEY='development-internal-key-change-me',
        )
        self.assertEqual(ping.status_code, 200)
        self.assertEqual(ping.json()['active_appointment_ids'], [str(self.appointment.id)])

        updated = client.get('/internal/admin/tracking/', HTTP_X_INTERNAL_KEY='development-internal-key-change-me')
        self.assertEqual(updated.status_code, 200)
        updated_payload = updated.json()
        self.assertAlmostEqual(updated_payload['drivers'][0]['location']['latitude'], 6.370312, places=6)
        self.assertAlmostEqual(updated_payload['drivers'][0]['location']['longitude'], 2.391234, places=6)
        self.assertEqual(updated_payload['drivers'][0]['location']['accuracy_m'], 14)
        self.assertEqual(len(updated_payload['deliveries'][0]['route_points']), 1)
        self.assertAlmostEqual(updated_payload['deliveries'][0]['route_points'][0]['latitude'], 6.370312, places=6)
