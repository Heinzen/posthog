from typing import Any

from rest_framework import serializers, viewsets

from posthog.api.routing import TeamAndOrgViewSetMixin
from posthog.settings import EE_AVAILABLE

from products.early_access_features.backend.models import EarlyAccessFeature

from ee.models.rbac.role import Role

from .models import ProductArea, ProductItem, ProductItemStage


class ProductAreaSerializer(serializers.ModelSerializer):
    role_id = serializers.UUIDField(required=False, allow_null=True)

    class Meta:
        model = ProductArea
        fields = ["id", "name", "role_id", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate_role_id(self, value: str | None) -> str | None:
        if value is not None:
            if not EE_AVAILABLE:
                raise serializers.ValidationError("Roles are not available without an enterprise license.")
            if not Role.objects.filter(id=value).exists():
                raise serializers.ValidationError("Role does not exist.")
        return value

    def create(self, validated_data: dict[str, Any]) -> ProductArea:
        validated_data["team_id"] = self.context["team_id"]
        return super().create(validated_data)


class ProductAreaViewSet(TeamAndOrgViewSetMixin, viewsets.ModelViewSet):
    scope_object = "product_area"
    queryset = ProductArea.objects.all()
    serializer_class = ProductAreaSerializer


class ProductItemStageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductItemStage
        fields = ["id", "item_type", "name", "order", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate(self, data: dict[str, Any]) -> dict[str, Any]:
        item_type = data.get("item_type")
        if item_type and item_type not in ProductItemStage.ItemType.values:
            raise serializers.ValidationError(
                f"Invalid item_type. Must be one of: {', '.join(ProductItemStage.ItemType.values)}"
            )
        return data

    def create(self, validated_data: dict[str, Any]) -> ProductItemStage:
        validated_data["team_id"] = self.context["team_id"]
        return super().create(validated_data)


class ProductItemStageViewSet(TeamAndOrgViewSetMixin, viewsets.ModelViewSet):
    scope_object = "product_item_stage"
    queryset = ProductItemStage.objects.all()
    serializer_class = ProductItemStageSerializer

    def _ensure_default_stages(self) -> None:
        team_id = self.team_id
        if not ProductItemStage.objects.filter(team_id=team_id).exists():
            default_stages = ProductItemStage.get_default_stages()
            stages_to_create = []
            for item_type, stage_names in default_stages.items():
                for order, name in enumerate(stage_names):
                    stages_to_create.append(
                        ProductItemStage(team_id=team_id, item_type=item_type, name=name, order=order)
                    )
            ProductItemStage.objects.bulk_create(stages_to_create)

    def list(self, request: Any, *args: Any, **kwargs: Any) -> Any:
        self._ensure_default_stages()
        return super().list(request, *args, **kwargs)


class MinimalProductItemStageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductItemStage
        fields = ["id", "item_type", "name", "order"]
        read_only_fields = fields


class MinimalEarlyAccessFeatureSerializer(serializers.ModelSerializer):
    class Meta:
        model = EarlyAccessFeature
        fields = ["id", "name", "stage"]
        read_only_fields = fields


class MinimalProductAreaSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductArea
        fields = ["id", "name"]
        read_only_fields = fields


class ProductItemSerializer(serializers.ModelSerializer):
    stage = MinimalProductItemStageSerializer(read_only=True)
    stage_id = serializers.UUIDField(write_only=True)
    product_area = MinimalProductAreaSerializer(read_only=True)
    product_area_id = serializers.UUIDField(required=False, allow_null=True, write_only=True)
    early_access_feature = MinimalEarlyAccessFeatureSerializer(read_only=True)
    early_access_feature_id = serializers.UUIDField(required=False, allow_null=True, write_only=True)
    item_type = serializers.CharField(read_only=True)

    class Meta:
        model = ProductItem
        fields = [
            "id",
            "name",
            "description",
            "product_area",
            "product_area_id",
            "stage",
            "stage_id",
            "early_access_feature",
            "early_access_feature_id",
            "item_type",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "item_type", "created_at", "updated_at"]

    def validate_stage_id(self, value: str) -> str:
        team_id = self.context["team_id"]
        if not ProductItemStage.objects.filter(id=value, team_id=team_id).exists():
            raise serializers.ValidationError("Stage does not exist for this team.")
        return value

    def validate_product_area_id(self, value: str | None) -> str | None:
        if value is None:
            return value
        team_id = self.context["team_id"]
        if not ProductArea.objects.filter(id=value, team_id=team_id).exists():
            raise serializers.ValidationError("Product area does not exist for this team.")
        return value

    def validate_early_access_feature_id(self, value: str | None) -> str | None:
        if value is None:
            return value
        team_id = self.context["team_id"]
        if not EarlyAccessFeature.objects.filter(id=value, team_id=team_id).exists():
            raise serializers.ValidationError("Early access feature does not exist for this team.")
        return value

    def create(self, validated_data: dict[str, Any]) -> ProductItem:
        validated_data["team_id"] = self.context["team_id"]
        return super().create(validated_data)


class ProductItemViewSet(TeamAndOrgViewSetMixin, viewsets.ModelViewSet):
    scope_object = "product_item"
    queryset = ProductItem.objects.select_related("stage", "product_area", "early_access_feature").all()
    serializer_class = ProductItemSerializer
