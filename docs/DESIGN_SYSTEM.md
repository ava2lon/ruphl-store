# RUPHL Design System & Phase-2 Visual Audit

Phase 2 compared the Phase-1 implementation against apple.com/store and
prioritised fixes by visual impact. All tokens live in `app/globals.css`
(`:root`); components must use tokens, not ad-hoc values.

## Design tokens

| Token group | Values |
|---|---|
| Colour | `--bg #fbfbfd`, `--grey #f5f5f7`, `--ink #1d1d1f`, `--muted #6e6e73`, `--faint #86868b`, `--blue #06c`, `--btn #0071e3`, `--line #d2d2d7`, `--green #008a45`, `--red #d70015` |
| Typography | System stack (`-apple-system`/`SF Pro` first); `--text-hero clamp(38px,5.4vw,56px)`, `--text-section clamp(28px,3.4vw,40px)`, tile `clamp(30px,3.2vw,40px)`; body 17px-equivalent sections, 12px nav |
| Spacing | `--space-1..8` = 4/8/12/16/24/32/48/64px scale |
| Radius | `--radius-card 18px`, `--radius-panel 24px`, `--radius-pill 980px` |
| Shadows | `--shadow-card`, `--shadow-card-hover`, `--shadow-panel` |
| Containers | Nav/store measure 1024px, `.wrap-wide` 1100px, tiles full-bleed max 1440px |
| Breakpoints | 900px (nav/tablet), 800px (editorial/footer), 640px/540px (mobile grids) |
| Motion | `--ease cubic-bezier(.28,.11,.32,1)`; all animation disabled/snap under `prefers-reduced-motion` |

Reusable primitives: `.btn`/`.buy-pill` (pill, #0071e3), `.chevron-link` (blue `›` links, Apple's primary CTA pattern),
`.p-card` (white tile), `.rail-card`, `.tile`, `.panel`, `.stat`, `.pill`, `.chip`, `.input/.select`, `.reveal`.

## Prioritised audit (implemented in Phase 2)

### P0 — most visible differences vs Apple
1. **Product cards** — were flat text blocks with a full-width button. Now Apple's white shadowed tile: square photography, orange "New"/red "Save" labels, colour dots, price + monthly estimate, compact pill **Buy** button. (`components/ProductCard.tsx`, CSS `.p-card`)
2. **Hero** — rounded image card replaced with cinematic full-bleed shot, 56px headline, chevron CTAs. (`app/page.tsx`)
3. **Navigation** — items now spread across the 1024px measure like Apple's; added working account dropdown (orders/wishlist/settings/sign-out; seller/admin shortcuts), Apple-style search panel with Quick Links rows, full-screen mobile menu with Categories/Account sections. (`components/Nav.tsx`)
4. **Homepage rhythm** — black hero → campaign tiles → grey "latest" rail → white categories → dark editorial banner → deals rail → grey recommended grid → trust section. Tile CTAs changed from buttons to Apple's chevron links. Added functional rail arrow controls (`components/Rail.tsx`).

### P1 — polish
5. Scroll reveals via IntersectionObserver (`components/Reveal.tsx`), hover lift on cards/tiles, gallery cross-fade, drawer slide — all respecting `prefers-reduced-motion`.
6. Bag drawer gained a free-shipping progress bar toward ₦100,000.
7. Store page: grey `#f5f5f7` backdrop (white cards now read as tiles), gradient "Store. The best way to buy…" headline, quick category chips.
8. Footer legal row (Privacy/Terms/Sales/Site Map + Nigeria), matching Apple's legal bar.
9. PDP gallery is now sticky on desktop; images use width-parameterised Unsplash URLs (800w cards, 900w tiles, 1000w editorial) with lazy/async decoding.

### P2 — consistency
10. Section headings scaled to Apple's store measure (28–40px, semibold, tight tracking); containers unified at 1024/1100px; spacing/radius/shadow tokens adopted across cards, panels, menus.

## Remaining gaps (honest list)
- Product photography is Unsplash lifestyle imagery; true Apple fidelity needs consistent studio product shots on white — seed images are all verified-live and de-duplicated across unrelated products, but backgrounds vary by photo.
- Screenshots: captured with headless Chromium where available (see `docs/screenshots/`); compare against apple.com/store manually for final sign-off.
- Apple-exclusive interactions (3D product rotation, video hero) intentionally not copied; RUPHL uses photography + subtle motion instead.
