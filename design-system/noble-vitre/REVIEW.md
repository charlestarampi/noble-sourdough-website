# Public website redesign review

Preview at [localhost](http://127.0.0.1:8105/). See the [reference audit](REFERENCE.md) for the evidence behind each design decision and the [design system](MASTER.md) for reusable rules.

## Visual comparison

The before images show the live public website. The after images show the feature branch at the same viewport. Open individual images to compare the first screen at full size.

| Surface | Desktop · 1440 × 900 | Mobile · 390 × 844 |
| --- | --- | --- |
| Home | [Before](evidence/baseline-home-1440.jpg) · [After](evidence/after-home-1440.jpg) | [Before](evidence/baseline-home-390.jpg) · [After](evidence/after-home-390.jpg) |
| Catalogue | [Before](evidence/baseline-catalogue-1440.jpg) · [After](evidence/after-catalogue-1440.jpg) | [Before](evidence/baseline-catalogue-390.jpg) · [After](evidence/after-catalogue-390.jpg) |
| About | [Before](evidence/baseline-about-1440.jpg) · [After](evidence/after-about-1440.jpg) | [Before](evidence/baseline-about-390.jpg) · [After](evidence/after-about-390.jpg) |
| Classic Loaf | [Before](evidence/baseline-classic-loaf-1440.jpg) · [After](evidence/after-classic-loaf-1440.jpg) | [Before](evidence/baseline-classic-loaf-390.jpg) · [After](evidence/after-classic-loaf-390.jpg) |
| Contact | [Before](evidence/baseline-contact-1440.jpg) · [After](evidence/after-contact-1440.jpg) | [Before](evidence/baseline-contact-390.jpg) · [After](evidence/after-contact-390.jpg) |

The Vitre listing supplied a still composition on both devices. The accessible preview yielded no measurable animation sequence. The paired captures show the limits of the comparison. [Desktop reference](evidence/vitre-desktop.jpg) · [Mobile reference](evidence/vitre-mobile.jpg)

## Functional and accessibility checks

Chrome rendered all 11 public routes at 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels. All 88 returned HTTP 200, exposed one main heading and fit the viewport. The browser reported zero console or page errors. Fourteen axe scans covering seven page families at desktop and phone sizes found zero violations under the tested WCAG A/AA rules.

Desktop and phone tests exercised catalogue search, empty and reset states, category filtering, product navigation, photo enlargement and dismissal, range links, About video playback, contact validation and the retailer anchor. Additional browser checks passed for the following behaviors.

- First entry skip, inert cleanup, reload/session replay
- Live preference teardown/remount, constant trigger count
- Desktop wheel, modal lock and release
- Cross-page history restores vertical position
- Both enquiry destinations and encoded drafts via local test sink
- Deep-linked categories and keyboard filter
- Emulated touch swipe in enlarged product photo
- Landscape nested dialog controls
- Contact at 200% root text size
- Reduced-motion first visit skips blocking intro and motion downloads
- Static masthead, navigation and catalogue without JavaScript

Both enquiry topics used test data and intercepted drafts. Actual email delivery, external fulfilment and protected dashboard logins were outside this local test. Mobile results use device emulation in Chrome. Physical iOS Safari, Android and assistive-technology testing remain open.

The production build checked 11 pages with zero broken links, missing reference lines or stale generated pages. JavaScript syntax, Python compilation and Git diff whitespace checks passed. The repository supplies no separate lint or TypeScript command.

The revised catalogue dialog also passed a 64-product traversal at nine viewport sizes from 320 × 568 to 1440 × 900, including phone landscape. Product details and navigation fit without dialog scrolling in these checks. Home and the customer directory both displayed all 19 approved marks. The About video played from its own opening-frame cover.

## Performance of the initial redesign

Single local Chrome samples using web-vitals. Desktop used an unthrottled loopback connection. The 390 px profile used 4× CPU slowdown, 75 ms latency and 1.6 Mbps download. LCP measures content paint. The intro column separately records when the first-visit overlay released the page without a skip. INP reflects the scripted interactions. Field percentiles require production traffic.

| Viewport | Journey | LCP | CLS | INP | Intro release |
| --- | --- | ---: | ---: | ---: | ---: |
| 1440 px | first | 0.08 s | 0.0000 | 72 ms | 2.50 s |
| 1440 px | return | 0.05 s | 0.0000 | 64 ms | — |
| 1440 px | catalogue | 0.05 s | 0.0011 | 48 ms | — |
| 390 px | first | 1.94 s | 0.0003 | 56 ms | 3.19 s |
| 390 px | return | 1.92 s | 0.0003 | 48 ms | — |
| 390 px | catalogue | 1.60 s | 0.0002 | 48 ms | — |

The approved logo intro remains skippable, plays once per session and yields immediately for reduced motion. The mobile hero uses a dedicated 480 px crop. Touch input retains native scrolling. Desktop smooth scrolling and animation share one GSAP ticker.

## Recovery and scope

The working tree on feature/noble-vitre-redesign contains the review version. The local backup branch backup/pre-noble-vitre-f8be883 points to the original checkout. The changes cover public HTML, public assets, the public build and media tools, intro templates and these review files. Production, dashboard, guest, database and authentication configurations were outside the change set.
