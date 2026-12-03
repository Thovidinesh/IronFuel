import logging
import httpx
from fastapi import HTTPException
from .config import settings

logger = logging.getLogger("ironfuel.openrouter")

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


async def call_openrouter(
    system_prompt: str,
    user_message: str,
    history: list[dict[str, str]] | None = None,
    temperature: float = 0.7,
) -> dict:
    if not settings.openrouter_api_key or settings.openrouter_api_key == "your_openrouter_api_key_here":
        logger.error("OPENROUTER_API_KEY is missing or not configured in root .env")
        raise HTTPException(
            status_code=503,
            detail="OpenRouter API key is not configured on the AI service.",
        )

    messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
    if history:
        for item in history[-8:]:
            role = item.get("role")
            content = (item.get("content") or "").strip()
            if role in ("user", "assistant") and content:
                messages.append({"role": role, "content": content})

    messages.append({"role": "user", "content": user_message})

    headers = {
        "Authorization": f"Bearer {settings.openrouter_api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": settings.openrouter_site_url,
        "X-Title": settings.openrouter_app_name,
    }

    payload = {
        "model": settings.openrouter_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": 600,
    }

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(OPENROUTER_URL, headers=headers, json=payload)
    except httpx.RequestError as exc:
        logger.exception("Network error calling OpenRouter: %s", exc)
        raise HTTPException(status_code=502, detail="Failed to reach OpenRouter service.") from exc

    if response.status_code >= 400:
        logger.error("OpenRouter returned HTTP %s: %s", response.status_code, response.text)
        if response.status_code == 402:
            raise HTTPException(
                status_code=502,
                detail="OpenRouter HTTP 402 (Insufficient credits for the selected model). Switch OPENROUTER_MODEL to 'openrouter/free' or add credits.",
            )
        raise HTTPException(
            status_code=502,
            detail=f"OpenRouter returned an error (HTTP {response.status_code}).",
        )

    data = response.json()
    choices = data.get("choices") or []
    reply = ""
    if choices:
        reply = (choices[0].get("message") or {}).get("content") or ""

    if not reply.strip():
        logger.error("OpenRouter returned empty choices payload: %s", data)
        raise HTTPException(status_code=502, detail="Empty response received from OpenRouter.")

    return {
        "reply": reply.strip(),
        "model": data.get("model") or settings.openrouter_model,
    }
