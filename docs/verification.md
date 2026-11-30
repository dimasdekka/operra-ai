# Root refactor verification — 8 November 2026

Completed on the root `operra-new` working tree:

- `pnpm test:unit`: structure/import boundaries, all 139 asset geometries, map
  reachability, editor operations, desk claims, movement, metric walls, all 63
  seat positions, land metadata and outfit migration.
- `pnpm build:web`: TypeScript check and production Vite build.
- `cargo test --locked --manifest-path apps/server/Cargo.toml`: 7 tests passed.
- `git diff --check`: no whitespace errors.

The frontend dependency manifest and lockfile retain Three.js and contain no
Phaser/WebGL shim dependency. Runtime source no longer imports the retired
renderer or its asset directories. Existing 3D map state was carried into the
root checkout; the original working tree was backed up before replacement.

`pnpm test:browser` was attempted, but the development session was terminated
by automatic approval review after it detected an outbound Application Insights
telemetry connection with an unverified payload. The browser scenario then failed
with connection refused. No browser-pass claim is made for this refactor. No
Application Insights reference was found in the application startup scripts,
Rust source or frontend dependency manifest/lockfile during the follow-up check.
The rejected startup was not retried through a different server or proxy.

The root Git metadata is read-only in this session. Changes are present in the
`operra-new` working tree and have not been committed. The previous isolated
checkout and its history are retained in the ignored local backup.

## Wall footprint follow-up

The white inaccessible strip was a full blocked wall cell rendered as floor,
with only a 0.1875-wide wall face in its centre. The wall renderer now occupies
the complete blocked footprint. Stacked rows combine into one volume; wall
cells are no longer instanced as white floor tiles. Window reveals and door
jambs match the actual wall depth, and wall decorations/pick bounds follow the
exposed face rather than being embedded in the enlarged wall.

The regression samples the centre and both edges of every default wall cell:
269 blocked cells are covered by 243 wall volumes, with no volume covering an
open floor/doorway cell. It includes isolated cells, L/T joins, stacked rows,
door gaps and room-facing decoration placement. Asset geometry and land checks
also pass. Persisted map operations are unchanged.

The real browser regression was attempted against the already running local
session; automatic review rejected its outbound Application Insights request
with an unverified payload. It was not retried through another browser/server.

## Movement timing follow-up

The local step scheduler previously reset its 140ms deadline to the current
frame on every step. Fractional-frame overshoot therefore accumulated between
tiles. Keyboard and click paths now share the renderer's timestamp and carry
that overshoot into the next step. A long tab suspension starts a fresh clock
instead of replaying old movement. Rejected wall moves do not start a cooldown,
and keyboard input cancels the previous click path.

Deterministic tests simulate continuous movement at 20, 30, 60, 90, 120 and
144 frames per second and assert constant position progression and uninterrupted
walking animation state. Integration checks exercise actual session keyboard
steps, wall rejection/turn-away and click paths. These are timing simulations,
not measured device frame rates. Build/typecheck and movement/editor tests pass.
No further browser session was started while telemetry approval remains pending.

## Edge walls replace occupied wall tiles

The full-cell wall fix above has been superseded. Walls now occupy 0.16m on
floor boundaries; no canonical floor cell has type `wall`. The default import
produces 279 solid/window edges and 23 unit door edges, grouped into doorways.
All 63 default seats and 14 areas remain reachable.

The importer separates closed legacy rooms at their door openings, distributes
old wall cells to neighbouring floor regions and derives shared boundaries.
Window/decor data moves out of the floor object layer. Existing furniture edits
are retained. The saved map file is unchanged by this source migration (checked
against the pre-change backup).

Regression coverage now includes edge crossing in both directions, usable floor
cells beside walls, footprint fitting, window/furniture coexistence, straight
wall brushes, full-floor room creation, undo/redo, explicit boundary removals,
legacy replay and canonical v2 snapshot replay. The Rust file repository test
persists a schema marker, floors, objects, window edge and null edge removal,
then reloads them in schema order. It also simulates a second client upgrading
an outdated snapshot: only that client's patch is accepted, preserving the
first client's edits. The 10 Rust tests pass. Authoritative edits are echoed to
the sender; unchanged assignments are ignored by the frontend to avoid needless
geometry rebuilds.

The reachability regression checks every reclaimed wall cell. Floor ownership
does not grow from cabinets, water or pre-existing furniture-enclosed recesses,
so the import does not introduce new inaccessible strips behind furniture.
Original furniture-enclosed floor recesses remain part of the inherited layout.

Restart frontend and backend with `pnpm dev` to use the new protocol. Browser
verification remains subject to the earlier telemetry approval restriction;
no alternative browser/server was used to bypass it.

## Rectangular room outlines

The ten enclosed default rooms now have complete rectangular perimeters based
on their original interior bounds. Shared dividers line up, and internal
stair-step fragments are removed. Original door openings project onto the new
sides after all perimeters are drawn, so a neighbouring room cannot close them.
Area bounds follow the same rectangles used for physical walls and highlighting.

The resulting default layout has 258 solid/window edges and 23 door edges,
superseding the earlier import counts. Regression assertions check every unit
of all four sides and reject any wall fragment inside each room. All unit
suites and the frontend production build/typecheck pass; all 63 seats remain
reachable. The saved runtime map hash still matches the pre-edge-wall backup.
This follow-up has not been visually checked in a live browser.

## Office editor glass controls

Removed the persistent 3D Office movement banner. The editor now has Indonesian
tool labels, material names, quieter typography, searchable asset cards with
names and selection checks, and a useful empty selection state. Its active tab
indicator slides between tools; opening/closing and content changes animate
opacity and transforms without animating the expensive backdrop blur. Closing
controls become inert during the exit transition. Arrow/Home/End navigation and
visible focus rings complement pointer controls; reduced-motion preferences
disable the transitions. Mobile panel bounds retain access to map controls.

Frontend typecheck, production build and source structure checks pass. Browser
test selectors were updated to the new visible labels. Live animation quality
has not been verified in a browser in this follow-up.

## Chat and invitations

The frontend social regression runs the actual socket/session modules against
an in-process WebSocket transport double. It checks join-first reconnection,
stable private resume secrets, updated profile/position replay, no replay of
offline actions, outgoing conversation scopes, duplicate-message suppression,
hidden-tab unread counts, offline draft retention, channel validation and
invite URL cleanup. It does not establish a network connection or prove browser
clipboard/media behavior. All frontend unit suites, production build and
typecheck pass.

Three Rust integration-style tests cover channel broadcasts versus direct and
nearby recipients, waves, private-history isolation on rejoin, channel creation,
resume identity, stale-socket ownership and channel archive save/reload. Their
code compiles with `cargo check --tests --locked --manifest-path
apps/server/Cargo.toml`. Executing the Rust test binary was blocked by Windows
Application Control (error 4551); these tests are not reported as passing. No
alternative executable location or policy workaround was attempted. A new live
browser/server verification was not started. The runtime map file is unchanged.

Restart both services with `pnpm dev` before checking the new socket resumption
and LAN invite-link discovery. Channel persistence starts at `data/chat-state.json`;
no chat file was created by frontend tests or compilation.

## Remembered setup and reload entry

Complete saved profiles now bypass onboarding on a fresh office mount. Legacy
profiles saved by the previous join flow are accepted without a completion flag;
incomplete, corrupt or explicitly unfinished profiles still require setup.
Returning users join with media off and can enable it from office controls.
Explicit leave shows a compact return card with separate resume/profile/media
actions and does not immediately rejoin. Profile edits share one storage service
and retain unrelated settings such as time zone.

`pnpm test:profile` checks stored-data validation, unavailable storage, profile
merging, first-time completion, reload auto-entry and explicit leave. A hook
harness repeats the actual Office effect's setup/cleanup to check the React
StrictMode lifecycle leaves one active connection. Frontend build/typecheck and
the source structure/social checks pass. The browser regression now expects
reload to skip setup, then explicitly leaves and chooses profile editing for
its mobile setup check; that browser regression has not been executed here.

## Upright character rig and shared glass dropdowns

`pnpm test:rig` loads the actual production GLB meshes, skeletons and animation
clips without their GPU textures. It checks standing height and straight idle
leg/spine directions, then chair/sofa/beanbag pelvis heights, feet near ground,
and torso/back and central cushion mesh clearance for both models. Four seated
orientations are sampled. The tests caught stale skinned bind inverses, the
female rig's independent foot controls, and a too-tall/deep cushion for its leg
proportions; these are corrected. The check covers source body geometry; it is
not a real-time browser rendering or exhaustive collision simulation.

`pnpm test:dropdowns` exercises the actual component with a DOM/hook harness:
keyboard/typeahead navigation, disabled-option skipping, selection/focus return,
outside click, delayed exit cleanup, viewport flipping and native-dialog portal
ownership. The top-layer API is mocked, so browser clipping/animation quality
still needs live visual checking. Area/invite controls now share this component;
the browser test's former native `selectOption` calls were updated accordingly.

All frontend unit suites, including both new regressions, pass. Production build
and typecheck pass. No browser/server was launched for this follow-up.

Door/window joins and work laptops (2026-11-08): wall runs and corner pieces now
have disjoint footprints, including the door jambs. Windows render once per run
while retaining unit editing targets. `test:walls` checks default and saved map
geometry for overlap and samples single/double leaf sweeps against the jambs.
The map-state snapshot is preserved. `test:desks` covers the claim/move label and
working only at the owner's current chair. `test:displays` checks stable chat row
and icon identity across 30 renders and real Three VideoTexture reuse/cleanup.
The laptop opens when seated at a claimed desk; its screen shows only an explicit
getDisplayMedia selection, never an automatically captured camera/desktop.
`test:social` covers picker cancellation/reentry, stop, stale ended events and
leaving while capture permission is pending. Visual browser QA remains outstanding.

Seating and meeting devices (2026-11-09): `test:displays` now also runs
`check-office-devices.mjs` against the real default map and Three meshes. It
checks all 36 replacement seat variants against rig heights and grid bounds,
11 workstation monitors, five meeting-table/room screen layouts, empty-room
laptop absence, seated laptop creation, standing cleanup, camera exclusion,
room isolation and selected-presenter fallback. The feed lifecycle checks verify
that three devices reuse one decoder/texture, portrait capture is letterboxed,
and the video is released only after its last display closes. Source build and
all frontend unit suites pass; interactive browser QA has not been performed.
The Rust backend rebuild is separately blocked by Windows Application Control
(OS error 4551); no security policy was changed to work around that restriction.

Seating review (2026-11-09): the character-rig regression now samples actual
male/female skinned vertices against the office cushion, caster and star-base
bounds. The previous foot/pelvis settings reproduced 11 penetrating female mesh
vertices; the revised placement passes. Indoor dining/task chairs and standard
sofas now share blue upholstery. Sofa backs are one continuous component across
their seat span. Lounge tables have a taller, wider top within their existing
grid bounds, preserving map state and walkways. `test:displays` checks those
geometry/material contracts. Desk actions now occupy a viewport corner panel
and disappear while seated; desk names/share buttons no longer float over the
monitor or avatar. Screen sharing remains available in the bottom toolbar.

Meeting/lounge layout and typing (2026-11-09): the main room screen is checked
against the conference-table centreline. Every default meeting seat is an office
chair, the lobby lounge uses only sofas, and larger lounge tables have matching
3x2/4x2 map footprints. Main corridors and every door landing are checked both on
the default map and after replaying the user's saved map-state edits. All indoor
asset bounds are checked against their reserved tiles to prevent visual aisle
intrusion. Ottomans have no upright back or central opening.

Rig tests sample actual male/female wrist positions against desktop, conference,
round-table and lap keyboard targets, check alternating key taps, verify finite
poses at all four orientations and retain cushion/caster collision checks while
typing. These are CPU geometry/animation tests; real-time browser appearance and
multi-user screen sharing have not been visually rechecked in this session.

During this review the running client saved a new canonical map with the large
lounge table across the lobby corridor. A backup was taken before applying a
scoped 27-cell furniture refinement: the table returns to its lounge, the north
lobby sofa aligns with its opposite sofa, and the central sofa row matches the
larger table. Other canonical floor, wall, room and furniture edits are retained.
The backend repository loads map state into memory at startup. Its existing
process initially overwrote the file-only refinement, so the same scoped delta
was subsequently applied through the running local server's normal map-edit
protocol. The server acknowledged all 27 cell updates, broadcast them to clients
and persisted them; file replay was verified afterwards. No backend restart is
needed for that acknowledged layout update. The saved-layout aisle regression
passes against the canonical file as well as against the default map.

2026-11-09 shared-table and optical-glass review:
- All unit suites pass, including the added optical field/activity-priority checks.
- A local Chromium fixture uses the actual app store, mocked WebSocket welcome,
  and local-only network routes. No JavaScript errors were observed. Island
  expansion stays open; Escape returns keyboard focus without scrolling.
- Editor glass and four simultaneous seated huddle participants were rendered
  and visually checked. Four laptop placements remain separate on the shared top.
  Real multi-peer media capture was not exercised by this fixture.
- The running backend acknowledged a scoped 41-cell shared-table/reception map
  update. Its canonical saved file matches the acknowledged layout, with unrelated
  edits retained. Screenshots and the temporary harness remain under `.local`.

2026-11-09 animation/readability refinement:
- Typing IK now constrains wrist roll using the thumb direction as well as finger
  aim. Hands use separate keyboard lanes, elbows stay outside those lanes, and
  wrist/finger motion is restrained. Idle/walk arms use relaxed office gestures;
  seated characters without a device rest their hands near their lap.
- Actual male/female rig tests cover palm orientation and elbow separation with
  a translated, rotated scene origin, alongside existing clearance/reach checks.
- Desk actions use the scene overlay registry and follow the relevant tabletop.
  The editor uses a stronger tint and 24px blur. Expanded activity is 320x176,
  with four accessible icon controls instead of a separate conversation footer.
- All unit suites and the web production build pass. A local browser fixture
  renders the updated editor, compact island, desk-attached claim action and male
  typing pose without page errors; Escape/focus restoration still passes.

2026-11-09 upright posture correction:
The previous spine aim constrained only the up axis, retaining axial twist from
source idle/sit clips and leaving the head's animated roll/pitch untouched.
CharacterRig now establishes a complete forward/up torso frame, levels stationary
pelvis yaw/roll while preserving its anatomical pitch, and keeps the head upright.
Male/female regressions sample four seconds of idle, all seated furniture heights
and typing poses, asserting head up/forward and level, untwisted shoulders as well
as the existing reach/seat clearance checks.
Close-zoom local Chromium captures of standing and seated male avatars were visually checked after the correction. No page errors occurred; the temporary frontend used for this review was stopped afterwards.

2026-11-09 tabletop hover, foot alignment and gait:
- Runtime desk hover uses a thin hit surface at the actual tabletop height rather
  than the editor's oversized volume. Entering desk action buttons preserves the
  hovered desk; seated users can hover and move to another desk.
- A local browser fixture sweeps 18 real projected points across two desktops,
  enters the claim button, claims a desk and checks Move desk here while seated.
  All checks pass without page errors, using mocked network state.
- Neutral feet and leg twist are calibrated from the restored bind pose, not an
  already rotated idle sample. Rig checks assert forward shoes for male/female
  standing and seated poses. Walking arms follow the opposite same-side thigh
  motion, with damped transitions and visible travel verified over two seconds.

2026-11-09 compact shelves and closed door heads:
Display shelves now use a 2x1 footprint and 0.42m-deep open bookcase geometry,
with books visible from both sides. Shelf plants sit on their board with clear
space between books. Legacy 3x2 shelf blocks are compacted on full map replay;
released cells become usable floor and the next edit publishes the cleaned
canonical state, preventing old cells from returning after moving/deleting a shelf.
The current running backend was already reset to an empty edit list; no legacy
layout was restored or overwritten. Defaults therefore use the compact footprint.
Door leaves reach 2.216m beneath a 2.22m opening. A recessed head stop covers the
4mm working clearance without touching the leaf; the frame top meets the 2.34m
wall. Jamb/leaf swing regression checks continue to pass. Local Chromium captures
of the shelves and closed door heads were visually reviewed without page errors.
