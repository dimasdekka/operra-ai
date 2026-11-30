# OPERRA

An editable 3D office with animated characters, desk claims, chat, meetings and calendar integration. This branch (`operra-new`) uses React/Vite, Three.js and a Rust realtime server. The application runs directly from this repository root.

## Start

Requirements: Node.js 24+, pnpm and Rust/Cargo.

```powershell
pnpm install
pnpm dev
```

Open [localhost:3003/app](http://localhost:3003/app). The backend runs on port 3004. `pnpm dev` manages both processes; Ctrl+C stops both. Individual services: `pnpm dev:web` and `pnpm dev:server`. `pnpm dev:3d` is an alias for the same root command.

## Code structure

| Path | Responsibility |
| --- | --- |
| `apps/web/src/app/` | Landing and offline pages |
| `apps/web/src/styles/` | Shared UI, calendar and glass themes |
| `apps/web/src/office/world/` | Map, layouts, navigation, seats, doors and desk claims |
| `apps/web/src/office/editor/` | Validated object, terrain and area operations |
| `apps/web/src/office/avatar/` | Appearance rules, formal outfits and profile colors |
| `apps/web/src/office/scene/` | WebGL scene, camera, geometry, animation and thumbnails |
| `apps/web/src/office/ui/` | React panels, character studio and projected overlays |
| `apps/web/src/office/services/` | Calendar and browser service integration |
| `apps/web/src/office/net/` | Realtime transport |
| `apps/web/src/shared/` | Frontend protocol types |
| `apps/server/src/` | Rust application, domain, protocol and persistence |
| `apps/web/public/assets/3d/` | Character models and credits |
| `scripts/tests/` | Domain, structure and browser regression checks |
| `scripts/tools/` | Optional development inspection tools |
| `data/map-state.json` | Persisted office edits |

The world layer is independent of rendering. A logical map tile occupies one square metre in the scene. Floors, occupancy and server map operations preserve their identifiers so saved office edits remain usable. See [architecture](docs/architecture.md) and [reference review](docs/reference-review.md).

## Controls and editing

- WASD/arrows: move relative to the camera. Click the floor to walk to a point.
- Right drag: orbit; middle drag: pan; wheel: zoom.
- Click a chair/desk to approach it; nearby desk badges offer claim/release.
- B: build; V: select/move; R: rotate supported variants.
- Delete: remove selection; Ctrl+Z/Ctrl+Y: undo/redo.
- Build > Rooms: add rooms or open plots, then edit function, bounds, privacy, terrain and labels. The current map is 57 × 51 tiles.

Build > Floor & walls offers Lantai, Gambar tembok, Bukaan pintu, Jendela and Hapus tembok. Click or drag along floor edges for wall tools. Terrain painting leaves walls intact. Restart both services after upgrading the edge-wall protocol.

There are 139 catalog assets. Character setup offers Male/Female and four formal outfits, with custom skin, hair and clothing colors. Settings > Appearance offers light/dark mode and Clear/Frosted glass finishes.

Completed character setup is remembered in this browser. Reloading `/app`
automatically enters with that profile and media off. Edit your profile/avatar
from the office controls. Explicitly leaving shows a compact return card;
first-time users and incomplete profiles still use the setup flow.

## Verification

```powershell
pnpm test
pnpm build:web
cargo test --locked --manifest-path apps/server/Cargo.toml
```

With `pnpm dev` running in another terminal:

```powershell
pnpm test:browser
```

Browser tests use a separate headless profile and save screenshots in `.local/test-artifacts/screenshots/`. `OPERRA_TEST_BROWSER` specifies a Chromium executable; `OPERRA_TEST_URL` overrides the frontend URL. The structure check prevents reintroducing the retired renderer and broken imports.

Camera/microphone and Google Calendar require device permissions and provider configuration. The development command does not create OAuth credentials.

## Chat and inviting teammates

Restart `pnpm dev` after updating the realtime backend. Open **Invite people**
or **Undang rekan** to choose and copy an office link. In development, the dialog
discovers LAN addresses: choose the IP on your shared Wi-Fi for another device.
`localhost` only opens this computer's office in another tab/browser. For people
outside your network, host the app at a reachable domain; set
`VITE_PUBLIC_APP_URL` in `apps/web/.env.local` to its public origin if needed.
The frontend proxies `/ws` to the backend, so invited users use the same hub.
HTTPS is required for camera/microphone/screen sharing on remote devices.

Chat supports shared channels, direct messages, nearby conversations, personal
notes, image attachments, emoji, mentions, search and unread counts. Text/image
drafts survive switching conversations and temporary disconnects. Reconnection
uses a private per-visit secret to resume the player id and private history;
it does not replay old movement or silently queue offline messages.

Channel history is saved in `data/chat-state.json` (up to 300 messages per
channel within an 8 MB total budget). Direct/nearby history and guest identity
are session-based: they are not a permanent account inbox. Invite links open
this shared office; they do not send email or create private memberships.
