from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView


class LoginView(TokenObtainPairView):
    """POST {email, password} -> {access, refresh}"""
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


class MeView(APIView):
    def get(self, request):
        u = request.user
        return Response({"name": u.display_name, "role": u.get_role_display(), "email": u.email})


class ChangePasswordView(APIView):
    def post(self, request):
        user = request.user
        current = request.data.get("current_password", "")
        new = request.data.get("new_password", "")
        if not user.check_password(current):
            return Response({"detail": "Your current password is incorrect."}, status=400)
        try:
            validate_password(new, user)
        except ValidationError as e:
            return Response({"detail": " ".join(e.messages)}, status=400)
        user.set_password(new)
        user.save()
        return Response({"detail": "Password changed."})
