# Software store vs itch.io/Gumroad: a step-by-step comparison

Item t_5754bc8853 · research only, no code changed · written 2026-12-19.

**How to read this.**
- The itch.io/Gumroad column describes what a seller does there from general knowledge of both products. I did not open either site in this session, so check anything that matters before you build on it.
- Every "we have" points at a file in this repo and a function in it. I read these files: `commons/lib/market.mjs`, `commons/lib/marketpage.mjs` (the software and listing parts), `commons/lib/listing-kinds/digital.mjs`, `commons/lib/listing-kinds/index.mjs`, and `commons/test/software-shelf.mjs`, `commons/test/listing-kind-digital.mjs`.
- I did not read `commons/server.mjs`, so I did not verify any route registration there. Where a route name appears, it comes from a link or form `action` in the page.

**What listing software means on our side.** Software is the category `software` in `CATEGORIES` (`market.mjs` line 28); `hardware` is mapped onto it by `canonCat` at line 30. A member lists at `/label/new?cat=software` and picks the "digital download" kind. Its form settings are the default export of `commons/lib/listing-kinds/digital.mjs` (kind `digital`), loaded by `listingKinds.SPECS` in `commons/lib/listing-kinds/index.mjs`. The form is `listingForm()` in `marketpage.mjs` (line 948), the shelf is `softwarePage()` (line 504), and the listing page is `listingPage()` (line 867).

## The table

| # | Seller step (itch.io / Gumroad) | What those shops do | Us | Where in the repo, and the difference |
|---|---|---|---|---|
| 1 | **Project page** | A page with title, short description, cover image, creator/publisher, tags and a category. | **We have** | `listingForm()` in `marketpage.mjs` (line 948) asks for title, description (`text`, up to 2000 characters), category, type, up to 13 tags and images. The page is rendered by `listingPage()` (line 867), and the software shelf by `softwarePage()` (line 504), which sorts listings into kinds with `swTypesOf()` (line 497). We lack a separate publisher field; the maker is the listing owner (`by`). |
| 2 | **Upload a build per platform** | Upload one or more files and label each for a platform: Windows, macOS, Linux, Android, web build, or source. | **We lack** | We host no builds. The digital kind only accepts one `link`, checked by `checkLink()` and required by `applyKind()` at the `kind === 'digital'` branch in `market.mjs` (line 239). There is no per-platform file, no file picker for binaries, and no upload. `softwarePage()` says this in its own words: "Links, not downloads" and "Downloads come later" (line 539). Uploading a *picture* is the only upload the form has (see row 7). |
| 3 | **Version and changelog** | Each release has a version number and a changelog or release notes; buyers can see what changed. | **We lack** | `checkFields()` in `market.mjs` (line 143) has no version or changelog field, and the digital spec (`commons/lib/listing-kinds/digital.mjs`) asks for none. `listingPage()` shows only the creation date and, if edited, an "edited" date from `l.updated`. There is no version history and no release notes. |
| 4 | **Price or pay-what-you-want** | Set a fixed price, or a minimum with the option to pay more (including $0 on Gumroad), in a chosen currency. | **We do differently** | `PRICE_MODES` (`market.mjs` line 41) and `checkPrice()` (line 102) allow `free`, `donation`, `fixed`, `quote`, `packages` and `products`; the digital spec narrows this to `fixed`, `donation`, `free` (`digital.mjs`). `donation` is free with an optional give but the minimum is `DONATION_MIN = 5` (`market.mjs` line 44), so a $0 or $1 minimum is impossible. Prices are display-only for now: `listingPage()` disables the buy/give button and shows `NOT_OPEN` (`marketpage.mjs` line 60) unless checkout says payments are live. |
| 5 | **Free demo** | Offer a separate demo or trial build next to the paid one. | **We do differently** | There is no separate demo file. The form's one `link` field is labelled "Link to the download, demo or source" (`listingForm()`), so a seller can point at a demo or a free build, but a listing cannot hold both a demo and a paid build. In `donation` mode `listingPage()` shows a "Get it free" link beside the give box; in `free` mode it is the only action. |
| 6 | **Licence** | Choose a licence (often "all rights reserved" or an open-source licence) and show it on the page. | **We have** | `LICENSES` in `market.mjs` (line 32) includes `all-rights`, the Creative Commons set, `mit`, `gpl` and a service licence. `listingForm()` renders them as `<select name="license">`; `listingPage()` prints the chosen licence in its facts list, and `softwarePage()` marks open licences as "Open source" using `OPEN_LICENSES` and `swTypesOf()` (`marketpage.mjs` line 495 and 497). |
| 7 | **Screenshots** | Upload several screenshots plus a cover. | **We have** (a shared image set) | `checkFields()` in `market.mjs` (line 163) accepts up to 4 image ids, and `listingForm()` provides the pick-and-upload control. `listingPage()` renders them as the gallery, and `softwarePage()` uses the first as the card image through `cardImage()` (line 209). We do not separate a cover from screenshots, and 4 is the cap. |
| 8 | **System requirements** | State OS, CPU, memory, disk and any other requirement. | **We lack** | There is no field for it in `checkFields()` (`market.mjs`) or in the digital spec. A seller can only type requirements into the free-text description (`text`), where they are not structured or searchable. |
| 9 | **What the buyer downloads** | After paying, the buyer gets the file(s) from the store, or a key plus a download link. | **We do differently** | We host nothing. `applyKind()` (`market.mjs` line 239) requires a `link`, and `listingPage()` sends the buyer out through it: a "Get it free" link for free/donation, or, once payments are live, a buy button. Delivery is whatever the seller's own URL does. `softwarePage()` states the plan: proof of publisher, upload quarantine, scanning, human licence review, then an approved version, before any file is hosted (line 539). |

## Summary count

- **We have:** project page (1), licence (6), screenshots (7).
- **We do differently:** price and pay-what-you-want with a $5 minimum (4), demo vs paid in one link (5), delivery by the seller's own link (9).
- **We lack:** per-platform build upload (2), version and changelog (3), system requirements (8), and any hosted download at all.

## Three proposed changes, smallest first

**1. Add a "System requirements" free-text field (small).**
- *Why:* itch.io and Gumroad both let a seller state what a build needs; today our sellers can only bury it in the description.
- *What:* add an optional `requirements` string to `checkFields()` in `market.mjs` (length-capped like `text`), map a label for it in `commons/lib/listing-kinds/digital.mjs`, render an input in `listingForm()` (`marketpage.mjs`), and print it in `listingPage()` when present. No search or filter is needed.
- *Size and tier:* about 15 lines across `market.mjs`, `marketpage.mjs` and the digital spec, plus a field test. **Tier 2**: it does not touch `commons/server.mjs` and moves no money.

**2. Add optional "Version" and "Changelog" fields (small–medium).**
- *Why:* software sellers expect to say what version a buyer is getting and what changed. We show only a creation and edit date.
- *What:* add `version` (short string) and `changelog` (text, capped) to `checkFields()` in `market.mjs`, surface both in `listingForm()` under Details, and render them in `listingPage()`. On edit, keep it a single current changelog rather than a full history; a history log is a later step.
- *Size and tier:* about 25 lines across the same two files plus the digital spec and a test. **Tier 2**: no `commons/server.mjs`, no money code. It would ride the existing listing update path.

**3. Let one listing carry several download links, one per platform (medium).**
- *Why:* row 2 is the real gap: a seller of an app needs Windows, macOS, Linux or source entries. Today there is exactly one `link`.
- *What, in steps:*
  1. Extend the listing to accept an optional list of `{platform, url}` entries (platform from a small fixed set: Windows, macOS, Linux, Android, Web, Source), checked with the same `checkLink()` rule in `market.mjs`.
  2. Show them in `listingForm()` as a few labelled URL rows (only for the digital kind) and list them on `listingPage()`; keep the existing single `link` working for old listings.
  3. Let `softwarePage()`'s card say "Windows · macOS · Linux" from those entries.
- *Size and tier:* step 1 and 2 are about 50–70 lines across `market.mjs` and `marketpage.mjs` plus a test, **Tier 2**: still links to the seller's hosting, so no `commons/server.mjs` and no money code.

**Not proposed here, but the biggest gap.** Actually *hosting* the builds (row 2 and the delivery half of row 9) means upload storage, a quarantine, scanning, licence review and an approved-version gate. That needs new routes in `commons/server.mjs`, so it is **Tier 1**, and it is a design decision for Geoffrey and the council, not this change list.

## What I did not check
- I did not open itch.io or Gumroad live; their side is general knowledge.
- I did not read `commons/server.mjs`, so no route or upload handler here is confirmed.
- I read only the parts of `marketpage.mjs` around the software shelf, the listing form and the listing page, not the whole 1,212 lines.
- The word "Tier 1" is used here only as the task defines it: something that needs `commons/server.mjs` or money code.
