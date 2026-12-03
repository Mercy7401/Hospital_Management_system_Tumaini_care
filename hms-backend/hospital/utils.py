from rest_framework import serializers


def find_or_error(model, label, **lookup):
    """Resolve a name/code sent by the frontend into a database row."""
    obj = model.objects.filter(**lookup).first()
    if obj is None:
        raise serializers.ValidationError({label: f"Unknown {label}."})
    return obj
