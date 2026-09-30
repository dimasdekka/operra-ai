# Operra AI product demo

Final video: `out/operra-ai-jury-demo-clean-edges.mp4` (eight minutes, 1080p30).
English narration uses AssemblyAI. The video uses actual project browser captures
with synthetic demo data, edited in Remotion; it is not a continuous recording.
The macOS frame stays fixed without zoom. Scrollbars are hidden in the video.

## Reproduce

Run from this directory:

Rendering and media verification require the local motion/voice files and
ambient audio. These large assets are deliberately excluded from Git; on a
fresh clone, restore them from the local project before running media commands.
The source, lightweight UI captures and fonts are versioned.

```sh
npm ci
npm run typecheck
node scripts/verify.mjs
node scripts/real_ui_qa.mjs --check-only
npm run dev
```

To export and check the video:

```sh
npm run render
node scripts/final_qa.mjs
```

Final verification needs FFmpeg and FFprobe on PATH. Captures, motion clips,
fonts and cached voice files in `public/` are required render inputs; keep them.
Subtitle and chapter exports can be regenerated with `node scripts/delivery.mjs`.

## Delivery and limitations

The final MP4, English SRT, chapters and final QA metadata stay local in `out/`.
Video clips, cached narration and ambient audio also stay local, not in Git.
Old full renders, raw frame dumps, unused screenshots, recreated UI scenes and
temporary previews were removed. The current render path is the only retained
full-length video. Locally generated QA frames are ignored and regenerable.

Open Demo text and Care refund lookup show their real AI-provider failure state,
not simulated successful replies. A Collect commitment does not reduce the
invoice balance, and a Sales follow-up record does not mean outreach was sent.
See `PRODUCTION.md` for the production history and current verification details.
