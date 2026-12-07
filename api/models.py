"""Pydantic v2 contracts shared by the API, the agent and the frontend types."""

from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field, model_validator


class PointStatus(str, Enum):
    CONFIRMED = "Confirmed"
    UNCLEAR = "Unclear"
    MISSING = "Missing"


class RequestType(str, Enum):
    WEBSITE = "website"
    APP = "app"
    DESIGN = "design"


class PointSource(str, Enum):
    """Where a point came from: the model proposal, the lexicon, or a rule."""

    MODEL = "model"
    LEXICON = "lexicon"
    RULE = "rule"


class SlotCategory(str, Enum):
    SCOPE = "scope"
    DEADLINE = "deadline"
    CONTENT = "content"
    STYLE = "style"
    BUDGET = "budget"


class AnalyzeRequest(BaseModel):
    request_text: str = Field(..., min_length=1, max_length=10000)
    request_type: RequestType = RequestType.WEBSITE

    @model_validator(mode="after")
    def _reject_blank(self) -> "AnalyzeRequest":
        if not self.request_text.strip():
            raise ValueError("request_text must not be blank")
        return self


class ExtractedPoint(BaseModel):
    """One Confirmed/Unclear/Missing point produced by the extractor.

    A Confirmed or Unclear point must carry a quote. Missing points never do.
    ``quote_start``/``quote_end`` are filled by the deterministic verifier so
    the frontend can highlight the exact span in the original request.
    """

    slot_id: Optional[str] = None
    status: PointStatus
    quote: str = ""
    explanation: str = ""
    quote_start: Optional[int] = None
    quote_end: Optional[int] = None
    source: PointSource = PointSource.MODEL

    @model_validator(mode="after")
    def _check_evidence(self) -> "ExtractedPoint":
        if self.status in (PointStatus.CONFIRMED, PointStatus.UNCLEAR) and not self.quote.strip():
            raise ValueError(f"{self.status.value} point requires a non-empty quote")
        if self.status == PointStatus.MISSING:
            self.quote = ""
            self.quote_start = None
            self.quote_end = None
        return self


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
    quote_start: Optional[int] = None
    quote_end: Optional[int] = None
    source: Optional[PointSource] = None


class LexiconFlag(BaseModel):
    term: str
    decision: str
    category: str
    matched_text: str
    start: int
    end: int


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
    note: Optional[str] = None
