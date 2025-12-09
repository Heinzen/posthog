from django.db import models

from posthog.models.utils import RootTeamMixin, UUIDTModel


class ShipTask(RootTeamMixin, UUIDTModel):
    team = models.ForeignKey(
        "posthog.Team",
        on_delete=models.CASCADE,
        related_name="ship_tasks",
    )
    feature_flag = models.ForeignKey(
        "posthog.FeatureFlag",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="ship_tasks",
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    stage = models.ForeignKey(
        "ShipTaskKindStage",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    contributors = models.ManyToManyField("posthog.User", related_name="ship_tasks")
    role = models.ForeignKey("ee.Role", on_delete=models.SET_NULL, related_name="ship_tasks", null=True, blank=True)

    def __str__(self) -> str:
        return self.name


class ShipTaskKind(RootTeamMixin, UUIDTModel):
    name = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)


class ShipTaskKindStage(RootTeamMixin, UUIDTModel):
    name = models.CharField(max_length=200)
    order = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    kind = models.ForeignKey(
        "ShipTaskKind",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
    )


class ShipTaskLink(RootTeamMixin, UUIDTModel):
    url = models.CharField(max_length=500)
    name = models.CharField(max_length=200, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class ShipTaskLinkKind(models.TextChoices):
        DOCUMENTATION = "documentation", "Documentation"
        PULL_REQUEST = "pull_request", "Pull Request"

    kind = models.CharField(max_length=40, choices=ShipTaskLinkKind.choices)
