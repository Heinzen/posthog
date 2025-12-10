from typing import Any

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

from rest_framework import serializers, status, viewsets
from rest_framework.request import Request

from posthog.api.routing import TeamAndOrgViewSetMixin
from posthog.api.utils import get_token
from posthog.exceptions import generate_exception_response
from posthog.models.team.team import Team
from posthog.models.user import User
from posthog.settings import EE_AVAILABLE
from posthog.utils_cors import cors_response

from products.early_access_features.backend.models import EarlyAccessFeature

from ee.models.rbac.role import Role

from .models import Changelog, ProductArea, ProductItem, ProductItemStage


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
    contributors = serializers.SlugRelatedField(many=True, queryset=User.objects.all(), slug_field="uuid")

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
            "contributors",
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


class MinimalProductItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductItem
        fields = ["id", "name"]
        read_only_fields = fields


class ChangelogSerializer(serializers.ModelSerializer):
    product_item = MinimalProductItemSerializer(read_only=True)
    product_item_id = serializers.UUIDField(write_only=True)

    class Meta:
        model = Changelog
        fields = [
            "id",
            "name",
            "date",
            "action",
            "description",
            "status",
            "product_item",
            "product_item_id",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_product_item_id(self, value: str) -> str:
        team_id = self.context["team_id"]
        if not ProductItem.objects.filter(id=value, team_id=team_id).exists():
            raise serializers.ValidationError("Product item does not exist for this team.")
        return value

    def create(self, validated_data: dict[str, Any]) -> Changelog:
        validated_data["team_id"] = self.context["team_id"]
        return super().create(validated_data)


class ChangelogViewSet(TeamAndOrgViewSetMixin, viewsets.ModelViewSet):
    scope_object = "changelog"
    queryset = Changelog.objects.select_related(
        "product_item", "product_item__product_area", "product_item__product_area__role"
    ).all()
    serializer_class = ChangelogSerializer

    def list(self, request: Any, *args: Any, **kwargs: Any) -> Any:
        response = super().list(request, *args, **kwargs)

        include_filter_options = request.query_params.get("include_filter_options", "").lower() == "true"

        if include_filter_options:
            # Get all available filter options for this team (independent of current results)
            all_product_areas = ProductArea.objects.filter(team_id=self.team_id).select_related("role")

            product_areas_list = [{"id": str(pa.id), "name": pa.name} for pa in all_product_areas]

            teams_dict: dict[str, dict[str, str]] = {}
            for pa in all_product_areas:
                if pa.role and str(pa.role.id) not in teams_dict:
                    teams_dict[str(pa.role.id)] = {"id": str(pa.role.id), "name": pa.role.name}

            response.data["product_areas"] = product_areas_list
            response.data["teams"] = list(teams_dict.values())
            response.data["actions"] = list(Changelog.Action.values)

        return response

    def safely_get_queryset(self, queryset: Any) -> Any:
        # Filter by product area (via product item)
        product_area_id = self.request.query_params.get("product_area_id")
        if product_area_id:
            queryset = queryset.filter(product_item__product_area_id=product_area_id)

        # Filter by role (via product area)
        role_id = self.request.query_params.get("role_id")
        if role_id:
            queryset = queryset.filter(product_item__product_area__role_id=role_id)

        # Filter by date range
        date_from = self.request.query_params.get("date_from")
        if date_from:
            queryset = queryset.filter(date__gte=date_from)

        date_to = self.request.query_params.get("date_to")
        if date_to:
            queryset = queryset.filter(date__lte=date_to)

        # Filter by status
        status = self.request.query_params.get("status")
        if status:
            queryset = queryset.filter(status=status)

        # Filter by action
        action = self.request.query_params.get("action")
        if action:
            queryset = queryset.filter(action=action)

        # Filter by team (via product area role)
        team_filter = self.request.query_params.get("team_id")
        if team_filter:
            queryset = queryset.filter(product_item__product_area__role_id=team_filter)

        return queryset


class PublicProductItemSerializer(serializers.ModelSerializer):
    product_area = serializers.SerializerMethodField()
    team = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()

    class Meta:
        model = ProductItem
        fields = ["id", "name", "description", "product_area", "team", "role"]
        read_only_fields = fields

    def get_product_area(self, obj: ProductItem) -> dict[str, Any] | None:
        if obj.product_area:
            return {"id": str(obj.product_area.id), "name": obj.product_area.name}
        return None

    def get_team(self, obj: ProductItem) -> dict[str, Any] | None:
        if obj.product_area and obj.product_area.role:
            return {"id": str(obj.product_area.role.id), "name": obj.product_area.role.name}
        return None

    def get_role(self, obj: ProductItem) -> dict[str, Any] | None:
        if obj.product_area and obj.product_area.role:
            return {"id": str(obj.product_area.role.id), "name": obj.product_area.role.name}
        return None


class PublicChangelogSerializer(serializers.ModelSerializer):
    product_item = PublicProductItemSerializer(read_only=True)

    class Meta:
        model = Changelog
        fields = [
            "id",
            "name",
            "date",
            "action",
            "description",
            "product_item",
        ]
        read_only_fields = fields


@csrf_exempt
def changelog_entries_public(request: Request) -> JsonResponse:
    token = get_token(None, request)

    if not token:
        return cors_response(
            request,
            generate_exception_response(
                "changelog_entries",
                "API key not provided. You can find your project API key in PostHog project settings.",
                type="authentication_error",
                code="missing_api_key",
                status_code=status.HTTP_401_UNAUTHORIZED,
            ),
        )

    team = Team.objects.get_team_from_cache_or_token(token)
    if team is None:
        return cors_response(
            request,
            generate_exception_response(
                "changelog_entries",
                "Project API key invalid. You can find your project API key in PostHog project settings.",
                type="authentication_error",
                code="invalid_api_key",
                status_code=status.HTTP_401_UNAUTHORIZED,
            ),
        )

    queryset = Changelog.objects.filter(
        team__project_id=team.project_id,
        status=Changelog.Status.PUBLIC,
    ).select_related(
        "product_item",
        "product_item__product_area",
        "product_item__product_area__role",
    )

    # Filter by date range
    date_from = request.GET.get("date_from")
    if date_from:
        queryset = queryset.filter(date__gte=date_from)

    date_to = request.GET.get("date_to")
    if date_to:
        queryset = queryset.filter(date__lte=date_to)

    # Filter by product area
    product_area_id = request.GET.get("product_area_id")
    if product_area_id:
        queryset = queryset.filter(product_item__product_area_id=product_area_id)

    # Filter by team (role)
    team_filter = request.GET.get("team_id")
    if team_filter:
        queryset = queryset.filter(product_item__product_area__role_id=team_filter)

    # Filter by action
    action = request.GET.get("action")
    if action:
        queryset = queryset.filter(action=action)

    changelog_data = PublicChangelogSerializer(queryset, many=True).data

    response_data: dict[str, Any] = {"changelog_entries": changelog_data}

    # Include filter options if requested
    include_filter_options = request.GET.get("include_filter_options", "").lower() == "true"
    if include_filter_options:
        # Get all available filter options for this project (independent of current results)
        all_product_areas = ProductArea.objects.filter(team__project_id=team.project_id).select_related("role")

        product_areas_list = [{"id": str(pa.id), "name": pa.name} for pa in all_product_areas]

        teams_dict: dict[str, dict[str, str]] = {}
        for pa in all_product_areas:
            if pa.role and str(pa.role.id) not in teams_dict:
                teams_dict[str(pa.role.id)] = {"id": str(pa.role.id), "name": pa.role.name}

        response_data["product_areas"] = product_areas_list
        response_data["teams"] = list(teams_dict.values())
        response_data["actions"] = list(Changelog.Action.values)

    return cors_response(request, JsonResponse(response_data))
