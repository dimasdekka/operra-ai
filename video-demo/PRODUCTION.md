# Operra eight-minute demo

## Delivery cleanup

Only `out/operra-ai-jury-demo-clean-edges.mp4` is retained as a full-length
delivery. Older MP4s, interim preview/QA outputs, raw capture frame directories,
unused screenshots and inactive recreated UI scene code were deleted at the
user's request. Historical references below describe removed interim artifacts,
not additional current deliverables. Active original-UI stills, motion clips,
cached voice, fonts, source, subtitles, chapters and final QA report remain.
The final MP4 and delivery metadata stay local. Per the user's latest request,
render outputs, motion clips, cached voice and ambient audio are excluded from
Git; source and lightweight real-UI captures remain versioned. Local caches,
tooling, databases and generated compiler/graph state are also excluded.

## Landing lower-edge repair — latest delivery

Current output: `out/operra-ai-jury-demo-clean-edges.mp4`.
The obsolete 486×55 white landing cleanup was covering the left end of the
chat input. It is replaced by a small development-badge cleanup and an 8px
bottom strip for the next-section fragment, leaving the chat input intact.
Affected opening and closing ranges were rerendered from the corrected Remotion
composition, then combined with the unchanged middle footage. Original AAC
audio was copied unchanged. No zoom, layout enlargement or website changes.

Verified: 1920×1080 H.264 at 30fps, exactly 480 seconds of video, 480.064-second
AAC/container duration, 47,755,450 bytes, full decode passed. Nine proof frames
were extracted; opening scenes 01/02 and closing scene 32 were visually checked
for an intact chat input. QA: `out/clean-edges-final-qa.json`. Earlier MP4s retained.
Source QA now rejects the oversized cleanup to prevent its return.

## Scrollbar hidden — latest delivery

Current output: `out/operra-ai-jury-demo-no-scrollbar.mp4`.
The recorded browser scrollbar strip on the right is covered with the screen
background, in both the Remotion composition and this exported MP4. No zoom,
window resizing, website CSS changes or narrative changes. The export re-encodes
the refreshed video with a narrow edge cleanup; AAC audio is copied unchanged.
The previous refreshed MP4 is preserved as the pre-cleanup version.

Verified: H.264 1920×1080, 30fps, 480.000 seconds of video, 480.064-second
AAC/container duration, 48,002,053 bytes. Full decode passed; final Collect
frame visually checked. Report: `out/no-scrollbar-final-qa.json`.

## Latest refreshed capture — 30 September 2026

Current completed output: `out/operra-ai-jury-demo-refreshed.mp4`.
Final verification passed: H.264 1920×1080 at 30fps, exactly 480.000 seconds
of video, AAC audio and 480.064-second container (encoder padding), 49,542,918
bytes. Full audio/video decode passed. Six proof frames were extracted from the
final MP4; Care, Collect and Sales frames were visually reviewed after encoding.
See `out/refreshed-final-qa.json` for metadata, hash and proof-frame timestamps.

All active still captures were refreshed from the actual localhost UI at a
1600×900 browser viewport. Website outlines use the approved 1px revision;
surface contrast and layered shadows remain. Native browser frame sequences
were recaptured for the landing, Open Demo chat/Collect suggestions, knowledge
typing and Collect review scrolling. These are edited/retimed browser captures,
not a continuous eight-minute screen recording and not a recreated interface.

The macOS window stays fixed, without enlargement or crop-inducing zoom.
Actual screenshot dimensions are recorded in `src/capturedDimensions.ts`.
Tall workspace captures retain their actual top-of-page sidebar while their
content scrolls. Collect uses its fresh Finance viewport capture for the sidebar,
because browser full-page capture placed that sticky element near the page end.
No menu entries or workflow content are recreated. Obsolete demo-header masking and synthetic cursor annotations
were removed. The hero cleanup still hides the development badge.

AssemblyAI English narration was regenerated for segments 03–06 and 28.
The real Open Demo text provider currently fails; the video shows and explains
that failure. Care refund lookup is also unavailable with the current provider.
Neither feature is presented as a successful AI response. Sales follow-up is
described as a saved pending record, not as an actually sent call/email or CRM sync.

The isolated demo's customer commitment was submitted and accepted through the
real portal/staff UI. The customer sees the saved reply; invoice balance remains
USD 14,800. A commitment is not a recorded payment. The capture session added
one synthetic Care conversation and one commitment to the isolated demo data.
No production customer data or external outreach was changed.

Typecheck, 32-scene source/capture checks, all 32 rendered scene stills, narration
integrity and subtitle/chapter generation passed. Timeline is exactly 14,400
frames at 30fps (480 seconds). Final MP4 verification is recorded above.

## Historical internal-card revision — superseded capture blocker

Latest user adjustment: website structural card outlines are now 1px, not 2px.
Shadows and contrasting surfaces are unchanged. Recapture must use this revision.

User explicitly requested a new video after the real website card audit.
The shared light panel outline is now #788571 (at least 3:1 against white),
structural borders are 2px and light/dark panel shadows have stronger layers.
Overview, Care inbox, configuration and member cards use explicit surfaces;
nested tasks/follow-ups/history use contrasting wells. Controls and alerts retain
their own styling. This is actual website CSS, not an overlay on stale footage.
Final website typecheck and 16 tests pass; live visual QA is still pending.
The existing clean MP4 below is still interim. Do not overwrite it with another
render using stale captures or claim the new video is complete. Browser recapture
requires the user to reopen http://localhost:3004/workspace in Codex's browser,
whose existing error-page tab is blocked by URL policy. No browser workaround.
Preserve English narration, eight-minute timeline and fixed no-zoom macOS frame.

## Historical landing cleanup and stronger window separation

Current render target: `out/operra-ai-jury-demo-clean.mp4`.
The cut-off next-section heading at the bottom-left of the hero is removed with
a small white editorial cleanup, including the development badge in that area.
This is applied to both the hero still and moving loop, including the outro.
The chat launcher remains visible. Product headings/data and narration are unchanged.
The fixed macOS frame now has a dark 2px outline and stronger layered shadows.
This strengthens the video window against the desktop background.
No UI enlargement is reintroduced. Typecheck/source QA and landing preview pass.
MP4 complete: H.264 1920×1080, 480.000s video, AAC audio, 480.064s container,
51,542,906 bytes. Full decode passed; final-MP4 landing frame at 00:10 reviewed.

User also confirmed stronger borders/shadows INSIDE the actual website. Shared
structural-panel elevation and stronger light/dark border tokens are implemented,
with separate Care support/inbox shadow treatment. Error borders and interaction
focus states remain excluded. Customer responses now also have explicit solid
2px-bordered cards on a contrasting review lane, inset saved-reply surfaces and
semantic Accepted/Declined badges. Collect queue/invoice/detail, Sales list/detail
and customer portal panels share the explicit treatment; portal history items are
separated individually. Business actions and balances are unchanged.
Web typecheck and all 15 tests pass, including three source/CSS regression tests.
The source tests are not browser visual QA. Graphify code update completed.
These website changes are NOT yet reflected in the existing captured footage.
The browser's old localhost tab is on an error page; binding it was denied by the
browser URL policy. Do not bypass the policy. User was asked to reopen
http://localhost:3004/workspace; actual visual QA and refreshed captures remain pending.
The clean MP4 is an interim window/hero revision, not completion of both requests.

## No-zoom framing correction — current output

The current render target is `out/operra-ai-jury-demo-fixed.mp4`.
All screen, modal and macOS-window enlargement animations are removed.
The fixed 1600×900 viewport preserves the 16:9 recordings rather than cropping
them into the previous 1856×888 viewport. Long-page vertical scrolling remains;
short screen captures and videos are fitted without edge cropping. Captions sit
below the window. Scene fades, actual captured motion and pointer annotations remain.
The actual demo component no longer displays the “Video placeholder” header label.
Older captured assets use a small editorial header-label cleanup only; no responses,
workflow states or business outcomes are modified. Historical renders below are superseded.
Corrected MP4 verification passed: H.264 1920×1080 at 30fps, exactly 480.000s
of video, AAC audio and 480.064s container duration (encoder padding), 52,176,895
bytes. Full video/audio decode exited 0. Final-MP4 frames at 00:10 and 01:00
were visually checked for fixed framing and removed placeholder label.

## Jury motion revision — active version

The user rejected the actual-UI slideshow presentation. The active output is now
`out/operra-ai-jury-demo.mp4`, with a near-full-width macOS-style window (1856px),
traffic-light controls, subtle desktop backdrop and compact subtitle pill.
The bottom provenance label and pillarbox gaps have been removed.
Screen states crossfade over an opaque preceding screen; scene cuts use an
18-frame TransitionSeries overlap, compensated to retain the original 480 seconds.
Narration is sequenced separately so visual overlaps do not move or duplicate speech.

Actual browser frame sequences were captured for landing's aurora, guide chat,
Collect guide loading/answer, and Knowledge Base input. They are retimed and
interpolated to 30fps. The landing clip uses forward/reverse playback for a smooth
loop. These are short edited captures, NOT a continuous eight-minute recording.
Other verified screens use eased camera moves, scrolling/pans, modal entry and
editorial pointer/click overlays. These annotations do not recreate product UI,
manufacture an AI response, or establish a new business-action outcome.
Care's provider limitation remains visible and disclosed in the English narration.

`out/jury-motion-preview.mp4` is the moving 12-second preview, not the final video.
All 32 scenes were rendered as stills for framing review. Motion preview frames
confirm the actual loading and answer states; the Collect capture has 120 distinct
source frames.

Final jury MP4 verification passed: H.264, 1920×1080, 30fps, exactly 480.000
seconds of video; AAC stereo 48kHz, 480.064-second container with encoder padding.
Size: 164,552,543 bytes. Full video/audio decode exited 0 without errors.
Frames extracted from the FINAL MP4 at 00:36 and 05:46 were visually inspected,
confirming the macOS frame and the actual customer-visible accepted response.
Typecheck, all 32 narration clips, source checks, and compensated overlap timing pass.
Caption timings remain estimated; subjective listening/submission review is not
replaced by decode and signal checks.

## Actual-UI revision — 30 September 2026

The earlier `out/operra-ai-hackathon-demo.mp4` is rejected: its recreated screens
do not satisfy the user's requirement. Do not deliver that version.
The active composition now exclusively imports `src/realShots.ts` and renders
browser captures from `public/real-ui`, taken from the actual Next.js application
on localhost:3004 with an isolated synthetic API database on port 8004.
No reconstructed interface components or fallback screens are rendered.
These are edited browser captures with pans/transitions, not continuous recording.

Revised output: `out/operra-ai-real-project-demo.mp4`.
Final revised MP4 rendered and verified: H.264 1920×1080 at 30fps, video duration
480.000 seconds; AAC stereo 48kHz, container duration 480.064 seconds including
encoder padding. File size: 58,164,074 bytes. Full video/audio decode passed with
exit 0 and no errors. A frame extracted from the final MP4 was visually inspected.
English narration remains generated by AssemblyAI. Segments 14, 15, 17 and 23
were regenerated to match observed results, with 1,232 spoken words and exactly
14,400 frames. TypeScript and clip/timeline verification pass.

Observed through the real browser UI: public guide answer; demo login; knowledge
draft and live context version 3; settings draft and publication; Members listing;
Collect customer promise submission, staff confirmation of acceptance, and
customer-visible accepted reply with unchanged USD 14,800 outstanding amount;
Sales saved discovery, pending follow-up and activity history.
The public Care chat identifies Maya/ORD-4821 and the staff inbox records the
question, but refund lookup fails. Bounded provider checks confirm the configured
account rejects business-tool model access. The narration shows this limitation;
no successful refund answer, connected human or completed handoff is simulated.
Re-test those paths once the account has model access. No subscription change was made.
Captured private-link output is excluded from the active scene map; no grant token
or API key is intentionally included in the deliverable.

All 32 revised scenes have been rendered as QA stills and inspected in four
contact sheets. Modal, Care failure/inbox, Finance's saved decision and the
customer's accepted reply were also inspected individually. Audio signal checks
pass for all 32 clips: none silent, zero clipped PCM samples. Subtitle timing is
still estimated, not forced-aligned. Capture hashes and scene-source checks are
in `out/real-ui-qa.json`; regenerate with `node scripts/real_ui_qa.mjs --check-only`.
A screenshot containing the generated private-link output was moved outside the
public assets into `.codex-tmp`, retaining the local reference without bundling it.

The sections below describe the rejected historical render, not the active revision.

This is a separate Remotion project, not part of the Next.js build. All speech is
generated through the configured AssemblyAI Voice Agent API using the public
English script in `script.json`. API keys remain in the existing server env file
and are never copied into the video or browser bundle.

## Editorial truth

- Animated UI walkthrough, not an unedited screen recording. Real browser capture
  was attempted but produced compositor artifacts; `public/screens` is reference
  only and is not used in the final composition.
- Layouts are simplified for 1080p legibility and based on existing Operra screens.
- Collect and Sales records come from `public/workflow-evidence.json`, generated
  by actual local HTTP requests against the NEW synthetic video database.
- Collect evidence: customer promise, Finance acceptance, customer-visible outcome,
  unchanged outstanding amount. Sales evidence: reviewed discovery and internal task.
- Guide answer comes from an actual provider-backed public product-guide request.
- Care dialogue and policy edits are illustrative; no live microphone business
  transaction or policy publication is claimed by this video.
- Recruit/Procure remain planned. No payment, email delivery, phone call or CRM sync
  is claimed. No production-ready identity claim.
- Caption phrases use estimated timing from the exact spoken script. They are not
  ASR word timestamps. Inspect synchronization before external submission.
- Ambient music is generated locally by `scripts/ambient.py`, with no sampled music.

## Reproduce

From this folder:

1. `npm install`
2. `../.venv/Scripts/python.exe scripts/narrate.py` (requires server AssemblyAI key;
   generates only missing or script-changed audio; each invocation may incur usage)
3. `../.venv/Scripts/python.exe scripts/ambient.py`
4. `npm run prepare:video`
5. `npm run typecheck`
6. `npm run dev -- --no-open`
7. `npm run render`
8. `node scripts/verify.mjs` and `node scripts/delivery.mjs`
9. `../.venv/Scripts/python.exe scripts/audio_qa.py`

Output: `out/operra-ai-hackathon-demo.mp4`, H.264, 1920×1080, 30fps, 14,400 frames.
The generated timeline reserves narration space and caps any speed adjustment at
1.12×; it refuses an overlong script. Each segment has its own Studio composition.

The workflow-evidence generator mutates only the isolated local demo API/database
and refuses to repeat when its output already exists. Do not point it at production.

## Delivery status

2026-09-30: final MP4 rendered successfully after visual repairs. TypeScript and timeline
verification pass: 32 AssemblyAI clips, 1,220 words, exactly 480 seconds, no truncated
voice clips. Provider transcripts match the public script. Signal checks found no
silent clips or clipped PCM samples. These checks are not subjective listening QA.

All 32 scenes were inspected as rendered stills. Repairs include demo-modal stacking,
a labeled excerpt for the real guide response, visible Collect submission status,
Finance review controls, and Sales follow-up notes within the safe area.

`out/CHAPTERS.md` and `out/operra-ai-english.srt` are generated by `delivery.mjs`.
`out/audio-qa.json` records the signal checks. Subtitle timestamps remain estimated.

Windows compatibility: composition uses `Audio` from `remotion`; the newer
`@remotion/media` audio mixer failed with EINVAL on this host, including sparse still
renders. The compatible audio component passed subsequent render checks.

Final MP4 verified with ffprobe: H.264, 1920×1080, 30fps, video duration 480.000s;
AAC stereo 48kHz, container/audio duration 480.064s (64ms encoder padding).
File size: 44,564,911 bytes. Full video/audio decode to the null output succeeded
with exit 0 and no decode errors (explicit rawvideo/pcm_s16le codecs required by
the bundled FFmpeg build). Perceptual listening and exact subtitle synchronization
still require human review before submission; this is not a live recording.
