from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Annotated, Literal, Optional

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


@dataclass(frozen=True)
class Question:
    id: str
    prompt: str
    choices: list[str]  # "A) ...", "B) ...", ...
    correct_index: int  # 0..3
    explanation: str


QUESTIONS: list[Question] = [
    Question(
        id="variables_assignment",
        prompt="Which line correctly creates a variable named x with the value 5?",
        choices=["A) int x = 5", "B) x = 5", "C) var x := 5", "D) x == 5"],
        correct_index=1,
        explanation="In Python, variables are created by assignment: x = 5.",
    ),
    Question(
        id="len_list",
        prompt="What does len([1, 2, 3]) return?",
        choices=["A) 2", "B) 3", "C) [1, 2, 3]", "D) An error"],
        correct_index=1,
        explanation="len(...) returns the number of items in a sequence; the list has 3 items.",
    ),
    Question(
        id="list_syntax",
        prompt="Which of these is a valid Python list?",
        choices=["A) (1, 2, 3)", "B) {1, 2, 3}", "C) [1, 2, 3]", "D) <1, 2, 3>"],
        correct_index=2,
        explanation="Lists use square brackets: [1, 2, 3]. (1,2,3) is a tuple and {1,2,3} is a set.",
    ),
    Question(
        id="def_keyword",
        prompt="What keyword is used to define a function in Python?",
        choices=["A) function", "B) def", "C) fun", "D) lambda"],
        correct_index=1,
        explanation="Functions are defined with def, e.g. def add(a, b): return a + b.",
    ),
    Question(
        id="type_string_literal",
        prompt="What does print(type('3')) display?",
        choices=[
            "A) <class 'int'>",
            "B) <class 'float'>",
            "C) <class 'str'>",
            "D) <class 'bool'>",
        ],
        correct_index=2,
        explanation="'3' is in quotes, so it's a string (str), not a number.",
    ),
]

QUESTION_BY_ID = {q.id: q for q in QUESTIONS}
LETTER_BY_INDEX = {0: "A", 1: "B", 2: "C", 3: "D"}
INDEX_BY_LETTER = {"a": 0, "b": 1, "c": 2, "d": 3}


def _parse_answer(answer: str) -> Optional[int]:
    s = answer.strip().lower()
    if s in INDEX_BY_LETTER:
        return INDEX_BY_LETTER[s]
    if s in {"a)", "b)", "c)", "d)"}:
        return INDEX_BY_LETTER[s[0]]
    if s in {"1", "2", "3", "4"}:
        return int(s) - 1
    return None


class PublicQuestion(BaseModel):
    id: str
    prompt: str
    choices: list[str]


class AnswerRequest(BaseModel):
    question_id: str = Field(..., examples=["len_list"])
    answer: str = Field(..., description="A/B/C/D or 1/2/3/4")


class AnswerResult(BaseModel):
    question_id: str
    is_correct: bool
    correct_choice: Literal["A", "B", "C", "D"]
    explanation: str


class StatsResponse(BaseModel):
    client_id: str
    asked: int
    correct: int


class ResetResponse(BaseModel):
    client_id: str
    asked: int
    correct: int


app = FastAPI(
    title="Python Quiz API",
    version="1.0.0",
    description="REST API for serving beginner Python quiz questions and checking answers.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# In-memory stats per client. For a real app, replace with Redis/DB.
_stats: dict[str, dict[str, int]] = {}


def _client_id_or_default(x_client_id: Optional[str]) -> str:
    cid = (x_client_id or "").strip()
    return cid if cid else "anonymous"


def _get_stats(cid: str) -> dict[str, int]:
    if cid not in _stats:
        _stats[cid] = {"asked": 0, "correct": 0}
    return _stats[cid]


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/questions", response_model=list[PublicQuestion])
def list_questions() -> list[PublicQuestion]:
    return [PublicQuestion(id=q.id, prompt=q.prompt, choices=q.choices) for q in QUESTIONS]


@app.get("/questions/random", response_model=PublicQuestion)
def get_random_question() -> PublicQuestion:
    q = random.choice(QUESTIONS)
    return PublicQuestion(id=q.id, prompt=q.prompt, choices=q.choices)


@app.get("/questions/{question_id}", response_model=PublicQuestion)
def get_question(question_id: str) -> PublicQuestion:
    q = QUESTION_BY_ID.get(question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    return PublicQuestion(id=q.id, prompt=q.prompt, choices=q.choices)


@app.post("/answers", response_model=AnswerResult)
def submit_answer(
    payload: AnswerRequest,
    x_client_id: Annotated[Optional[str], Header()] = None,
) -> AnswerResult:
    q = QUESTION_BY_ID.get(payload.question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")

    idx = _parse_answer(payload.answer)
    if idx is None or idx < 0 or idx >= len(q.choices):
        raise HTTPException(status_code=400, detail="Invalid answer. Use A/B/C/D or 1/2/3/4.")

    cid = _client_id_or_default(x_client_id)
    st = _get_stats(cid)
    st["asked"] += 1

    is_correct = idx == q.correct_index
    if is_correct:
        st["correct"] += 1

    return AnswerResult(
        question_id=q.id,
        is_correct=is_correct,
        correct_choice=LETTER_BY_INDEX[q.correct_index],
        explanation=q.explanation,
    )


@app.get("/stats", response_model=StatsResponse)
def get_stats(x_client_id: Annotated[Optional[str], Header()] = None) -> StatsResponse:
    cid = _client_id_or_default(x_client_id)
    st = _get_stats(cid)
    return StatsResponse(client_id=cid, asked=st["asked"], correct=st["correct"])


@app.post("/stats/reset", response_model=ResetResponse)
def reset_stats(x_client_id: Annotated[Optional[str], Header()] = None) -> ResetResponse:
    cid = _client_id_or_default(x_client_id)
    _stats[cid] = {"asked": 0, "correct": 0}
    return ResetResponse(client_id=cid, asked=0, correct=0)

