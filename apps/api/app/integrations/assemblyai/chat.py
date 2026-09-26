"""Server-only LLM Gateway adapter. Never expose upstream diagnostics or credentials."""
import logging

import httpx

from app.config import Settings

logger = logging.getLogger(__name__)


class ChatUnavailable(RuntimeError):
    pass


class AssemblyAIChat:
    def complete(self, messages: list[dict], tools: list[dict], *, model: str | None = None) -> dict:
        settings = Settings.from_env()
        if not settings.assemblyai_api_key:
            raise ChatUnavailable("AI chat is not configured on the server.")
        try:
            response = httpx.post(
                "https://llm-gateway.assemblyai.com/v1/chat/completions",
                headers={"Authorization": settings.assemblyai_api_key},
                json={"model": model or settings.assemblyai_chat_model, "messages": messages,
                      **({"tools": tools} if tools else {}), "max_tokens": 1000},
                timeout=30,
            )
            if not response.is_success:
                logger.warning("LLM provider HTTP %s", response.status_code)
                if response.status_code in {401, 403}:
                    raise ChatUnavailable("AI access was denied. Ask the workspace administrator to check the provider key and model access.")
                if response.status_code == 429:
                    raise ChatUnavailable("The AI service has reached its usage limit. Please try again later or ask the workspace administrator to check provider usage.")
                if response.status_code >= 500:
                    raise ChatUnavailable("The AI provider is temporarily unavailable. Check the activity history before retrying.")
                if response.status_code == 400:
                    errors = str(response.json().get("metadata", {}).get("errors", []))
                    if "does not have access" in errors:
                        raise ChatUnavailable("AI chat needs access to a tool-capable AssemblyAI model. Please contact the workspace administrator.")
                    if "does not support tools" in errors:
                        raise ChatUnavailable("The configured AI model cannot use business tools. Please contact the workspace administrator.")
            response.raise_for_status()
            body = response.json()
            logger.info("LLM completion model=%s request_id=%s", model or settings.assemblyai_chat_model,
                        str(body.get("request_id", "unknown"))[:120])
            choices = body["choices"]
            # Alternatives are separate answers, never one combined business plan.
            if not isinstance(choices, list) or len(choices) != 1:
                raise ValueError("Expected one completion")
            choice = choices[0]
            if choice.get("finish_reason") in {"length", "content_filter"}:
                raise ValueError("Incomplete completion")
            message = choice["message"]
            calls = message.get("tool_calls") or []
            content = message.get("content") or ""
            if not isinstance(content, str) or not isinstance(calls, list):
                raise ValueError("Malformed completion")
            allowed = {item["function"]["name"] for item in tools}
            seen = set()
            for call in calls:
                if not isinstance(call, dict):
                    raise ValueError("Malformed tool call")
                function = call.get("function")
                call_id = call.get("id")
                if (not isinstance(call_id, str) or not call_id or call_id in seen
                        or call.get("type") != "function" or not isinstance(function, dict)
                        or function.get("name") not in allowed
                        or not isinstance(function.get("arguments"), str)):
                    raise ValueError("Invalid tool call")
                seen.add(call_id)
            content = content.strip()
            if not calls and not content:
                raise ValueError("Empty completion")
            return {"role": "assistant", "content": content or None, **({"tool_calls": calls} if calls else {})}
        except httpx.TimeoutException:
            raise ChatUnavailable("The AI service took too long to respond. Please retry or continue entering details manually.") from None
        except httpx.TransportError:
            raise ChatUnavailable("The server could not connect to the AI provider. Please retry or ask the workspace administrator to check the connection.") from None
        except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError) as exc:
            logger.warning("LLM unavailable: %s", type(exc).__name__)
            raise ChatUnavailable("The AI service could not complete this request. Please retry or continue manually.") from None
