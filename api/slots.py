from typing import List
from pydantic import BaseModel
import json
import os


class Slot(BaseModel):
    id: str
    name: str
    definition: str
    confirmed_when: str
    blocker: bool
    question: str
    rank: int
    category: str


class LexiconTerm(BaseModel):
    term: str
    decision: str
    category: str


def load_slots() -> List[Slot]:
    path = os.path.join(os.path.dirname(__file__), "slots.json")
    with open(path, "r", encoding="utf-8-sig") as f:
        data = json.load(f)
    return [Slot(**s) for s in data["slots"]]


def load_lexicon() -> List[LexiconTerm]:
    path = os.path.join(os.path.dirname(__file__), "lexicon.json")
    with open(path, "r", encoding="utf-8-sig") as f:
        data = json.load(f)
    return [LexiconTerm(**t) for t in data["terms"]]


SLOTS = load_slots()
LEXICON = load_lexicon()
SLOT_BY_ID = {s.id: s for s in SLOTS}