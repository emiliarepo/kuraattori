# Kuraattori: design

Finnish-language exhibition discovery and visit tracking. Product spec: `docs/spec.md`. This file records the decisions the spec left open.

## Visual direction

Juliste uses a cobalt exhibition poster above a cream gallery. Photography fills its frame. Headlines, square images and generous margins separate exhibitions. Reserve curves for controls and the orange countdown burst.

### Type and colour

`src/app/fonts.ts` loads Barlow Condensed ExtraBold, Inter and Newsreader through `next/font`. The masthead sets Kuraattori once in tightly tracked Inter Black. The last i has an orange burst for its dot. Set uppercase titles with `text-headline` or `page-title` for the larger page heading. Use italic Newsreader for subtitles, regular Newsreader for reading text and Inter for controls, dates and labels. Keep lining numerals and use tabular figures for counts and dates.

Use tokens from `src/styles/tokens.css`. The masthead, poster and footer keep `--cream` on `--cobalt` in both modes. Use `--ink` on `--orange` for the countdown and urgency badges. Text on page backgrounds uses `--fg`, `--muted` or `--signal`. The gallery follows `prefers-color-scheme`. The token tests check text contrast in both modes.

| Token | Light | Dark |
| --- | --- | --- |
| `--bg` | `#fff8d9` | `#121326` |
| `--fg`, `--rule` | `#2332e8` | `#fff8d9` |
| `--muted` | `#373747` | `#c9cada` |
| `--rule-soft` | `#c3c1cf` | `#424567` |
| `--signal` | `#ab3510` | `#ff8963` |
| `--on-signal` | `#fff8d9` | `#131316` |
| `--surface` | `#f1eaca` | `#222440` |

### Layout and controls

- The page is at most 1600 px wide. The masthead and main content share `--gutter`, 5vw on phones and 3.75vw up to 60 px elsewhere. Only full-width bands and posters cancel that margin.
- Use Tailwind spacing steps 1, 2, 3, 4, 6, 8, 10 and 12. Most pages start with `py-8`. `TabbedPage` keeps 24 px between its heading and tabs and another 24 px before the panel. Keep the first row flush with the panel.
- Use `btn` with `btn-primary` or `btn-secondary`. The main action has a solid fill. Secondary actions have a thin outline. Give controls at least 44 px of height, except in dense desktop filter lists and the region popover.
- Use short state transitions. The landing page reveals features once on scroll. Respect reduced motion. The poster never advances automatically.

## Components

- **Header** links the wordmark to `/`. The region selector stays available at every width. Desktop shows navigation and sign-in or the account menu. Phones keep the fixed bottom tabs. The Helsinki date and import time appear in the footer.
- **LeadStory** shows one exhibition at a time. The server builds up to five localized slides from the queries already used by the page. Signed-in recommendations keep their ranking and reasons. The public fallback uses new and closing exhibitions, then upcoming ones where available. It excludes ended, hidden and visited items. The weekly edition supplies its single lead.
- **Poster titles** come from exhibition data. A spaced dash or a colon can separate headline and subtitle. Otherwise the subtitle can show a category or recommendation reason. Keep the complete title as the accessible heading. Let long words wrap and scale the type to the available column.
- **Poster layout** puts copy and artwork in adjacent 49% and 51% columns. On phones the artwork comes first and the burst overlaps its lower edge. Show days remaining only during a dated run. Use the localized closing message on the last day. A missing end date uses the existing open-ended time label.
- **Poster controls** share one active index. Swipe horizontally, use the arrows with focus inside the poster or select a segment. Hide the pager for a single slide. The image and main action open the same detail page. The heart toggles saved status. A signed-out visitor returns to that exhibition after sign-in.
- **Rail** uses `Section` for its heading and optional link. Show two cards across on phones and four on larger screens. Use horizontal scroll snap, restore the scroll position on return and show circular scroll buttons for fine pointers.
- **ExhibitionCard** puts a square image above the headline and museum. Reserve the reason line across the rail when any item has one. All cards in a rail share a height, a title position and a bottom-aligned TimeBar. Closing cards replace the bar with a DaysNumeral badge over the image. Browse uses 4:3 gallery cards with an italic byline.
- **ExhibitionRow** pairs a thumbnail with the same headline, an italic byline, categories, time and status. Saved lists also show visits, notes and ratings.
- **StatusHeart** sits outside the exhibition link. A filled heart means Kiinnostaa. A check marks a visit and disables the toggle. Signed-in changes update optimistically and refresh other copies of the exhibition.
- **TimeBar** shows progress as a thin line with dates and remaining time in text. The last 14 days use `--signal`. An open-ended run omits the progress value and keeps the same space on cards.
- **Pending navigation** dims the page and marks it busy. Controls show the localized update message until navigation finishes.
- **Landing** opens with the same masthead and poster as the feed, then more exhibitions, browse and sign-in actions, and the feature demonstrations. It uses the two existing new and closing queries with the active regions.
- **RegionSelector** opens a bottom sheet on phones and a desktop popover. It stores the choice on the account or in a cookie for anonymous visitors and filters both home and browse.
- **StatusActions** offers Kiinnostaa, Käyty and Piilota as separate round-ended buttons. Pressing the selected action clears it. Käyty exposes dates, visit notes and rating controls.
- **Museokortti** marks only ineligible exhibitions. Show its browse filter only when there is an exception.
- **CategoryList** separates names with a middle dot. Only link them outside a parent link.
- **ImageFallback** tries each source in order, then displays the title on `--surface` within the same frame.
- **Forms** use kicker labels, soft rules and visible focus outlines. The period links on browse preserve search, city, museum and category filters and return to the first page.

- **Stamp** (`Stamp`, Museopassi): an inline SVG postage stamp, 100×125 viewBox, no images. The paper (`--stamp-paper`) is cut by an SVG mask of punched circles (r 2.6, about every 7.5 units, corners included) along all four edges. 8 units in: a 1.4 frame and a 0.5 inner frame in the museum's ink, and an ink band at the bottom with the city in white Inter small caps. On the paper: the year of the first visit top right (Inter, tabular) and the museum label in Newsreader italic (`stampLabel()`: the proper name after a generic word, "Nykytaiteen museo Kiasma" → "Kiasma", else the name without generic words, keeping one that follows a genitive so "Kuurojen museo" doesn't read cut off; never initials, a lone letter or a dangling "ja"; `LABEL_OVERRIDES` covers the names the rules get wrong). Two sizes only: 13 units for a label that fits on one line, otherwise 10.5 units on two or three balanced lines, measured with the font's real glyph widths; a compound too long for a line breaks before its last part ("Lastentarha-/museo"). Empty stamps use the same sizes and the same 3/4/6-column grid as stamps, so labels stay readable. Ink is one of five `--stamp-*` colours (rust, green, blue, ochre, plum), each AA on the paper, picked by a hash of the museum id; the same hash tilts the stamp ±2° and the postmark ±18°. The postmark is a double ring with "KURAATTORI" on the arc, the visit date with a Roman month ("27.IX.2026") and three wavy cancellation lines, overprinted at the lower right in `--stamp-postmark` at 62 %. Stamps and postmark keep their light colours in dark mode: they are printed objects on a darker album page (`--surface`), and a light `--fg` postmark would vanish on the white paper. Unvisited museums are `EmptyStamp`: a dashed `--muted` outline with the label. The share PNG draws the same stamp with satori; there "KURAATTORI" sits straight above the date, because satori can't set text on a path. Satori can't read CSS variables either, so the stamp colours are mirrored in `src/domain/passport.ts` (a test keeps them equal to `tokens.css`) and the PNG uses the light-mode page colours.

## Navigation and screens

The five destinations are **Koti · Selaa · Matkalla · Omat · Asetukset**. Koti opens `/feed`. Omat shows a count on desktop and a dot on mobile for interested exhibitions ending within seven days. The accessible name includes the count. Routes and identifiers stay in English. Slugs follow Finnish titles.

| Route | Content |
| --- | --- |
| `/`, `/feed` | Anonymous visitors see Landing at the root. Signed-in visitors get HomeFeed there. The feed is public at `/feed`. It includes the poster, closing exhibitions, nearby and edition links, then personal picks and followed museums when available, new exhibitions and upcoming exhibitions. |
| `/exhibitions` | Browse shows a gallery, period shortcuts, URL filters and pagination. The detailed filters open in a mobile sheet or desktop sidebar. |
| `/exhibitions/[slug]` | The breadcrumb precedes the artwork and description on the left and the title, venue, TimeBar, actions and details on the right. Mobile puts the image first and the description after the details. |
| `/museums`, `/museums/[slug]` | Museum list and museum page with its exhibitions (current, upcoming, past). |
| `/my`                         | Tabs (`/my/interested`, `/my/visited`, `/my/passport`, `/my/year`, `/my/hidden`): Kiinnostavat, Käydyt (history, including ended ones), Museopassi, Vuosi (the year in review, `/my/year/[yyyy]`), Piilotetut. Museopassi: "38 / 249 museota" with per-region counts, then a section per region (`groupRegions()`) with a Stamp for every museum that has a Käyty exhibition (dated by the first visit there), and the rest collapsed under "Vielä leimaamatta". "Jaa passi" shares like the web games: one tap opens the native share sheet with a 1080×1080 PNG from `/my/passport/share.png` (wordmark, a large count, the stamp grid of up to 60 stamps, the site host; light mode, no user name) and a short text from `passportShareText()`: `Museopassi 2026 🏛️ 38/249 museota`, then the three regions with the most stamps as five-cell bars (`Pääkaupunkiseutu ▰▰▱▱▱ · …`), with the site URL. The PNG is fetched when the page loads, because Safari only allows `navigator.share` inside the tap. If the tap comes before the image is ready, the disabled button reads "Valmistellaan…" until it is. Without file sharing it shares the text and URL; without Web Share it copies them, downloads the image and shows "Kopioitu". `/my/interested` also has a compact calendar line under the tabs: a link to `/settings/calendar`, or, once a feed exists, a direct "Lisää kalenteriin" webcal link plus "Asetukset". |
| `/trip`, `/trip/day`          | Matkalla, with sub-tabs in the `/my` style. Saved trips (signed in) sit above the tabs. _Matka_ (`/trip?place&from&to`): what is open at a place during a date range, "Suunnittele museopäivä" (a city and a day of the trip) and "Tallenna matka". _Museopäivä_ (`/trip/day?city&date&ids&start`, keeping the trip's `place/from/to`): candidates are the user's Kiinnostaa exhibitions open that day in the city, plus a "Lisää" list of the rest; choosing 2–6 gives a numbered itinerary. The museum page links here for its city and today. |
| `/nearby`                     | Avoinna nyt lähelläsi, reached next to the edition link after the closing rail. Asks for the browser location only after a tap (the banner, or "Käytä sijaintiani" on a direct load), rounds it to 3 decimals and sends it in a POST body; `?city=` falls back to a city centre (mean of its museums). Lists museums open now in Helsinki time within 2/5/10 km (`?km=`), nearest first: distance and walking minutes (5 km/h straight line), "Avoinna klo 18 asti" (rust with "Sulkeutuu pian" in the last 45 minutes), two current exhibitions plus "+N", map link. Empty state names what opens next. Served from the KV museum list and exhibition pool; open-now is computed in the browser (`src/domain/nearby.ts`). |
| `/settings`                   | Asetukset. Redirects to `/settings/interests`; the old `/profile/*` paths redirect here permanently, and `/profile/year/*` to `/my/year/*`. Tabs (`/settings/interests`, `/settings/regions`, `/settings/calendar`, `/settings/account`): Kiinnostukset (category weight rows, selected ones first; the weight buttons never wrap, the category name wraps instead), Alueet (`groupRegions()`), Kalenteri (the feed from ticket 16), Tili (name/email, sign out). Each change saves automatically with a "Tallennettu" confirmation. `/welcome` is onboarding after first login, skippable, reusing the same interest and region components. |
| `/sign-in`                    | Google sign-in. |

## Data and domain decisions

- **Dates** are stored as ISO `YYYY-MM-DD` strings. "Today" is computed in `Europe/Helsinki`. An exhibition is **current** if `start ≤ today ≤ end` (or no end), **upcoming** if `start > today`, **ended** if `end < today`.
- **Urgency** (0–100) comes from days remaining: >60→0, 31–60→10, 15–30→25, 7–14→50, 2–6→75, 1→90, 0→100. Ended or no end date → 0.
- **Relevance:** +40 for the first matching interest category, +15 per additional match (capped at +70 total for categories), +20 for a preferred region, +15 for a followed museum, +10 if first seen within 14 days. Every point carries a reason string for the "why" label.
- **Learned from ratings:** on the user's own Sinulle (rail and lead pick), their 👍/👎 on visited exhibitions add a learned affinity per category and per museum. Each rating counts ±1, halving every 365 days since the visit. For a candidate, the net of its categories gives up to 8 points and the net at its museum up to 6, each as `max * (1 - e^(-net / 3))`, with the sum capped at ±12. One 👍 is worth about 4 points, so the signal reorders close candidates but stays below a followed museum (15), a region (20) and one Kiinnostaa category (40). It never makes an exhibition eligible, so "Ei kiinnosta" keeps excluding. A positive contribution shows "Pidit samankaltaisista", or "Pidit kohteesta <museo>" when the museum part is larger; 👎 lowers the score without a label. The ratings come from one query on the `(user_id, status)` index joined to categories, and each rated exhibition's age from its latest visit; nothing of it goes through KV. Logic: `src/domain/learned-affinity.ts` and `src/domain/relevance.ts`.
- **Sinulle ranking:** `relevance + min(urgency, 100) * 0.15`. Only exhibitions with relevance > 0 **and** at least one category match are eligible when the user has interests. If they have none, eligibility falls back to region matches. Hidden and visited exhibitions are excluded. This keeps urgency a tiebreaker: at most +15 points.
- **User state** is a single `status` enum: `interested | visited | hidden`, or no row at all, with the 👍/👎 rating on the same row. Setting a status replaces the previous one; clearing deletes the row. `setStatus` takes the status to set and the one the page showed: a repeated request changes nothing, and a page that shows an older status gets a conflict instead of overwriting it.
- **Visits** are their own rows (`user_exhibition_visit`): one per user, exhibition and Helsinki day, each with its own private note of up to 500 characters. They exist only while the status is visited. Marking Käyty records today; the detail page adds, edits and removes days but never removes the last one; leaving Käyty deletes them all in the same batch, after a confirm when that loses a note or more than one visit. Adding a day that already exists with the same note counts as done (a retry), with a different note as a conflict. Käydyt sorts by the latest visit (newest first) or the first (oldest first); rows show the latest date, "· N käyntiä" above one, and the most recent note. The year in review, Museokortti savings and the companion history count every visit day; the Museopassi stamp takes the first.
- **Regions:** product regions map from the city (municipality). `Pääkaupunkiseutu` = Helsinki, Espoo, Vantaa, Kauniainen. `Tampere` = Tampere. `Turku` = Turku. Every other place maps to its maakunta name from museot.fi (`maakunta_id`). The mapping lives in `src/domain/regions.ts`.
- **i18n:** Finnish, English and Swedish. `src/i18n/fi.ts` is the source of the string shape; `en.ts` and `sv.ts` must match it (`satisfies Messages`). Server code gets strings from `getI18n()` (`src/i18n/server.ts`), client code from `useI18n()`. Formatting goes through `Intl` with `fi-FI`, `en-FI` or `sv-FI`. The locale is the signed-in user's `users.locale`, then the `kuraattori_locale` cookie, then `fi`; never `Accept-Language`. URLs carry no locale and the sitemap stays Finnish.
- **Imported content fallback:** each imported field (exhibition title and description, museum name, category name) falls back to Finnish on its own through `localized()` in `src/domain/localized.ts`; empty or whitespace-only counts as missing and Swedish never falls back to English. The Finnish stand-in carries `lang="fi"`. Cities, regions, opening-hour notes, admission text and the legal pages stay Finnish.
- **LanguageSelector:** "Kieli / Language / Språk" radios (Suomi, English, Svenska) in the Forms style on `/settings/account` and in the sign-in page footer. Follows the Pending state rules.

## Museum day planner

- **Order:** nearest neighbour from the first chosen stop, then 2-opt with that stop fixed, on haversine distances (`src/domain/day-plan.ts`). "Aloita tästä" moves a stop first. Stops without coordinates go last, marked "sijainti ei tiedossa".
- **Legs:** straight line at 5 km/h, rounded to whole minutes (at least 1). No routing API; the page says the times are straight-line.
- **Visits:** 90 minutes each, back to back from the start time (default 11:00, in the URL as `start`). "Lisää kalenteriin" downloads `/api/trip/day?…` with one timed event per stop in Helsinki time.
- **Route link:** Apple Maps (`maps.apple.com/directions`) on Apple devices, Google Maps (`/maps/dir/?api=1`) elsewhere, walking, with the stops as waypoints in order. Coordinates when known, otherwise name and address.
- **Saved trips** (`saved_trip`): one row per user, place and date range, holding the day plans as JSON (one per city and date; saving again replaces it) and the union of their exhibitions. Included in the data export and account deletion.

## Closing-soon notifications

- Web Push, opt-in from Asetukset → Kalenteri, never prompted on load. A nightly step after the import (`pnpm push:closing`) sends one notification per user and day for Kiinnostaa exhibitions with 1–7 days left that haven't been notified before (`push_sent`). Several are bundled into one that links to `/my/interested`. The VAPID private key lives only in the `VAPID_PRIVATE_KEY` GitHub secret, and subscriptions answering 404/410 are deleted.

## Import

- Runs as a Node script (`pnpm import:museot`) on a GitHub Actions schedule (daily, 04:00 Helsinki time). It writes to D1 locally through wrangler's platform proxy and remotely through the D1 HTTP API. Not a Workers cron: the free plan's 10 ms CPU limit per run makes one impractical.
- Adapter: `MuseotFiAdapter implements ExhibitionSourceAdapter`. It fetches:
  1. `nayttelykalenteri/index.php?kaikki=1`, the full list (id, title, excerpt, museum, city, dates, image).
  2. Per theme `topic_N=1` (the IDs and labels come from the checkbox list on page 1, not hardcoded), for category membership.
  3. Per `maakunta_id` (the options on page 1), for each museum's region.
  4. The detail page (`nayttely_id=N`) only for new exhibitions or ones whose listing hash changed. This adds the full description, `museo_id`, Museum Card status (entrance image "Sisäänpääsy Museokortilla") and the text languages. Rate-limited to about 2 requests per second.
  5. The English and Swedish listings (`/exhibitions/`, `/utstallningar/`, `kaikki=1`), which carry translated titles, museum names and topic names. The translated detail page is fetched only when that listing row shows translated text and its `translation_hash` changed. Text that repeats the Finnish is stored as missing.
- The `museokortti=1` listing filter returns the full list, so card status comes from detail pages (`div.sisaanpaasy_museokortilla`). A 52-exhibition sample on 27.9.2026 was 100% eligible: museot.fi is run by Museoliitto, which also runs Museokortti. Keep parsing it anyway for future sources.
- Upsert keyed by (`source`, `source_id`). Every run touches `last_seen_at`; a record isn't deleted when it goes missing. Each run is recorded in `import_runs` with its counts. If one record fails validation, it's counted in `items_failed` and the rest are still imported. If the whole fetch fails, the run is marked failed and nothing is touched.
- **Coordinates:** museum pages usually carry coordinates. For a museum with an address and none, the import script (never a request) asks OpenStreetMap Nominatim, following its usage policy: at most 1 request per second, the bot's User-Agent, results stored in `museums.latitude/longitude`. The attempted address is stored in `geocodedAddress`, so a miss is only retried when the address changes. Attribution is on `/privacy` and under the itinerary.
- Fixtures in `fixtures/museot/` (snapshot of 27.9.2026) back the parser tests.
