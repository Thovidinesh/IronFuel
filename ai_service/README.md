# IronFuel Python AI Service (FastAPI + Google AI Studio)

FastAPI microservice connecting **IronFuel** to **Google AI Studio (Gemini API)** for personalized gym/home workout guidance, nutrition suggestions, and trainer check-ins.

## Setup
1. Create and activate a virtual environment inside `ai_service/`:
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .venv\Scripts\Activate.ps1
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Ensure your root `IronFuel/.env` contains `GEMINI_API_KEY` and `GEMINI_MODEL` (see root `.env.example`):
   ```env
   AI_PORT=8000
   GEMINI_API_KEY=AQ....
   GEMINI_MODEL=gemini-4-hydrogen
   ```
4. Start the FastAPI server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```

## Endpoints
- `GET /health` — Service & Google AI Studio configuration status
- `POST /ai/coach` — Conversational AI trainer response tailored to user DB profile (`goal`, `workoutPlace`) & daily stats
- `POST /ai/plan` — Generates today's workout + meal recommendation
