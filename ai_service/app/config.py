import os
from pathlib import Path
from dotenv import dotenv_values, load_dotenv

ROOT_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"


class Settings:
    def _read_env(self) -> dict[str, str]:
        if ROOT_ENV_PATH.exists():
            load_dotenv(dotenv_path=ROOT_ENV_PATH, override=True)
            values = dotenv_values(ROOT_ENV_PATH)
            return {k: (v or "") for k, v in values.items() if k}
        return {}

    @property
    def env_file_exists(self) -> bool:
        return ROOT_ENV_PATH.exists()

    @property
    def port(self) -> int:
        env_map = self._read_env()
        raw = env_map.get("AI_PORT") or os.getenv("AI_PORT", "8000")
        return int(raw)

    @property
    def gemini_api_key(self) -> str:
        env_map = self._read_env()
        raw = (
            env_map.get("GEMINI_API_KEY")
            or env_map.get("GOOGLE_API_KEY")
            or os.getenv("GEMINI_API_KEY")
            or os.getenv("GOOGLE_API_KEY")
            or ""
        )
        return raw.strip().strip('"').strip("'")

    @property
    def gemini_model(self) -> str:
        env_map = self._read_env()
        raw = (
            env_map.get("GEMINI_MODEL")
            or os.getenv("GEMINI_MODEL")
            or "gemini-4-hydrogen"
        )
        return raw.strip().strip('"').strip("'")


settings = Settings()
