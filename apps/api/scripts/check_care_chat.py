"""Live AI/tool smoke test in a temporary database using seeded data only."""
import sys
import os
from unittest.mock import patch
import httpx
from pathlib import Path
from tempfile import TemporaryDirectory

from dotenv import load_dotenv
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import create_app
from app.seed_demo import seed_demo_database


def main():
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    original_post = httpx.post
    def diagnostic_post(*args, **kwargs):
        response = original_post(*args, **kwargs)
        if not response.is_success:
            body = response.json()
            message = body.get("metadata", {}).get("errors") or body.get("detail") or body.get("message") or body.get("error")
            print("PROVIDER_DIAGNOSTIC", str(message).replace(os.getenv("ASSEMBLYAI_API_KEY", "missing-key"), "[REDACTED]")[:800])
        return response
    with patch("app.integrations.assemblyai.chat.httpx.post", diagnostic_post):
        run_check()


def run_check():
    with TemporaryDirectory(prefix="operra-chat-check-") as directory:
        with TestClient(create_app(seed_demo_database(Path(directory) / "test.db"))) as client:
            session = client.post("/v1/public/care/novatech/sessions", json={"channel": "chat"}).json()
            url = f"/v1/public/care/novatech/sessions/{session['session_id']}"
            headers = {"X-Care-Session-Token": session["access_token"]}
            identified = client.post(url + "/identify", headers=headers,
                json={"name": "Maya Pranoto", "reference": "ORD-4821"})
            assert identified.status_code == 200
            for text in ["Tolong cek status refund pesanan saya.", "Bisa jelaskan lebih singkat?",
                         "Saya ingin bicara dengan manusia, tolong teruskan ke tim support."]:
                result = client.post(url + "/respond", headers=headers, json={"transcript": text})
                print("HTTP", result.status_code)
                if result.status_code != 200:
                    print(result.json().get("detail", "Request failed"))
                    raise SystemExit(1)
                data = result.json()
                print("TOOLS", [item["name"] for item in data["tool_results"]])
                print("ANSWER", data["response_text"])
                if text == "Tolong cek status refund pesanan saya.":
                    assert [item["name"] for item in data["tool_results"]] == ["get_order", "get_refund_status"]
                    assert data["outcome"] == "resolved"
                if "teruskan" in text:
                    assert data["outcome"] == "escalated"
                    assert data["handoff"]["status"] == "waiting"
            print("CARE_CHAT_SMOKE_COMPLETED")


if __name__ == "__main__":
    main()
