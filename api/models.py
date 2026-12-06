from typing import List, Optional, Literal
from pydantic import BaseModel, Field
from enum import Enum


class PointStatus(str, Enum):
    CONFIRMED = "Confirmed"
    UNCLEAR = "Unclear"
    MISSING = "Missing"


class RequestType(str, Enum):
    WEBSITE = "website"
    APP = "app"
    DESIGN = "design"


class SlotCategory(str, Enum):
    SCOPE = "scope"
    DEADLINE = "deadline"
    CONTENT = "content"
    STYLE = "style"
    BUDGET = "budget"


class AnalyzeRequest(BaseModel):
    request_text: str = Field(..., min_length=1, max_length=10000)
    request_type: RequestType = RequestType.WEBSITE


class ExtractedPoint(BaseModel):
    slot_id: str
    status: PointStatus
    quote: str
    explanation: str


class SlotResult(BaseModel):
    id: str
    name: str
    status: PointStatus
    quote: Optional[str] = None
    explanation: Optional[str] = None
    question: Optional[str] = None
    blocker: bool
    rank: int
    category: SlotCategory


class LexiconFlag(BaseModel):
    term: str
    decision: str
    category: str
    matched_text: str


class CompletenessScore(BaseModel):
    score: float = Field(..., ge=0, le=100)
    confirmed_blockers: int
    total_blockers: int
    confirmed_scope: int
    total_scope: int
    confirmed_deadline: int
    total_deadline: int
    confirmed_style: int
    total_style: int
    confirmed_content: int
    total_content: int
    confirmed_budget: int
    total_budget: int


class BriefSection(BaseModel):
    title: str
    content: str


class ChecklistItem(BaseModel):
    text: str
    done: bool = False


class Question(BaseModel):
    text: str
    slot_id: str
    rank: int


class AnalyzeResponse(BaseModel):
    points: List[ExtractedPoint]
    slots: List[SlotResult]
    completeness: CompletenessScore
    brief: List[BriefSection]
    checklist: List[ChecklistItem]
    questions: List[Question]
    lexicon_flags: List[LexiconFlag]
    audit_id: str


class AuditLogEntry(BaseModel):
    id: str
    input_hash: str
    request_text: str
    request_type: RequestType
    points: List[ExtractedPoint]
    slots: List[SlotResult]
    completeness: CompletenessScore
    brief: List[BriefSection]
    timestamp: str
    chain_hash: str