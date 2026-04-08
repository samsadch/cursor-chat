## Python Quiz Chatbot

A tiny terminal chatbot that asks beginner-level, single-choice questions about Python, checks your answers, and gives feedback.

## Requirements

- Python 3.10+ (works on 3.11/3.12 too)

## Run

From this folder:

```bash
python3 python_quiz_chatbot.py
```

## How to exit

Type `q`, `quit`, `exit`, or `bye` at any prompt.

## REST API (FastAPI)

This repo also includes a REST API for future frontend integration.

### Install

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Run the API server

```bash
uvicorn api:app --reload --port 8000
```

If you see "Address already in use", another process is using port 8000. Use a different port:

```bash
uvicorn api:app --reload --port 8001
```

### Interactive docs

- Swagger UI: `http://127.0.0.1:8000/docs`
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

### Client identity (for stats)

For endpoints that track stats, send an `X-Client-Id` header (any string). If omitted, stats are tracked under `anonymous`.

Example:

```bash
curl -H "X-Client-Id: demo-user" http://127.0.0.1:8000/stats
```

### Endpoints (for frontend calls)

- **GET `/health`**
  - Returns `{ "status": "ok" }`

- **GET `/questions`**
  - Returns all questions (id, prompt, choices)

- **GET `/questions/{question_id}`**
  - Returns one question by id

- **GET `/questions/random`**
  - Returns a random question

- **POST `/answers`**
  - Checks an answer and returns correctness + explanation
  - Body:

```json
{
  "question_id": "len_list",
  "answer": "B"
}
```

  - Answer formats accepted: `A/B/C/D`, `A)`, or `1/2/3/4`

- **GET `/stats`**
  - Returns `{ client_id, asked, correct }` for the `X-Client-Id`

- **POST `/stats/reset`**
  - Resets stats for the `X-Client-Id`

## Frontend (HTML/CSS/JS)

The vanilla frontend lives in `frontend/`.

Open `frontend/index.html` in your browser and set the base URL to the API server, e.g.:

- `http://127.0.0.1:8000` (default in the API docs)
- `http://127.0.0.1:8001` (if 8000 is already in use)

