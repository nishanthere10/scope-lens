"""Brief, checklist and question assembly - done by code, never by the model.

Assembled from Confirmed points only (spec §6): Confirmed slots show their
verified quote; Unclear and Missing slots render as "To be confirmed".
The vague phrase behind an Unclear verdict stays in the points panel and
lexicon flags, not in the brief text.
"""

from typing import List, Optional, Sequence, Set

from api.models import (
    BriefSection,
    ChecklistItem,
    LexiconFlag,
    PointStatus,
    Question,
    SlotCategory,
    SlotResult,
)

TO_BE_CONFIRMED = "To be confirmed"

SECTION_ORDER: Sequence[tuple] = (
    ("Scope", {SlotCategory.SCOPE}),
    ("Deadline", {SlotCategory.DEADLINE}),
    ("Content & Assets", {SlotCategory.CONTENT}),
    ("Budget", {SlotCategory.BUDGET}),
    ("Style & Process", {SlotCategory.STYLE}),
)


def _slot_line(slot: SlotResult) -> str:
    if slot.status == PointStatus.CONFIRMED and slot.quote:
        return f"- **{slot.name}** - {slot.quote}"
    return f"- **{slot.name}** - {TO_BE_CONFIRMED}"


def assemble_brief(slots: List[SlotResult]) -> List[BriefSection]:
    sections: List[BriefSection] = []
    for title, categories in SECTION_ORDER:
        group = [slot for slot in slots if slot.category in categories]
        if not group:
            continue
        sections.append(BriefSection(
            title=title,
            content="\n".join(_slot_line(slot) for slot in group),
        ))
    return sections


def assemble_checklist(slots: List[SlotResult]) -> List[ChecklistItem]:
    """Deliverables checklist: Confirmed items show their quote and are done;
    open blockers render as a "To be confirmed" placeholder to check off once
    the client answers (spec §6)."""
    items: List[ChecklistItem] = []
    for slot in slots:
        if slot.status == PointStatus.CONFIRMED and slot.quote:
            items.append(ChecklistItem(text=f"{slot.name}: {slot.quote}", done=True))
    for slot in slots:
        if slot.blocker and slot.status != PointStatus.CONFIRMED:
            items.append(ChecklistItem(text=f"{slot.name}: {TO_BE_CONFIRMED}", done=False))
    return items


STYLE_SLOT_ID = "style"
# After the content slots (content_owner=5, assets=6) and before budget=7.
STYLE_SORT_KEY = 6.5


def _style_question(lexicon_flags: Optional[List[LexiconFlag]]) -> Optional[Question]:
    """One style question for the first vague style term (e.g. "modern")."""
    for flag in lexicon_flags or []:
        if flag.category != "style":
            continue
        decision = flag.decision.strip().rstrip(".")
        decision = decision[:1].upper() + decision[1:] if decision else "Which look/style is meant"
        return Question(
            text=f'What do you mean by "{flag.matched_text or flag.term}"? '
                 f"{decision} — can you share a reference?",
            slot_id=STYLE_SLOT_ID,
            rank=0,
        )
    return None


def assemble_questions(
    slots: List[SlotResult],
    lexicon_flags: Optional[List[LexiconFlag]] = None,
) -> List[Question]:
    """5-8 ranked questions, ordered scope -> deadline -> content -> style.

    Style has no coverage slot in the 12-slot matrix, so it comes from the
    vague-language lexicon and is inserted after content, before budget.
    """
    open_slots = sorted(
        (slot for slot in slots if slot.status != PointStatus.CONFIRMED and slot.question),
        key=lambda slot: slot.rank,
    )
    candidates: List[tuple] = [
        (float(slot.rank), Question(text=slot.question or "", slot_id=slot.id, rank=slot.rank))
        for slot in open_slots
    ]
    style = _style_question(lexicon_flags)
    if style is not None:
        candidates.append((STYLE_SORT_KEY, style))

    if len(candidates) < 5:
        # Well-specified request: fewer than five slots are open. Pad to the
        # spec minimum with confirmation questions about settled slots rather
        # than re-asking a decision the client already made.
        asked: Set[str] = {question.slot_id for _, question in candidates}
        for slot in sorted(slots, key=lambda item: item.rank):
            if len(candidates) >= 5:
                break
            if slot.id not in asked:
                if slot.status == PointStatus.CONFIRMED and slot.quote:
                    text = f'Anything to add about {slot.name.lower()}? (currently: "{slot.quote}")'
                elif slot.question:
                    text = slot.question
                else:
                    continue
                candidates.append(
                    (float(slot.rank), Question(text=text, slot_id=slot.id, rank=slot.rank))
                )
                asked.add(slot.id)

    candidates.sort(key=lambda pair: pair[0])
    questions = [question for _, question in candidates[:8]]
    # Ranks are display order, not slot ranks; the UI does not show them, but
    # the API contract promises a ranked 1..N queue.
    for index, question in enumerate(questions, start=1):
        question.rank = index
    return questions
