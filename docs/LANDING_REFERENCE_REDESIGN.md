# Landing redesign (September 14)

The homepage now follows the supplied Handhold screenshots: a white editorial
hero, serif titles, animated blue/gold ribbon, alternating feature sections,
a large demo visual, setup steps, and a persistent question/demo dock.

Implementation: `features/landing/editorial-landing.tsx`, `demo-dock.tsx`,
`voice-ribbon.tsx`, and scoped `styles/editorial-theme.css`. Existing BoardUI
buttons and Input are reused. The previous homepage is preserved in
`app/legacy-landing.tsx`. Workspace and API behavior are unchanged.

No Handhold customer logos, testimonials, source code, or business claims are
reused. Marketing conversation examples are explicitly labeled illustrative.
The dock carries questions into `/demo`; it does not claim an AI response before
one has been received. The previously observed provider HTTP 400 remains separate
from this visual work.

Original generated image: `public/images/operra-guide.png`, built-in image generator.
Prompt: wide 16:9 pearlescent translucent glass human head and shoulders on a pale
warm-gray background, soft gold/lavender/blue lighting, floating spheres, lower
area fading for headline overlay, no text, logos, or UI.

Verification: TypeScript typecheck passed; local homepage and feature sections
visually inspected. This is a composition match, not an exact asset/pixel clone.
