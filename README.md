# ScopeLens — CodeAstra Round 2

**Paste a vague client request. Get back a verified brief, a completeness score, and the exact questions that unblock the build.**

## Features (per Round 2 spec)

1. **Evidence-linked sorting** — Confirmed/Unclear/Missing points with verbatim quotes. Click a point → highlights source quote in original request.
2. **12-slot website coverage matrix** — deliverables, pages, features, content owner, assets, deadline, budget, acceptance, approver, revisions, hosting, maintenance.
3. **Blocker-weighted completeness score** — scope/deadline blockers weigh more than style.
4. **52-term vague-language lexicon v1.0** — each flag names the open decision it leaves.
5. **Ranked clarification queue** — 5–8 questions ordered: scope → deadline → content → style.
6. **Edit in place** — brief, checklist, questions all editable.
7. **Separate export pack** — copy each output or download full Markdown.

## Stack

- **Frontend**: Next.js 14.2, TypeScript strict, Tailwind CSS 3.4
- **Backend**: FastAPI 0.136, Python 3.12, Pydantic v2
- **Model**: Groq Llama 3.3 70B Versatile (JSON mode, temp 0) — optional, fallback works without
- **Storage**: SQLite WAL + HMAC-SHA256 audit log
- **Deploy**: Frontend → Vercel, API → Render

## Quick Start

### Backend
```bash
cd api
pip install -r ../requirements.txt
# Optional: set GROQ_API_KEY for LLM extraction
export GROQ_API_KEY=your_key_here
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:3001
```

Set `NEXT_PUBLIC_API_URL` in `.env.local` to point to backend.

## API

### POST /analyse
```json
{
  "request_text": "Build a modern website quickly.",
  "request_type": "website"
}
```

Response:
```json
{
  "points": [...],
  "slots": [...],
  "completeness": {"score": 13.0, "confirmed_blockers": 1, "total_blockers": 4, ...},
  "brief": [...],
  "checklist": [...],
  "questions": [...],
  "lexicon_flags": [...],
  "audit_id": "..."
}
```

### GET /health
Health check endpoint.

## Test Cases (from spec §8)

| Input | Expected |
|-------|----------|
| "Build a modern website quickly." | 1/12 confirmed (deliverables), "modern"/"quickly" flagged |
| "5-page website with Home, About, Services, Contact, Blog. Launch by March 15. Budget $10k-15k." | Pages, deadline, budget confirmed |
| "make an app for my shop, simple, launch soon" | App request (website behavior with note) |
| "mujhe ek website chahiye jaldi, modern design ke saath" | Hinglish, lexicon flags |
| "Need a website by Diwali se pehle, modern and clean" | Date in words, lexicon flags |

Run tests:
```bash
cd api
pytest ../tests/test_deterministic.py -v
python test_all_cases.py
```

## Deterministic Layer (works without Groq key)

The core logic is pure Python — no model required:
- `verify.py` — quote-or-reject (exact substring match)
- `lexicon.json` — 52 vague terms v1.0
- `slots.py` — 12 website slots from `scopelens-website-slots-v1.json`
- `score.py` — blocker-weighted completeness
- `brief.py` — assembles from Confirmed only
- `audit.py` — SQLite WAL + HMAC-SHA256 chain

## Deployment

1. **Backend → Render**: Set `GROQ_API_KEY` env var, deploy `api` folder
2. **Frontend → Vercel**: Set `NEXT_PUBLIC_API_URL` to Render URL, deploy `frontend` folder
3. **Warm Render** before submitting (free tier cold starts ~1 min)

## Disclosure (per organizer rules)

- Extractor uses Groq Llama 3.3 70B (JSON mode, temp 0)
- Brief assembled by deterministic code (not LLM)
- Code written with AI assistance
- Lexicon & slot matrices from Round 1 plan

## License

Built for CodeAstra India 2026, Round 2. Team **Breaking Good** (solo).