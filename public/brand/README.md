# Luquisound logo asset

The original official full horizontal logo is used without recolouring as
`luquisound-horizontal.svg` (SHA-256
`5282b542fb0aaa4943dded3e04448b6e9d743d06378ca2d770626016278b3386`).
Its original black #010000 outlines separate the white #FEFEFE and yellow
#FED903 shapes on the quotation's #FFDA00 header.

The responsive preview and PNG renderer both load this original SVG using the
resource configured in `src/features/quotation/graphic.ts`. Existing fixed
quotation graphics are separate assets and retain their dark headers.

The password login embeds the same SVG through `src/server/login-brand.ts`,
without its XML declaration, so it requires no unauthenticated asset route.
Keep that copy identical to the official SVG when updating the logo.

## Favicon

`/favicon.svg` matches the main website's public favicon at
`https://luquisound.com/assets/favicon.svg` (SHA-256
`49bf6030f9d13cf431f42bd4c1068cafc17865aed0e033df98579d1a1645b9ac`).
Its original paths, colours and transparent square canvas are preserved.

`/favicon.ico` contains 16, 32 and 48 pixel versions, and
`/apple-touch-icon.png` is 180 pixels square. Both are rendered from the same
favicon SVG. The app HTML head declares all three assets. The login declares the
public website SVG directly, permitted by its image CSP, so the icon is available
before authentication.
