# Reference and baseline

[Public Vitre listing](https://www.getlayers.ai/layer/vitre) inspected in rendered Chrome at 1440 × 900 and 390 × 844. The public hero preview is a still. Hovering and opening the library card yielded the same preview. The library navigation, black page and template cards belong to GetLayers. No purchased source or reference media is shipped with the site.

| Vitre evidence | Noble equivalent | Implementation and assets |
| --- | --- | --- |
| Observed in preview: light field, centered five blue tile faces, narrow gaps, pale sans capitals, small centered caption | Home masthead | Five individually hinged NOBLE characters. Aboreto Sourdough caption. Noble Blue and Cream. |
| Listing describes a split-flap name reveal | Brand entrance | Independently authored half-flap movement using GSAP. Exact angles, duration and easing unavailable. |
| Listing describes a courier arriving | Ordering and wholesale | Use the existing retailer logos and links, plus the wholesale enquiry. A delivery vehicle or service area would imply unverified operational details. |
| Listing describes a map pin | Contact address | Link the published Warsan First address to a map search. No invented coordinates, embedded tracking or map SDK. |
| Header, full section sequence, hero-to-story transition, precise grid, image crops, scroll interpolation, hover, mobile reflow, pinning, page exits, footer and loader unavailable in the public still | Page-wide editorial adaptation | Native navigation, existing once-per-session logo intro, photographic spread, ruled section openers, catalogue index, product specification layouts, directory and footer. Motion and spacing are project decisions. |

The table above records the first redesign. Subsequent brand review replaced the letter board with the original bread-bag logo on Noble Blue. The current heading uses a static SVG. The updated homepage and directory share the full 19-customer list. See the [current design system](MASTER.md).

## Existing public architecture

Python builds 11 static HTML routes, shared head, navigation and footer, catalogue from the public catalogue JSON, and five individual loaf pages from the product template. Shared vanilla JavaScript owns the mobile menu, rail, video players, category filter/search, dialogs, photo gestures and mailto draft. Home, About and Contact also contain hand-authored sections. Inter and Aboreto are local fonts. WebP photographs have responsive sources where available. Canonical, social and title metadata stay in the existing pages and product template. No React renderer or public database client was found. Public ordering, social, email and WhatsApp use outgoing links.

The existing Vercel delivery targets production main. The public tree lives under public/. The separate internal/client-catalogues tree owns dashboard and guest features. The starting public tree, content, build tools and templates match origin/main. Work starts at f8be883 on feature/noble-vitre-redesign, with backup/pre-noble-vitre-f8be883 at the same commit. This keeps the current working directory independent of newer protected dashboard changes on main. Baseline build check found 11 pages, zero broken links, zero missing reference text and zero stale pages.

## Decisions by public journey

| Surface | Baseline | Reviewed design |
| --- | --- | --- |
| Home and ordering | Badge and portrait crop shared a two-column hero, followed by retailer links | Centered flap board, panoramic rack photo and a contrasting action panel. The badge and original destinations stay visible. Small screens stack the spread. |
| Brand story and craftsmanship | Video, hand-shaping photograph, fermentation spread and film rail | Display typography, controlled image aperture and small desktop-only photographic drift. Each video retains its real play control. |
| Catalogue | 64 entries, 10 categories, searchable and filterable, with two nested product dialogs | Ruled group openers, closer first product row, consistent image frames and editorial headings. Keyboard filtering, gallery and item navigation use the same data and controls. |
| Range and five loaf pages | Product tiles, bag photography, specifications, nutrition information and buying links | Flat ruled product summaries, display titles and distinct photo/specification columns at desktop widths. Native shared-element navigation remains available where supported. |
| Key Customers | Wordmark directory, distinct full and homepage lists | Preserve logo order and optical sizing. Apply the new heading, navigation and footer system around the directory. |
| Enquiries | Email draft, two destinations and a printed address | Ruled form heading, existing validation and a map-search link for the supplied address. The external map opens only on activation. |
| Footer | Address, social and navigation before the closing line | The existing brand phrase opens a ruled colophon. Full navigation, contact and legal copy follow. |

## Motion dependencies and sources

- GSAP 3.15.1 and ScrollTrigger, official browser distributions in public/assets/js/vendor. Keep the upstream license headers. [GSAP documentation](https://gsap.com/docs/v3/)
- Lenis 1.3.30, official browser distribution, stylesheet and MIT notice. A single GSAP ticker advances Lenis on fine-pointer devices. [Lenis integration](https://github.com/darkroomengineering/lenis)
- The React Bits Split Text pattern informed the character-level entrance. Five accessible static tiles are sufficient for this Python-generated site, so the interaction uses local DOM and GSAP. [Split Text](https://reactbits.dev/text-animations/split-text)
- The libraries ship with the public site. Production requires Python for the build and a static file server. No runtime CDN, React migration, map SDK or new server/API is involved.
