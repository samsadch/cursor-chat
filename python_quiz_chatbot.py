from __future__ import annotations

import random
from dataclasses import dataclass


EXIT_WORDS = {"q", "quit", "exit", "bye"}


@dataclass(frozen=True)
class Question:
    prompt: str
    choices: list[str]
    correct_index: int
    explanation: str


QUESTIONS: list[Question] = [
    Question(
        prompt="Which line correctly creates a variable named x with the value 5?",
        choices=[
            "A) int x = 5",
            "B) x = 5",
            "C) var x := 5",
            "D) x == 5",
        ],
        correct_index=1,
        explanation="In Python, variables are created by assignment: x = 5.",
    ),
    Question(
        prompt="What does len([1, 2, 3]) return?",
        choices=[
            "A) 2",
            "B) 3",
            "C) [1, 2, 3]",
            "D) An error",
        ],
        correct_index=1,
        explanation="len(...) returns the number of items in a sequence; the list has 3 items.",
    ),
    Question(
        prompt="Which of these is a valid Python list?",
        choices=[
            "A) (1, 2, 3)",
            "B) {1, 2, 3}",
            "C) [1, 2, 3]",
            "D) <1, 2, 3>",
        ],
        correct_index=2,
        explanation="Lists use square brackets: [1, 2, 3]. (1,2,3) is a tuple and {1,2,3} is a set.",
    ),
    Question(
        prompt="What keyword is used to define a function in Python?",
        choices=[
            "A) function",
            "B) def",
            "C) fun",
            "D) lambda",
        ],
        correct_index=1,
        explanation="Functions are defined with def, e.g. def add(a, b): return a + b.",
    ),
    Question(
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


def _normalize_choice(s: str) -> str:
    return s.strip().lower()


def _is_exit(s: str) -> bool:
    return _normalize_choice(s) in EXIT_WORDS


def _parse_answer(raw: str) -> int | None:
    """
    Returns 0..3 for A..D, or None if unrecognized.
    Accepts: A/B/C/D, 1/2/3/4, or the full choice label like "A)".
    """
    s = _normalize_choice(raw)
    if not s:
        return None

    if s in {"a", "a)"}:
        return 0
    if s in {"b", "b)"}:
        return 1
    if s in {"c", "c)"}:
        return 2
    if s in {"d", "d)"}:
        return 3

    if s in {"1", "2", "3", "4"}:
        return int(s) - 1

    return None


def ask_one_question(q: Question) -> tuple[bool, bool]:
    print("\nQuestion:")
    print(q.prompt)
    for choice in q.choices:
        print(f"  {choice}")
    print("Type A/B/C/D (or 1/2/3/4). Type 'q' to exit.")

    while True:
        raw = input("> ").strip()
        if _is_exit(raw):
            return (False, False)

        idx = _parse_answer(raw)
        if idx is None or idx < 0 or idx >= len(q.choices):
            print("Please enter A, B, C, or D (or 1, 2, 3, 4). Or type 'q' to exit.")
            continue

        was_correct = idx == q.correct_index
        if was_correct:
            print("Correct.")
        else:
            correct_letter = "ABCD"[q.correct_index]
            print(f"Not quite. The correct answer is {correct_letter}.")
        print(f"Feedback: {q.explanation}")
        return (True, was_correct)


def main() -> None:
    rng = random.Random()
    asked = 0
    correct = 0

    print("Python Quiz Chatbot")
    print("Answer beginner Python multiple-choice questions.")
    print("You can exit anytime by typing: q / quit / exit / bye")

    while True:
        q = rng.choice(QUESTIONS)
        should_continue, was_correct = ask_one_question(q)
        if not should_continue:
            break

        asked += 1
        if was_correct:
            correct += 1

        again = input("\nAnother question? (Y/n, or 'q' to exit) ").strip()
        if _is_exit(again) or _normalize_choice(again) in {"n", "no"}:
            break

    print("\nThanks for practicing Python!")
    if asked:
        print(f"You answered {correct}/{asked} correctly.")


if __name__ == "__main__":
    main()
