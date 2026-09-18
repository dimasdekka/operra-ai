"""Check LLM Gateway access without sending customer data or printing credentials."""
from pathlib import Path
import os

import httpx
from dotenv import load_dotenv


def main():
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    key = os.getenv("ASSEMBLYAI_API_KEY", "").strip()
    if not key:
        print("NOT_CONFIGURED")
        return
    try:
        response = httpx.post(
            "https://llm-gateway.assemblyai.com/v1/chat/completions",
            headers={"Authorization": key},
            json={"model": "qwen3.5-4b-32k-fast", "messages": [
                {"role": "user", "content": "Reply only with READY."}
            ], "max_tokens": 1000},
            timeout=30,
        )
        if response.is_success:
            content = response.json()["choices"][0]["message"].get("content")
            print("CHAT_COMPLETION_READY" if content else "CHAT_EMPTY_RESPONSE")
        else:
            print(f"CHAT_PROVIDER_HTTP_{response.status_code}")
            # Print only the provider's message, with the credential redacted.
            body = response.json()
            error = body.get("error", {})
            message = error.get("message", "") if isinstance(error, dict) else str(error)
            message = message or body.get("message") or body.get("detail") or list(body.keys())
            print(str(message).replace(key, "[REDACTED]")[:500])
    except Exception as error:
        print(f"CHAT_CONNECTION_FAILED: {type(error).__name__}")


if __name__ == "__main__":
    main()
