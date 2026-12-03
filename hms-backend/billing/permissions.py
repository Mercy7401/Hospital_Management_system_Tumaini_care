from rest_framework.permissions import BasePermission


class CanManageBilling(BasePermission):
    """Only admins and cashiers may see or collect money."""

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and (u.is_superuser or u.role in ("admin", "cashier")))
