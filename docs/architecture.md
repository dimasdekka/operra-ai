# OPERRA architecture

`operra-new` is a 3D-only implementation in the root checkout. There is one
frontend entry point and one Rust server; running the project does not depend
on a nested checkout or a temporary source folder.

## Boundaries

`office/world` owns map data, pathfinding, footprints, seat direction, door
discovery and desk claims. `walls.ts` stores horizontal/vertical grid edges;
`legacyWalls.ts` imports tile-wall layouts into usable floors and boundaries.
`rectangularRooms.ts` straightens enclosed legacy rooms from their interior
bounds: four continuous sides, shared dividers and no stepped corner fragments.
It reclaims the east/south border floors, projects existing door openings onto
the new perimeter and updates area bounds before windows/decor are attached.
Explicit v2 wall edits bypass this importer and retain their saved geometry.
The layer imports no rendering or UI modules. These structures also feed editor
validation and network map operations.

`office/editor/operations.ts` constructs validated, reversible map operations.
The session applies/broadcasts these operations and stores undo/redo history.
Room metadata, terrain and physical walls remain distinct editable concepts.

`office/avatar` owns outfit presets, formal defaults, saved-profile validation
and name colors. It has no WebGL dependency. Legacy profiles acquire the Navy
suit while retaining model, hair and skin. The optional outfit/model fields
are sanitized by Rust and broadcast with participant appearance.

`office/scene/Office3D.tsx` is a small React lifecycle host. `OfficeScene.ts`
owns the renderer, input, camera, scene graph and animation loop. Architecture
is calculated directly in metres. Walls are 0.16m thick and centred on grid
edges. They do not reserve floor cells. Navigation checks crossed edges: walls
and windows block passage, while doors permit it. Door jambs/window reveals use
the same thickness. Furniture fitting accounts for the 8cm half-thickness at
the boundary; wall-backed storage snaps to the visible face. Outdoor foliage
retains its overhang when no wall constrains it. Windows/decor occupy the edge
layer, leaving floor slots available. Wide objects cannot straddle a boundary.

The Character renderer is shared by office actors, setup and profile previews.
`CharacterRig` corrects the sampled animation into an upright office posture.
It straightens the idle leg chains, aligns the spine, and uses two-bone leg IK
for sitting. The female model's independent foot controls and skirt clearance
are handled separately. Skin bind inverses refresh with `updateMatrixWorld`
after visual offsets change; measuring stale inverses would double-apply scale.
`seating.ts` shares cushion heights with furniture geometry: chairs 0.43m,
sofas 0.45m and beanbags 0.34m. Seated pelvis placement follows the cushion,
while the public map coordinate stays fixed. Head overlays use the corrected
head position. Short interpolation blends the pelvis into the seated position.
Original formal trim follows the two CC0 skeletons. Each scene disposes its RAF,
observers, controls, listeners, materials, animation mixers and owned geometry.
Model source promises are shared; per-character materials and bones are isolated.

`office/ui/OfficeOverlay.tsx` contains head/video and desk interaction overlays.
The scene projects their anchors every animation frame. Desk anchors use logical
map coordinates, with no pixel-map scale conversion. The minimap is a schematic
floor plan rendered independently of scene assets.

`styles` contains presentation only. Glass styling applies to navigation and
controls while dense content stays readable; Clear/Frosted and system preference
fallbacks are supported. The design reference is
[Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials).

All select menus use `ui/common/Dropdown`; area creation/settings and office
invites no longer render native selects. Popups use the browser's manual
popover top layer where supported, remain inside a parent native dialog, and
keep keyboard focus on their combobox trigger. Presence is retained for the
exit animation. Positioning flips near viewport edges; panel scrolling does
not trigger a positioning feedback loop. Material/motion references include
[OriginOS 7](https://www.vivo.com/en/originos/) and
[ColorOS 17](https://www.oppo.com/en/coloros17/). The web implementation uses
translucent layers, inset lighting, restrained typography and transform/opacity
transitions, with Clear/Frosted, reduced-motion and reduced-transparency support.

## Removed implementation

The Phaser dependency, its renderer, 2D avatar painter, sprite atlas/metadata,
sprite-generation scripts, copied reference-art directory and canvas map previews
have been removed. Obsolete sprite lift/front-row seat metadata is gone. Existing
`/dev/map`, `/dev/build` and `/dev/avatar` bookmarks redirect to `/app`.

Asset identifiers and saved map operations remain stable: they describe furniture
and terrain, not the retired renderer. Texture work for the retained 3D
characters is still required, including runtime palette recoloring.

## Development and state

`pnpm dev` starts Vite on 3003 and Rust on 3004 from the repository root, checks
port ownership and terminates both children on exit. No source path points at
the local backup. Runtime map state remains in `data/map-state.json` and is not
reset by source refactoring. Local backups, dependency cache and browser artifacts
are excluded by `.local/`.

The first edit of an imported office publishes a complete `mapVersion: 2`
snapshot of its current floors, objects, areas and boundaries. Later edits remain
incremental. Rust replays the schema marker before floor, object, area and wall
entries. This prevents newly painted border floors from changing legacy wall
inference on reconnect. Null wall entries preserve boundary removals. Opening
the office alone does not overwrite the saved file. Both services must restart
after upgrading the protocol.

Migration transactions include the actual edit after a `migrationPatch`
separator. Under the repository lock, only the first upgrading client installs
its full snapshot; another client applies just its patch. The separator is
never persisted. Authoritative map edits are echoed so optimistic client state
converges after simultaneous upgrades.

`pnpm test:unit` checks layer/import boundaries, map reachability, reversible
editor operations, desk claims, interpolation, metric walls, seated poses, land
metadata and wardrobe migration. `pnpm test:browser` exercises the real 3D office,
editor, two-client synchronization, character setup and glass preferences.

## Realtime chat and office invitations

Channel and direct chat route through the Rust hub; the sender sees the server
echo. Channel history is bounded by message count and an 8 MB total budget and
persists via `ChatRepository` to an atomically replaced `data/chat-state.json`.
Only channel messages enter that file. Direct history is in memory, filtered
by participant before replay; nearby messages go only to the explicit current
recipient set plus the sender. Live broadcasts exclude sockets that have not
joined. Welcome/history capture and enqueue share one lock to preserve order.

Each frontend socket creates an unbroadcast 256-bit per-visit secret. Reconnect
resolves it to the same public player id, replays the updated join profile and
position first, and discards offline actions rather than replaying stale state.
Old socket cleanup checks ownership so it cannot remove its replacement. These
are guest sessions, not authenticated accounts or permanent private inboxes.

The invite dialog uses the current origin or `VITE_PUBLIC_APP_URL`. Vite exposes
development LAN origins at `/__office/links` for selecting a link that another
device on the same network can open. Native share is optional; clipboard denial
falls back to selecting the link. The dialog sends no email. Internet access
requires a reachable deployment; remote media needs HTTPS and suitable WebRTC
connectivity. Private membership tokens and a managed TURN service are outside
this guest-office flow.

Seat replacements live in `scene/SeatModels.ts`; cushion surfaces use the same
`seatSupport()` measurements as CharacterRig. Orientation and floor footprints
remain the catalog's authoritative values. Office, dining, garden, sofa and
beanbag models share that contract, with separate geometry for backs and arms.

`OfficeDevices` derives workstations and meeting tables from editable map objects.
Desktop monitors/PCs attach to work desks and reception, never meeting tables.
Meeting laptops exist only while their sitter is stationary on a meeting seat;
they use a tabletop anchor or a lap anchor when no table is available. Room
screens select a valid solid wall run, excluding windows, doors and wall decor.
Changing the map rebuilds those attachments without changing saved floor data.

`ScreenDevice` renders monitors, laptops and projector surfaces. `ScreenFeeds`
reference-counts one muted video/VideoTexture per shared MediaStream, reusing it
across devices and preserving capture aspect ratio. Disposal pauses/detaches
rendering resources but never stops session-owned capture tracks. Only an active
screen-share flag can bind video; camera-only streams don't appear on devices.
Projection sources are isolated by room geometry, prefer the viewer's selection,
retain a still-active presenter and fall back after stop/disconnect. Capture
permission remains an explicit browser getDisplayMedia gesture.

`TypingRig` solves the upper arm/forearm chains after the seated animation sample
for both character skeletons. `OfficeDevices.typingTarget` converts each actual
keyboard's placement into avatar-local coordinates. A small seated reach offset,
alternating wrist taps and finger motion blend in when a workstation or meeting
laptop is available; walking resets the typing layer. The spine stays upright.

The default lounge collection uses sofa-only seating with 3x2 and 4x2 tables;
the larger footprints participate in collision, selection and move/undo. Existing
small-table IDs remain valid for saved maps. Legacy beanbag IDs now render padded
ottomans, and legacy red conference-chair IDs render ergonomic task chairs.
Projector placement aligns to the primary meeting table within a valid wall run.
Indoor models and placement ghosts are confined to their occupied grid bounds,
while outdoor tree canopy overhang is preserved.

Table rendering and device placement share `tableDimensions.ts`. Grid-centred
fitting preserves the tabletop origin in both placed assets and previews;
selection outlines use the complete footprint. Four huddle rooms use 2x2 shared
pedestal tables with four staggered cardinal seats. Legacy round-table IDs render
actual tables rather than cabinet fallback geometry.

`ui/glass/optics.ts` computes bounded rounded-edge displacement fields. A shell
pseudo-element refracts the backdrop without filtering content. Large panels
retain a stronger tint for readable text; non-Chromium, reduced-transparency and
reduced-motion modes retain their accessible fallbacks. The vendored MIT React
Live Island 0.10.0 component hosts real office activity and media controls; see
its adjacent provenance README and LICENSE.
