from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class InterviewGenerateRequest(BaseModel):
    analysis_id: UUID
    question_count: int = Field(default=8, ge=3, le=20)


class InterviewAnswerInput(BaseModel):
    question_id: UUID
    answer_text: str = Field(min_length=1, max_length=20_000)


class InterviewEvaluateRequest(BaseModel):
    answers: list[InterviewAnswerInput] = Field(min_length=1, max_length=20)


class InterviewQuestionOut(BaseModel):
    id: UUID
    category: str
    question: str
    rationale: str
    order_index: int


class InterviewAnswerOut(BaseModel):
    id: UUID
    question_id: UUID
    answer_text: str
    strengths: list
    improvements: list
    technical_accuracy: str
    missing_points: list
    suggested_structure: list
    follow_up_topics: list
    evaluated_at: datetime | None


class InterviewSessionSummaryOut(BaseModel):
    id: UUID
    title: str
    status: str
    analysis_id: UUID | None
    created_at: datetime
    question_count: int
    answered_count: int


class InterviewSessionOut(InterviewSessionSummaryOut):
    questions: list[InterviewQuestionOut]
    answers: list[InterviewAnswerOut]
    disclaimer: str


class InterviewHistoryResponse(BaseModel):
    items: list[InterviewSessionSummaryOut]
    total: int


class InterviewEvaluationResponse(BaseModel):
    session: InterviewSessionOut
    disclaimer: str
