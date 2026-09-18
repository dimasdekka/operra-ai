# Rare UI integration

## Demo stage

Leaving the demo tab hidden for one minute now ends the local session and
disposes microphone/audio resources. Returning after browser timer throttling
also checks elapsed wall time. Manual End and provider session.ended show the
same completion screen. Connection failures remain errors, not successful endings.
The completion screen shows the last three actual assistant messages as excerpts
(not an AI-generated summary). Restart returns to the entry screen and requires
another explicit Start before microphone capture. Closing a browser connection
no longer raises an unhandled disconnect during server cleanup.

The first agent reply or validated presentation-topic event now reveals the
central video stage automatically. Without a supplied recording it shows a
labeled placeholder with the selected topic and voice-state orb. This does not
pause microphone capture, send fake transcripts, or simulate video progress.

Start demo displays a centered ThinkingOrb while the real voice transport is
connecting. The active stage uses ThinkingOrb and starts with the transcript
hidden; the conversation toggle opens the left panel. Errors remain visible
even when that panel is closed. Cancel ends the pending connection.

Set NEXT_PUBLIC_DEMO_VIDEO_URL to a supplied recording (for example a file
under public/videos) and restart Next.js to show the central video player.
No recording is bundled yet. The video uses native playback controls, does not
autoplay over the voice guide, and is not synchronized to AI speech or topics.
The initial entry also uses this video slot instead of an interactive workspace
preview. Until the recording is supplied, it explicitly displays an empty-video
message and ThinkingOrb; it does not imply that a recording is playing.

## Landing question widget update

The landing dock now opens suggestions on focus and an inline conversation above
the composer on send, without navigating away. It calls the existing public
product-guide API, supports follow-ups, errors/retry, close/Escape, and prevents
duplicate sends. The separate See AI demo link still opens the voice demo.

Its two decorative avatars now use `thinking-orbs@0.3.1` from Libraries.dev:
`searching` during requests and `breathing` while idle, with reduced-motion
pausing. The installed API uses `theme="light"`, not the documentation's older
`dark` prop. Existing demo/Care orbs are unchanged.

Installed with shadcn from the user-selected `swamimalode07/rare-ui` registry:
`fluid-orb`, `matrix-orb`, and `proximity-sidebar`.

- Fluid Orb replaces the demo guide's microphone avatar. It is decorative and
  does not request microphone access. A semantic surface remains without WebGL.
- Matrix Orb appears in the active product guide and Care call panel. Labels
  follow existing voice connection states. `level={0}` deliberately avoids the
  component's synthetic amplitude envelope; this is not a microphone meter.
- Proximity Sidebar now belongs only to the desktop landing page. It scrolls to
  Introduction, Customer care, Your teams, AI demo, and How it works. It is hidden
  below the desktop breakpoint; existing labeled navigation remains available.
  The duplicate additions in the demo preview and staff workspace were removed.

The landing hero now uses the supplied React Bits SoftAurora source instead of
VoiceRibbon. It keeps the light page theme, disables cursor attraction, caps
device pixel ratio at 2, and renders a static frame for reduced motion.

Verification on 2026-09-15: TypeScript checks passed; the selected Care chat,
context, voice, public API, and business-tool tests passed (42 tests).
These tests mock external providers and do not establish live voice readiness.
An additional live request using the server's configured Care model
(`claude-sonnet-4-6`) returned HTTP 400: this account does not have access to
that model. Care business chat remains blocked by model access; do not treat the
working public demo guide as evidence that Care tool execution works live.
Live microphone-to-agent acceptance testing is still required separately.

Local adaptations use BoardUI class merging/tokens, larger keyboard-accessible
targets, and reduced-motion handling. The source remains in `components/ui`.
No voice transport, authentication, or tenant permissions are replaced.
