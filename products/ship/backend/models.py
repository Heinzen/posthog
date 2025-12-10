from typing import TYPE_CHECKING

from django.db import models
from django.db.models import QuerySet

from posthog.models.file_system.file_system_mixin import FileSystemSyncMixin
from posthog.models.file_system.file_system_representation import FileSystemRepresentation
from posthog.models.utils import RootTeamMixin, UUIDModel, sane_repr

if TYPE_CHECKING:
    from posthog.models.team import Team


class ProductArea(FileSystemSyncMixin, RootTeamMixin, UUIDModel):
    class Meta:
        db_table = "posthog_productarea"
        managed = True

    team = models.ForeignKey(
        "posthog.Team",
        on_delete=models.CASCADE,
        related_name="product_areas",
        related_query_name="product_area",
    )
    name = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
    role = models.ForeignKey(
        "ee.Role",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_areas",
    )

    def __str__(self) -> str:
        return self.name

    __repr__ = sane_repr("id", "name", "team_id")

    @classmethod
    def get_file_system_unfiled(cls, team: "Team") -> QuerySet["ProductArea"]:
        base_qs = cls.objects.filter(team=team)
        return cls._filter_unfiled_queryset(base_qs, team, type="product_area", ref_field="id")

    def get_file_system_representation(self) -> FileSystemRepresentation:
        return FileSystemRepresentation(
            base_folder=self._get_assigned_folder("Unfiled/Product Areas"),
            type="product_area",
            ref=str(self.id),
            name=self.name or "Untitled",
            href=f"/product_areas/{self.id}",
            meta={
                "created_at": str(self.created_at),
                "created_by": None,
            },
            should_delete=False,
        )


class ProductItemStage(RootTeamMixin, UUIDModel):
    class Meta:
        db_table = "posthog_productitemstage"
        managed = True
        ordering = ["item_type", "order"]
        unique_together = [["team", "item_type", "name"]]

    class ItemType(models.TextChoices):
        BUG = "bug", "Bug"
        FEATURE = "feature", "Feature"

    team = models.ForeignKey(
        "posthog.Team",
        on_delete=models.CASCADE,
        related_name="product_item_stages",
        related_query_name="product_item_stage",
    )
    item_type = models.CharField(max_length=20, choices=ItemType.choices)
    name = models.CharField(max_length=100)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"{self.item_type}: {self.name}"

    __repr__ = sane_repr("id", "item_type", "name", "order", "team_id")

    @classmethod
    def get_default_stages(cls) -> dict[str, list[str]]:
        return {
            cls.ItemType.BUG: ["To triage", "Backlog", "In progress", "Released"],
            cls.ItemType.FEATURE: ["Idea", "In progress", "Released"],
        }


class ProductItem(FileSystemSyncMixin, RootTeamMixin, UUIDModel):
    class Meta:
        db_table = "posthog_productitem"
        managed = True

    team = models.ForeignKey(
        "posthog.Team",
        on_delete=models.CASCADE,
        related_name="product_items",
        related_query_name="product_item",
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    product_area = models.ForeignKey(
        ProductArea,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_items",
        related_query_name="product_item",
    )
    stage = models.ForeignKey(
        ProductItemStage,
        on_delete=models.PROTECT,
        related_name="product_items",
        related_query_name="product_item",
    )
    early_access_feature = models.ForeignKey(
        "early_access_features.EarlyAccessFeature",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_items",
        related_query_name="product_item",
    )
    # TODO: This should probably be a ForeignKey to Members, not Users
    contributors = models.ManyToManyField(
        "posthog.User",
        related_name="ship_features",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return self.name

    __repr__ = sane_repr("id", "name", "team_id", "stage")

    @property
    def item_type(self) -> str:
        return self.stage.item_type

    @classmethod
    def get_file_system_unfiled(cls, team: "Team") -> QuerySet["ProductItem"]:
        base_qs = cls.objects.filter(team=team)
        return cls._filter_unfiled_queryset(base_qs, team, type="product_item", ref_field="id")

    def get_file_system_representation(self) -> FileSystemRepresentation:
        return FileSystemRepresentation(
            base_folder=self._get_assigned_folder("Unfiled/Product Items"),
            type="product_item",
            ref=str(self.id),
            name=self.name or "Untitled",
            href=f"/product_items/{self.id}",
            meta={
                "created_at": str(self.created_at),
                "created_by": None,
                "item_type": self.item_type,
            },
            should_delete=False,
        )


class Changelog(FileSystemSyncMixin, RootTeamMixin, UUIDModel):
    class Meta:
        db_table = "posthog_changelog"
        managed = True

    class Action(models.TextChoices):
        CREATE = "create", "create"
        DELETE = "delete", "delete"
        FIX = "fix", "fix"
        IMPROVE = "improve", "improve"
        RESTORE = "restore", "restore"

    class Status(models.TextChoices):
        DRAFT = "draft", "draft"
        PUBLIC = "public", "public"
        PRIVATE = "private", "private"

    team = models.ForeignKey(
        "posthog.Team",
        on_delete=models.CASCADE,
        related_name="changelog_entries",
        related_query_name="changelog",
    )

    name = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
    date = models.DateTimeField(null=True, blank=True)
    action = models.CharField(max_length=40, choices=Action.choices)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=40, choices=Status.choices)
    product_item = models.OneToOneField(ProductItem, on_delete=models.CASCADE)

    def __str__(self) -> str:
        return self.name

    __repr__ = sane_repr("id", "name", "team_id")

    @classmethod
    def get_file_system_unfiled(cls, team: "Team") -> QuerySet["Changelog"]:
        base_qs = cls.objects.filter(team=team)
        return cls._filter_unfiled_queryset(base_qs, team, type="changelog", ref_field="id")

    def get_file_system_representation(self) -> FileSystemRepresentation:
        return FileSystemRepresentation(
            base_folder=self._get_assigned_folder("Unfiled/Changelog"),
            type="changelog",
            ref=str(self.id),
            name=self.name or "Untitled",
            href=f"/changelog_entries/{self.id}",
            meta={
                "created_at": str(self.created_at),
                "created_by": None,
            },
            should_delete=False,
        )
