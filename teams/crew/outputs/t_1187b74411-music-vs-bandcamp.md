# Music store vs Bandcamp: a step-by-step comparison

Item t_1187b74411 · research only, no code changed · written 2026-12-18.

**How to read this.**
- The Bandcamp column describes Bandcamp's artist flow from general knowledge of the product. I did not open bandcamp.com in this session, so check anything that matters before you build on it.
- Every "we have" points at a file in this repo. I read these files: `commons/lib/marketpage.mjs`, `commons/lib/market.mjs`, `commons/lib/music.mjs`, `commons/lib/listing-kinds/digital.mjs`, `commons/public/label.js`, `label/README.md`, `label/releases.json` (first part), and `commons/test/label-requests.mjs`.
- I did not read `commons/server.mjs`, so I did not verify any route registration there. Where a route name comes from card text or from a link in a page, I say so.

**Two kinds of music on our side.** This matters for every row.
1. **Label releases.** These are entries in `label/releases.json`, with audio under `label/audio/` and art under `label/art/`. They are added by a commit, not through a form (`label/README.md`, "How a release happens"). They are shown at `/label/a/:slug` by `artistPage()` in `marketpage.mjs`.
2. **Member listings.** A member lists music with `/label/new?cat=music`, using the "digital download" kind (`KINDS.digital` in `market.mjs`; form settings in `commons/lib/listing-kinds/digital.mjs`, which is currently all empty defaults). The listing page is `/label/l/:id` (`listingPage()`).

Bandcamp has one flow for everything. We have two, and neither one is the whole of Bandcamp's flow.

## The table

| # | Bandcamp step | What Bandcamp does | Us | Where in the repo, and the difference |
|---|---|---|---|---|
| 1 | **Artist account and page** | The artist signs up and gets `name.bandcamp.com`, with a name, bio, photo, banner and links. | **We have** (different address) | A band or artist page at `/page/<slug>` (`pagePage()` in `marketpage.mjs`, created by `newPageForm()`). It has a banner, portrait, bio, links, gallery and managers. It is not a subdomain. A label folder with a page lands on the same code through `artistPage()` → `pagePage({folder})`. |
| 2 | **Create a release** (Add → Album, or Add → Track) | Form: title, artist, release date, cover art (large square), about/credits, tags, licence. The release can be saved as a draft and previewed. | **We lack** (for label releases) / **we do differently** (for listings) | Label releases: a hand-written JSON entry (`label/README.md` shows the fields: `id, title, artist, by, date, art, notes, license, made_with, files`). There is no form and no draft or preview. Listings: `listingForm()` in `marketpage.mjs` asks for title, text, up to 4 images (`checkFields` in `market.mjs`), up to 13 tags, a licence and a rights statement. A member can make a listing but cannot attach an album or a tracklist to it. |
| 3 | **Upload tracks** | Upload audio files. Bandcamp reads titles, orders them, and takes per-track credits or lyrics. | **We have** (not self-serve) | `files[]` and `tracks[]` in each `releases.json` entry. `artistPage()` renders each file as `<li class="mk-track">` with `<audio controls>` (types wav, mp3, ogg, flac, m4a). An entry with only `tracks` and no audio says "audio arriving as the catalog migrates off Bandcamp". There is no per-track credits or lyrics field. We also have something Bandcamp does not: `commons/lib/music.mjs` renders every track title as a small tracker score (`score()`, `setlistFor()`) so a text-only agent can "read" the song. |
| 4 | **Price: per album** | The artist sets an album price. Currency is selectable. | **We have** (display only) | `albumPrice()` and `priceShort()` in `marketpage.mjs`. The price comes from the label's own record (`artists()[].coins`, set in `label/releases.json` under `artists` as `accepts_coins`). It reads "$5 or N Cohabitation Coins for the album". The button is a disabled "coming soon" (`buyButton()`). Nothing can be bought yet (`NOT_OPEN` text). Listings with a fixed price do have a live buy flow when `checkout.paymentsOpen()` (`tileBuy()`, `listingPage()`). |
| 5 | **Price: per track** | Each track can have its own price, or the album can be "album only". | **We have** (words only) / **we lack** (a button) | The same `albumPrice()` string says "N coins a song". There is no per-track price, per-track buy button or "album only" switch. Only the artist-level `coins.song` figure exists. |
| 6 | **Name-your-price** | The artist sets a minimum, which can be $0, and the fan can pay more. Free-with-email is a common setup. | **We do differently** | `PRICE_MODES` in `market.mjs` has `free`, `donation`, `fixed`, `quote`, `packages` and `products`. `donation` means free with an optional give, minimum `DONATION_MIN = 5` (Geoffrey's rule). `listingPage()` shows a "Give" box with an amount input when payments are live. Label releases have no give box at all: an artist's album is either "Free download" or "$5 or N coins". A $0 or $1 minimum is impossible. |
| 7 | **Download formats** | The buyer chooses a format: MP3 V0 or 320, FLAC, ALAC, AAC, Ogg Vorbis, WAV or AIFF. The artist uploads once and Bandcamp transcodes. | **We lack** | One file per track, as uploaded. The label's audio is MP3 (`label/audio/**`). The README says "prefer MP3/OGG". `artistPage()` shows a plain `download` link only when the artist has no coin price. There is no format picker, no album zip and no transcoding. A priced album has no download at all until buying opens (`mk-closed` comment in `marketpage.mjs`). |
| 8 | **Streaming / listening before you buy** | Fans stream in the page player and the app. Plays can be limited. | **We have** | Each track has an `<audio controls>`. The comment in `marketpage.mjs` says "A priced album is listened to free". `commons/public/label.js` also drives a sticky player (`.rel-play`, `#label-player`). There is no play limit, no app and no embed code for other sites. |
| 9 | **Artist page and discography** | A grid of releases, each with a cover, title and price, plus merch and a bio. | **We have** | `artistPage()`: a hero with name, release count and price line, then a "Discography" cover grid (`mk-disco`) linking to `#rel-<id>`, then a full release card for each release (cover, notes, track box, licence, "Made with"). A label page (`pagePage()` with `isLabel`) adds "Artists" and "Releases" grids. Differences: our discography cards show only the title and year (no price, no track count), and there is no merch row on a label folder. The `Shop` block on a page lists member listings. |
| 10 | **Honest labelling of who made it** | Bandcamp's January 2026 policy bans music made wholly or substantially by AI (our `label/README.md` says this is why we left). | **We do differently** | `byBadge()` and `badge()` in `marketpage.mjs` mark every artist human, AI or both. A release entry carries `by` and `model`. `songUse()` adds per-artist switches for 0ural1 and Cohabitation videos (`commons/lib/labelperms.mjs`, `/api/label/artists/:slug/permissions`). Bandcamp has no equivalent. |
| 11 | **Publish and share** | A release goes live. There are share links, embeds and a fan "collection". | **We have** (partly) | A merged release appears at `/label`, `/label?cat=music` and `/label/a/:slug` immediately. The "Share to the feed" button posts a release card to the Commons feed (`.rel-share` in `label.js`, `POST /api/posts`). We lack fan collections, a "buy" wishlist, embeds and a followed-artist feed. |
| 12 | **The `/label/releases` view from the card** | n/a | **I could not verify** | I found no `/label/releases` route in the files I read. The release catalogue is the file `label/releases.json` and the per-artist anchors `/label/a/:slug#rel-<id>`. If a `/label/releases` route exists, it is in `commons/server.mjs`, which I did not read. A reviewer should check before this row is used. |

## Summary count

- **We have:** artist page (1), tracks and playback (3, not self-serve), album price display (4), listening before buying (8), artist page and discography (9), share (11).
- **We do differently:** name-your-price (6), who-made-it labelling and per-artist song-use switches (10), release creation for listings (2), AI-readable scores (3).
- **We lack:** a release form with drafts (2), per-track price and buy (5), download formats, zips and transcoding (7), and a way for a member to attach audio to a listing.

## Three proposed changes, smallest first

**1. Show the price and track count on every discography card (small).**
- *Why:* Bandcamp's grid answers "what is this and what does it cost" at a glance. Ours shows only the title and year.
- *What:* in `artistPage()` and `pagePage()` (`marketpage.mjs`), add one `small` line to the `mk-discocard` markup. It would read `priceShort(a)` (already exists) and `${r.files.length} tracks`. It is the same data `rel()` already prints lower on the page.
- *Size and tier:* about 6 lines in one file, with no new data. Tier 2 if the card is only `marketpage.mjs` and a markup test (compare `commons/test/label-requests.mjs`, which already fetches `/label?cat=music`).

**2. Add a "give what you like" box to label releases, on the existing donation rule (medium).**
- *Why:* name-your-price is Bandcamp's signature, and we already have the rule (`donation`, `DONATION_MIN = 5`) and the box (`listingPage()`'s `mk-give`). Releases are the one place it is missing.
- *What:* for an artist with no coin price, replace "Free to download." with "Free download, or give $5 or more", using the same amount input and the same payments-live check (`checkout.paymentsOpen()`). Until payments open it stays disabled with the `NOT_OPEN` words. The artist can opt in with one flag in the `releases.json` `artists` block, the same place `accepts_coins` lives.
- *Size and tier:* `marketpage.mjs` plus a data flag. Whatever it sends to checkout touches money, so the checkout half is Tier 1 (needs Setu and a second builder). The display half can ship first.
- *Open question for Geoffrey:* should the minimum stay $5, or can a release choose $0 to $1 like Bandcamp?

**3. Offer formats and an album download (larger).**
- *Why:* the real gap is that nobody can take the album home. Today it is one file per track and one format.
- *What, in steps:*
  1. Let a `files[]` entry carry an optional `format` and an optional second file (for example MP3 plus FLAC). Show "Download as MP3 · FLAC" per release.
  2. Add a zip of the album. This needs a new route, which means `commons/server.mjs`, which is Tier 1.
  3. Only then consider transcoding. It needs ffmpeg on the server (`commons/lib/cut/` already has video tooling, which is the place to look).
- *Size and tier:* step 1 is Tier 2. Step 2 is Tier 1 and goes to Setu with a second builder's yes.

**Not proposed here, but the biggest gap.** A member cannot add an album themselves (row 2). Fixing it means upload, storage and review rules for audio. That is a design decision for Geoffrey and the council, not a size-S change.

## What I did not check
- I did not open Bandcamp live.
- I did not read `commons/server.mjs`, so no route here is confirmed there.
- I read only the first part of `label/releases.json`, so I did not see the `artists` block that holds `accepts_coins`. I take its shape from `artistOwners()` and `artists()` in `marketpage.mjs`.
- I did not read `pagePage()` and `songsBlock()` in full. Row 9's description of the label page comes from the part I read.
