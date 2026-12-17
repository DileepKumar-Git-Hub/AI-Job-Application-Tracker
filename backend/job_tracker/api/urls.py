from django.urls import path,include
from accounts import views as UserViews
from rest_framework_simplejwt.views import TokenRefreshView
from rest_framework.throttling import ScopedRateThrottle
class RefreshTokenView(TokenRefreshView):
    permission_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

urlpatterns = [
    path('register/', UserViews.UserCreate.as_view()),
    path('password/change/', UserViews.PasswordChangeView.as_view(), name='password_change'),
    path('token/', UserViews.LoginTokenView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', RefreshTokenView.as_view(), name='token_refresh'),
    path('protected/', UserViews.ProtectedView.as_view(), name='protected'),
]
