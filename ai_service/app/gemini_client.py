import logging
import httpx
from fastapi import HTTPException
from .config import settings

logger = logging.getLogger("ironfuel.gemini")

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
FALLBACK_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"]
RETRYABLE_STATUS_CODES = {404, 429, 500, 502, 503, 504}


async def _post_generate_content(
    client: httpx.AsyncClient,
    model: str,
    payload: dict,
) -> httpx.Response:
    url = f"{GEMINI_API_BASE}/{model}:generateContent"
    return await client.post(
        url,
        params={"key": settings.gemini_api_key},
        headers={"Content-Type": "application/json"},
        json=payload,
    )


def _extract_reply_text(data: dict) -> str:
    candidates = data.get("candidates") or []
    if not candidates:
        return ""
    parts = (candidates[0].get("content") or {}).get("parts") or []
    visible_chunks = [
        p.get("text", "")
        for p in parts
        if isinstance(p, dict) and not p.get("thought")
    ]
    text = "".join(visible_chunks).strip()
    if text:
        return text
    # Fallback if a model omits non-thought parts
    return "".join(
        p.get("text", "") for p in parts if isinstance(p, dict)
    ).strip()


async def call_gemini(
    system_prompt: str,
    user_message: str,
    history: list[dict[str, str]] | None = None,
    temperature: float = 0.7,
) -> dict:
    if not settings.gemini_api_key or settings.gemini_api_key == "your_google_ai_studio_api_key_here":
        logger.error("GEMINI_API_KEY is missing or not configured in root .env")
        raise HTTPException(
            status_code=503,
            detail="Google AI Studio API key is not configured on the AI service.",
        )

    contents: list[dict] = []
    if history:
        for item in history[-8:]:
            role = item.get("role")
            content = (item.get("content") or "").strip()
            if role in ("user", "assistant") and content:
                gemini_role = "model" if role == "assistant" else "user"
                contents.append({"role": gemini_role, "parts": [{"text": content}]})

    contents.append({"role": "user", "parts": [{"text": user_message}]})

    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": 2048,
        },
    }

    candidates_to_try = [settings.gemini_model] + [
        m for m in FALLBACK_MODELS if m != settings.gemini_model
    ]

    last_response: httpx.Response | None = None
    last_data: dict | None = None
    used_model = settings.gemini_model

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            for model_name in candidates_to_try:
                used_model = model_name
                response = await _post_generate_content(client, model_name, payload)
                last_response = response

                if response.status_code in RETRYABLE_STATUS_CODES:
                    logger.warning(
                        "Gemini model '%s' returned HTTP %s; trying next fallback.",
                        model_name,
                        response.status_code,
                    )
                    continue

                if response.status_code >= 400:
                    break

                data = response.json()
                last_data = data
                reply = _extract_reply_text(data)
                if reply:
                    return {
                        "reply": reply,
                        "model": data.get("modelVersion") or used_model,
                    }

                logger.warning(
                    "Gemini model '%s' returned empty reply (finishReason=%s); trying next fallback.",
                    model_name,
                    (data.get("candidates") or [{}])[0].get("finishReason"),
                )
    except httpx.RequestError as exc:
        logger.exception("Network error calling Google AI Studio Gemini API: %s", exc)
        raise HTTPException(status_code=502, detail="Failed to reach Google AI Studio.") from exc

    if last_response is not None and last_response.status_code >= 400:
        status = last_response.status_code
        body = last_response.text
        logger.error("Gemini API returned HTTP %s for model %s: %s", status, used_model, body)
        raise HTTPException(
            status_code=502,
            detail=f"Google AI Studio returned an error (HTTP {status}).",
        )

    logger.error("All Gemini models returned empty response. Last payload: %s", last_data)
    raise HTTPException(status_code=502, detail="Empty response received from Gemini.")
