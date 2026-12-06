from typing import List, Optional
from api.models import SlotResult, ExtractedPoint, PointStatus, BriefSection, ChecklistItem, Question, SlotCategory


TO_BE_CONFIRMED = "To be confirmed"


def assemble_brief(slots: List[SlotResult], points: List[ExtractedPoint]) -> List[BriefSection]:
    """
    Assemble brief from Confirmed points only.
    Unclear/Missing render as 'To be confirmed'.
    """
    sections = []
    
    # Scope section
    scope_slots = [s for s in slots if s.category == SlotCategory.SCOPE]
    scope_content = []
    for slot in scope_slots:
        if slot.status == PointStatus.CONFIRMED and slot.quote:
            scope_content.append(f"- **{slot.name}**: {slot.quote}")
        else:
            scope_content.append(f"- **{slot.name}**: {TO_BE_CONFIRMED}")
    sections.append(BriefSection(title="Scope", content="\n".join(scope_content)))
    
    # Deadline section
    deadline_slots = [s for s in slots if s.category == SlotCategory.DEADLINE]
    deadline_content = []
    for slot in deadline_slots:
        if slot.status == PointStatus.CONFIRMED and slot.quote:
            deadline_content.append(f"- **{slot.name}**: {slot.quote}")
        else:
            deadline_content.append(f"- **{slot.name}**: {TO_BE_CONFIRMED}")
    sections.append(BriefSection(title="Deadline", content="\n".join(deadline_content)))
    
    # Content section
    content_slots = [s for s in slots if s.category == SlotCategory.CONTENT]
    content_items = []
    for slot in content_slots:
        if slot.status == PointStatus.CONFIRMED and slot.quote:
            content_items.append(f"- **{slot.name}**: {slot.quote}")
        else:
            content_items.append(f"- **{slot.name}**: {TO_BE_CONFIRMED}")
    sections.append(BriefSection(title="Content & Assets", content="\n".join(content_items)))
    
    # Budget section
    budget_slots = [s for s in slots if s.category == SlotCategory.BUDGET]
    budget_items = []
    for slot in budget_slots:
        if slot.status == PointStatus.CONFIRMED and slot.quote:
            budget_items.append(f"- **{slot.name}**: {slot.quote}")
        else:
            budget_items.append(f"- **{slot.name}**: {TO_BE_CONFIRMED}")
    sections.append(BriefSection(title="Budget", content="\n".join(budget_items)))
    
    # Process section (style + other)
    process_slots = [s for s in slots if s.category == SlotCategory.STYLE]
    process_items = []
    for slot in process_slots:
        if slot.status == PointStatus.CONFIRMED and slot.quote:
            process_items.append(f"- **{slot.name}**: {slot.quote}")
        else:
            process_items.append(f"- **{slot.name}**: {TO_BE_CONFIRMED}")
    sections.append(BriefSection(title="Process & Style", content="\n".join(process_items)))
    
    return sections


def assemble_checklist(slots: List[SlotResult]) -> List[ChecklistItem]:
    """Create deliverables checklist from slots."""
    checklist = []
    for slot in slots:
        if slot.blocker or slot.category in (SlotCategory.SCOPE, SlotCategory.DEADLINE):
            done = slot.status == PointStatus.CONFIRMED
            text = f"{slot.name}: {slot.quote if slot.quote and done else TO_BE_CONFIRMED}"
            checklist.append(ChecklistItem(text=text, done=done))
    return checklist


def assemble_questions(slots: List[SlotResult]) -> List[Question]:
    """Create ranked clarification questions (5-8) tied to slots."""
    # Sort by rank (scope → deadline → content → style)
    sorted_slots = sorted(
        [s for s in slots if s.status != PointStatus.CONFIRMED and s.question],
        key=lambda s: s.rank
    )
    
    questions = []
    for slot in sorted_slots[:8]:  # Max 8 questions
        questions.append(Question(
            text=slot.question,
            slot_id=slot.id,
            rank=slot.rank
        ))
    
    # Ensure at least 5 questions
    if len(questions) < 5:
        all_unconfirmed = [s for s in slots if s.status != PointStatus.CONFIRMED and s.question]
        for slot in all_unconfirmed:
            if len(questions) >= 8:
                break
            if not any(q.slot_id == slot.id for q in questions):
                questions.append(Question(text=slot.question, slot_id=slot.id, rank=slot.rank))
    
    return questions[:8]