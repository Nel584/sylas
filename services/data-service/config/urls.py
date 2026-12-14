from django.urls import include, path
from rest_framework.routers import DefaultRouter
from core.views import AdminAppointmentOperationsView, AdminDriverAssignmentsView, AdminDriverPhotoView, AdminDriverVehicleVerificationView, AdminRecordDetailView, AdminRecordListCreateView, AdminTrackingView, AdminUserDeleteAllView, AdminUserDeleteView, AdminUserListView, AdminUserStatusView, AnalyticsView, AppointmentViewSet, AuthOtpChallengeCreateView, AuthOtpChallengeVerifyView, CategoryViewSet, CustomerPaymentListView, DeliveryRatingCreateView, EnterpriseProfileView, NotificationViewSet, PasswordResetCompleteView, PasswordResetRequestView, PasswordResetVerifyView, ProviderDeliveryEventView, ProviderDeliveryIncidentView, ProviderEarningsView, ProviderLocationView, ProviderProfileDocumentView, ProviderProfileView, ServiceViewSet, UserByEmailView, UserByPhoneView, UserViewSet, WithdrawalRequestListCreateView, WithdrawalRequestReviewView, health_view

router = DefaultRouter()
router.register('users', UserViewSet)
router.register('categories', CategoryViewSet)
router.register('services', ServiceViewSet)
router.register('appointments', AppointmentViewSet)
router.register('notifications', NotificationViewSet)

urlpatterns = [
    path('health/', health_view),
    path('internal/users/by-email/', UserByEmailView.as_view()),
    path('internal/users/by-phone/', UserByPhoneView.as_view()),
    path('internal/auth-otp-challenges/', AuthOtpChallengeCreateView.as_view()),
    path('internal/auth-otp-challenges/<uuid:challenge_id>/verify/', AuthOtpChallengeVerifyView.as_view()),
    path('internal/admin/users/', AdminUserListView.as_view()),
    path('internal/admin/drivers/', AdminDriverAssignmentsView.as_view()),
    path('internal/admin/drivers/<uuid:user_id>/vehicle-verification/', AdminDriverVehicleVerificationView.as_view()),
    path('internal/admin/drivers/<uuid:user_id>/photo/', AdminDriverPhotoView.as_view()),
    path('internal/admin/tracking/', AdminTrackingView.as_view()),
    path('internal/admin/records/', AdminRecordListCreateView.as_view()),
    path('internal/admin/records/<uuid:record_id>/', AdminRecordDetailView.as_view()),
    path('internal/admin/appointments/<uuid:appointment_id>/operations/', AdminAppointmentOperationsView.as_view()),
    path('internal/provider/appointments/<uuid:appointment_id>/events/', ProviderDeliveryEventView.as_view()),
    path('internal/provider/appointments/<uuid:appointment_id>/incidents/', ProviderDeliveryIncidentView.as_view()),
    path('internal/admin/users/delete-all/', AdminUserDeleteAllView.as_view()),
    path('internal/admin/users/<uuid:user_id>/status/', AdminUserStatusView.as_view()),
    path('internal/admin/users/<uuid:user_id>/', AdminUserDeleteView.as_view()),
    path('internal/withdrawals/', WithdrawalRequestListCreateView.as_view()),
    path('internal/withdrawals/<uuid:withdrawal_id>/', WithdrawalRequestReviewView.as_view()),
    path('internal/payments/', CustomerPaymentListView.as_view()),
    path('internal/provider-earnings/', ProviderEarningsView.as_view()),
    path('internal/enterprise-profiles/<uuid:user_id>/', EnterpriseProfileView.as_view()),
    path('internal/provider-profiles/<uuid:user_id>/', ProviderProfileView.as_view()),
    path('internal/provider-profiles/<uuid:user_id>/location/', ProviderLocationView.as_view()),
    path('internal/provider-profiles/<uuid:user_id>/documents/<str:kind>/', ProviderProfileDocumentView.as_view()),
    path('internal/password-resets/', PasswordResetRequestView.as_view()),
    path('internal/password-resets/<uuid:challenge_id>/verify/', PasswordResetVerifyView.as_view()),
    path('internal/password-resets/<uuid:challenge_id>/complete/', PasswordResetCompleteView.as_view()),
    path('internal/analytics/', AnalyticsView.as_view()),
    path('internal/appointments/<uuid:appointment_id>/rating/', DeliveryRatingCreateView.as_view()),
    path('internal/', include(router.urls)),
]
