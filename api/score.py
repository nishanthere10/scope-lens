from typing import List
from api.models import SlotResult, SlotCategory, CompletenessScore, PointStatus


BLOCKER_WEIGHT = 3.0
SCOPE_WEIGHT = 2.0
DEADLINE_WEIGHT = 2.0
CONTENT_WEIGHT = 1.0
STYLE_WEIGHT = 1.0
BUDGET_WEIGHT = 1.0


def calculate_completeness(slots: List[SlotResult]) -> CompletenessScore:
    """
    Calculate blocker-weighted completeness score.
    Blockers (deliverables, pages, features, deadline) weigh more.
    Scope and deadline weighted above style.
    """
    total_blockers = sum(1 for s in slots if s.blocker)
    confirmed_blockers = sum(1 for s in slots if s.blocker and s.status == PointStatus.CONFIRMED)
    
    # Count by category
    categories = {
        SlotCategory.SCOPE: {"total": 0, "confirmed": 0},
        SlotCategory.DEADLINE: {"total": 0, "confirmed": 0},
        SlotCategory.CONTENT: {"total": 0, "confirmed": 0},
        SlotCategory.STYLE: {"total": 0, "confirmed": 0},
        SlotCategory.BUDGET: {"total": 0, "confirmed": 0},
    }
    
    for slot in slots:
        cat = slot.category
        if cat in categories:
            categories[cat]["total"] += 1
            if slot.status == PointStatus.CONFIRMED:
                categories[cat]["confirmed"] += 1
    
    # Weighted score calculation
    # Blockers contribute most, then scope/deadline, then content/style/budget
    weighted_confirmed = 0
    weighted_total = 0
    
    for slot in slots:
        weight = 1.0
        if slot.blocker:
            weight = BLOCKER_WEIGHT
        elif slot.category == SlotCategory.SCOPE:
            weight = SCOPE_WEIGHT
        elif slot.category == SlotCategory.DEADLINE:
            weight = DEADLINE_WEIGHT
        elif slot.category == SlotCategory.CONTENT:
            weight = CONTENT_WEIGHT
        elif slot.category == SlotCategory.STYLE:
            weight = STYLE_WEIGHT
        elif slot.category == SlotCategory.BUDGET:
            weight = BUDGET_WEIGHT
        
        weighted_total += weight
        if slot.status == PointStatus.CONFIRMED:
            weighted_confirmed += weight
    
    score = (weighted_confirmed / weighted_total * 100) if weighted_total > 0 else 0.0
    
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