"""Loads and validates the 12-slot website matrix and the lexicon.

The JSON files are the data the Round 1 plan defines. Validation runs at
import time so a malformed matrix fails loudly instead of silently skewing
the brief.
"""

import json
import os
from typing import List

from pydantic import BaseModel

from api.models import SlotCategory

_DATA_DIR = os.path.dirname(__file__)

EXPECTED_SLOT_COUNT = 12
EXPECTED_BLOCKERS = {"deliverables", "pages", "features", "deadline"}


class Slot(BaseModel):
    id: str
    name: str
    definition: str
    confirmed_when: str
    blocker: bool
    question: str
    rank: int
    category: SlotCategory


class LexiconTerm(BaseModel):
    term: str
    decision: str
    category: str


def _load_json(filename: str) -> dict:
    path = os.path.join(_DATA_DIR, filename)
    with open(path, "r", encoding="utf-8-sig") as handle:
        return json.load(handle)


def load_slots() -> List[Slot]:
    slots = [Slot(**item) for item in _load_json("slots.json")["slots"]]
    ids = [slot.id for slot in slots]
    if len(slots) != EXPECTED_SLOT_COUNT:
        raise ValueError(f"expected {EXPECTED_SLOT_COUNT} slots, found {len(slots)}")
    if len(set(ids)) != len(ids):
        raise ValueError("slot ids must be unique")
    if {slot.id for slot in slots if slot.blocker} != EXPECTED_BLOCKERS:
        raise ValueError("blocker slots must be deliverables, pages, features, deadline")
    if sorted(slot.rank for slot in slots) != list(range(1, len(slots) + 1)):
        raise ValueError("slot ranks must be 1..12 without gaps")
    return slots


def load_lexicon() -> List[LexiconTerm]:
    terms = [LexiconTerm(**item) for item in _load_json("lexicon.json")["terms"]]
    names = [term.term.lower() for term in terms]
    if len(set(names)) != len(names):
        raise ValueError("lexicon terms must be unique")
    return terms


SLOTS: List[Slot] = load_slots()
LEXICON: List[LexiconTerm] = load_lexicon()
SLOT_BY_ID = {slot.id: slot for slot in SLOTS}
