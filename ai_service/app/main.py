import logging
from typing import Any
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from .config import settings
from .prompts import build_system_prompt, build_user_context_block
from .gemini_client import call_gemini
from .inbody_ocr import parse_inbody_image
from .logger import log_ai_error

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

app = FastAPI(title="IronFuel AI Service", version="0.2.0")


class HistoryMessage(BaseModel):
    role: str
    content: str


class CoachRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1500)
    coach_id: str = "strict"
    user: dict[str, Any] = Field(default_factory=dict)
    context: dict[str, Any] = Field(default_factory=dict)
    history: list[HistoryMessage] = Field(default_factory=list)


class PlanRequest(BaseModel):
    coach_id: str = "strict"
    focus: str = ""
    user: dict[str, Any] = Field(default_factory=dict)
    context: dict[str, Any] = Field(default_factory=dict)


class InBodyOcrRequest(BaseModel):
    image_base64: str = Field(..., min_length=20)
    file_name: str = "inbody.jpg"


@app.get("/health")
def health():
    api_key = settings.gemini_api_key
    configured = bool(
        api_key and api_key != "your_google_ai_studio_api_key_here"
    )
    return {
        "status": "ok",
        "service": "ironfuel-ai",
        "provider": "google-ai-studio",
        "env_file_found": settings.env_file_exists,
        "gemini_configured": configured,
        "key_prefix": api_key[:3] if len(api_key) >= 3 else "",
        "model": settings.gemini_model,
    }


@app.post("/ai/coach")
async def ai_coach(payload: CoachRequest):
    try:
        system_prompt = build_system_prompt(payload.coach_id)
        context_block = build_user_context_block(payload.user, payload.context)
        full_user_prompt = f"{context_block}\n\nUser Question:\n{payload.message.strip()}"

        result = await call_gemini(
            system_prompt=system_prompt,
            user_message=full_user_prompt,
            history=[h.model_dump() for h in payload.history],
        )
        return {
            "reply": result["reply"],
            "coach_id": payload.coach_id,
            "model": result["model"],
        }
    except HTTPException:
        raise
    except Exception as exc:
        log_ai_error("endpoint.ai_coach", exc)
        raise HTTPException(status_code=500, detail="AI coach request failed.") from exc


@app.post("/ai/plan")
async def ai_daily_plan(payload: PlanRequest):
    try:
        system_prompt = build_system_prompt(payload.coach_id)
        context_block = build_user_context_block(payload.user, payload.context)
        requested_focus = payload.focus.strip() or "balanced daily session"

        prompt = (
            f"{context_block}\n\n"
            f"Create a practical, concise plan for today focused on '{requested_focus}'.\n"
            "Include:\n"
            "1) 4-5 specific exercises (sets x reps) suited strictly to their Workout Location.\n"
            "2) 1 next high-protein meal recommendation that fits their remaining calorie/protein targets.\n"
            "3) One closing coaching line in your trainer voice."
        )

        result = await call_gemini(
            system_prompt=system_prompt,
            user_message=prompt,
            temperature=0.65,
        )
        return {
            "plan": result["reply"],
            "coach_id": payload.coach_id,
            "model": result["model"],
        }
    except HTTPException:
        raise
    except Exception as exc:
        log_ai_error("endpoint.ai_plan", exc)
        raise HTTPException(status_code=500, detail="AI plan generation failed.") from exc


@app.post("/ocr/inbody")
def ocr_inbody(payload: InBodyOcrRequest):
    try:
        return parse_inbody_image(payload.image_base64)
    except HTTPException:
        raise
    except Exception as exc:
        log_ai_error("endpoint.ocr_inbody", exc, {"file_name": payload.file_name})
        raise HTTPException(status_code=500, detail="InBody OCR extraction failed.") from exc
