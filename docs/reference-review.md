# DeskRPG reference review

Reference snapshot: `dandacompany/deskrpg`, master
`5d80963ab055048779b4f112b41a5a533de1cf1d`, version `2026.1019.1`.

## What was reviewed

The complete repository was downloaded. Its structure contains 1,908 tracked
files, 1,521 source-tree files, 154 TypeScript files in `src/game/three`, and 127
GLB models. Those counts describe inventory, not a claim that every unrelated
Hermes/backend test was manually audited. Detailed reading focused on the
entire presentation boundary and its dependencies listed below.

| Area | Reference modules | Migration decision |
| --- | --- | --- |
| Application boundary | `src/app/game/page.tsx`, `GameWebglGate`, `three/bridge.ts` | Keep OPERRA React/Vite and Rust; introduce an independent presentation adapter. |
| Scene lifecycle | `three/office-renderer.ts`, `dispose-tree.ts`, `event-scope.ts` | One renderer per scene; explicit RAF, listener, resource and resize cleanup. |
| Camera/input | `pointer-gesture.ts`, `meeting-camera.ts`, renderer pointer handling | Perspective miniature view, orbit/pan/zoom, click/drag separation, camera-relative walk. |
| Navigation | `navigation.ts`, motion snapshots, bridge world conversion | Preserve OPERRA tile collision, pathfinding and network positions; translate only presentation. |
| Character pipeline | `characters.ts`, `office-actor.ts`, `gltf-actor.ts`, `gait.ts`, `office-look-assets.ts`, `office-looks.ts` | Share model loading, animation and appearance between setup, profile and map. |
| Preview/onboarding | `CharacterPreview.tsx`, `CharacterModelView.tsx`, `AuthOfficeScene.tsx`, `OfficeBuilding.tsx`, auth page | Use a live character studio with a live 3D preview; keep real name/role/media join behavior. |
| Furniture/scale | `scene-asset-definitions.ts`, `scene-asset-catalog.ts`, `furniture-asset.ts`, shared asset READMEs/build reports | One metadata source for footprint, dimensions, direction, picking and seating. |
| Seating | `seating.ts`, `seat-picking.ts`, `seat-action.ts`, `desk-seats.test.ts` | Keep logical seat anchors separate from visual height; preserve claim interactions. |
| Walls/visibility | `room-architecture.ts`, `meeting-wall-occlusion.ts`, `studio-visibility.ts` | Real wall/window geometry and selective camera occlusion; consistent room geometry. |
| Materials/light | `office-lighting.ts`, `surface-detail.ts`, `office-finishes.ts` | sRGB, ACES, warm sun, soft contact shadows and restrained material roughness. |
| Performance | `static-batching.ts`, `render-scale.ts`, `frame-benchmark.ts`, `raycast-acceleration.ts` | Reuse geometry/materials, instance floors, batch static geometry, cap DPR and keep dynamic actors separate. |
| Office layouts | agency/trading/tech/executive/publishing layouts and creative-studio architecture contracts | Preserve OPERRA's existing rooms and editable map rather than replacing game data with a foreign template. |
| Realtime/backend | socket handlers, player join/motion tests, room/meeting broadcasts | Retain OPERRA WebSocket/WebRTC and existing Rust domain boundaries. |
| Auxiliary systems | source inventory of auth, DB, gateways, Hermes, kanban, cron, deployment and tests | No unrelated AI runtime, database or authentication replacement. |

## Licensing boundary

DeskRPG's application and original furniture/architecture use its Sustainable
Use License (`LICENSE.md`), not MIT. This implementation uses its architecture
as a reference and writes an OPERRA-specific renderer/furniture system instead
of copying its renderer or original furniture GLBs.

Only `office-male-base.glb` and `eunchae-office.glb`, explicitly listed as CC0
outputs in `public/assets/characters/LICENSES.md`, are selected for the shared
character loader. Their upstream credits are retained with the assets. The MPFB
comparison model and the 50-look derivative catalog are not imported.

