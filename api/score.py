"""Blocker-weighted completeness (spec §6).

Weights, documented so the number is explainable:
  * a blocker slot weighs 3 (deliverables, pages, features, deadline),
  * any other scope or deadline slot weighs 2,
  * content, style and budget slots weigh 1.

For the first spec case ("Build a modern website quickly.") only deliverables
is Confirmed: 3 / 23 * 100 = 13.04 -> 13.0.
"""

from typing import Dict, List

from api.models import CompletenessScore, PointStatus, SlotCategory, SlotResult

BLOCKER_WEIGHT = 3.0
CATEGORY_WEIGHT: Dict[SlotCategory, float] = {
    SlotCategory.SCOPE: 2.0,
    SlotCategory.DEADLINE: 2.0,
    SlotCategory.CONTENT: 1.0,
    SlotCategory.STYLE: 1.0,
    SlotCategory.BUDGET: 1.0,
}


def slot_weight(slot: SlotResult) -> float:
    if slot.blocker:
        return BLOCKER_WEIGHT
    return CATEGORY_WEIGHT.get(slot.category, 1.0)


def calculate_completeness(slots: List[SlotResult]) -> CompletenessScore:
    total_blockers = sum(1 for slot in slots if slot.blocker)
    confirmed_blockers = sum(
        1 for slot in slots if slot.blocker and slot.status == PointStatus.CONFIRMED
    )

    categories = {category: {"total": 0, "confirmed": 0} for category in SlotCategory}
    for slot in slots:
        categories[slot.category]["total"] += 1
        if slot.status == PointStatus.CONFIRMED:
            categories[slot.category]["confirmed"] += 1

    weighted_total = sum(slot_weight(slot) for slot in slots)
    weighted_confirmed = sum(
        slot_weight(slot) for slot in slots if slot.status == PointStatus.CONFIRMED
    )
    score = (weighted_confirmed / weighted_total * 100) if weighted_total else 0.0

    return CompletenessScore(
        score=round(score, 1),
        confirmed_blockers=confirmed_blockers,
        total_blockers=total_blockers,
        confirmed_scope=categories[SlotCategory.SCOPE]["confirmed"],
        total_scope=categories[SlotCategory.SCOPE]["total"],
        confirmed_deadline=categories[SlotCategory.DEADLINE]["confirmed"],
        total_deadline=categories[SlotCategory.DEADLINE]["total"],
        confirmed_style=categories[SlotCategory.STYLE]["confirmed"],
        total_style=categories[SlotCategory.STYLE]["total"],
        confirmed_content=categories[SlotCategory.CONTENT]["confirmed"],
        total_content=categories[SlotCategory.CONTENT]["total"],
        confirmed_budget=categories[SlotCategory.BUDGET]["confirmed"],
        total_budget=categories[SlotCategory.BUDGET]["total"],
    )
