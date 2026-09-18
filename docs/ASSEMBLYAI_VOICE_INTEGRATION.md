# AssemblyAI voice integration

## Provider architecture

Care uses the managed Voice Agent API over a server-side WebSocket. This service
handles speech recognition, model responses, and speech synthesis. It is separate
from the LLM Gateway model used by text chat. Failure to access a chat model does
not establish that the managed voice service is unavailable.

The browser sends microphone audio through Operra's authenticated session proxy.
API keys, company configuration, provider resume tokens, and business tool execution
stay on the backend. Published Care knowledge is added to the server-side prompt.
Business tools still enforce identity, tenant scope and audit logging independently.

## Applied protocol details

- PCM16 little-endian mono at 24 kHz for input and output.
- Browser audio starts only after session.ready; the backend also rejects early audio.
- Explicit turn detection with interruptions enabled and transcription keyterms.
- Tool results are buffered until reply.done; interrupted results are discarded.
- Failed tools include is_error, rather than looking like successful operations.
- session.ready is reduced to a readiness signal before forwarding to the browser.
- Explicit session.end on transport cleanup avoids relying on the resume grace period.
- Agent transcript deltas are forwarded for clients that display streaming captions.

## Verification

The live connection probe received session.ready, 132480 bytes of PCM16 greeting
audio, and session.ended using the backend key. Only a generic connection-health
greeting was sent. No customer data or microphone audio was sent in that probe.

Care voice tests cover the mocked provider transport through the staff dashboard,
business-tool sequence, identity checks, audit records, tenant-isolated activity
subscriptions and interrupted tool results. A new tool call must wait for its own
reply boundary; starting customer speech discards pending results immediately.
Frontend behavioral tests cover cancellation during microphone permission, playback
state between chunks, malformed PCM and starting an ended adapter. Mocked tests
are not evidence of a live spoken end-to-end business transaction.

Still required: a real microphone conversation exercising customer identification,
order/refund tools, playback, interruption and dashboard updates. Existing seeded
company storage is not a production client-system integration. Sales and Collect
live voice bridges are not implemented by this change.

## Official references

- https://www.assemblyai.com/docs/voice-agents/voice-agent-api
- https://www.assemblyai.com/docs/voice-agents/voice-agent-api/session-configuration
- https://www.assemblyai.com/docs/voice-agents/voice-agent-api/audio-format
- https://www.assemblyai.com/docs/voice-agents/voice-agent-api/tools/client-side-tools
- https://www.assemblyai.com/docs/voice-agents/voice-agent-api/events-reference
