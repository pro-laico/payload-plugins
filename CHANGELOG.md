# Changelog

All notable changes to this monorepo are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). All `@pro-laico/*`
packages share one lockstep version.

## [Unreleased]

## [0.9.2] - 2026-12-22

A fix for `objectPosition`, new in 0.9.1.

### Fixed

- **payload-images: `objectPosition` pushed a `contain` image off-centre.** `<ResponsiveImage>`
  applied the focal point under every fit, so a letterboxed logo whose focal point isn't the
  middle sat to one side of its box. It is now applied only under a fit the browser crops
  (`cover`, `outside`), and the read returns `null` for `contain`, `inside` and `fill`.

## [0.9.1] - 2026-12-22

payload-images serves the shape you asked for. A crop keeps its ratio at every size, the `srcset`
stops at what the endpoint can make, and built URLs follow your configured defaults. The
render-ready doc also carries the focal point for a `fill` box.

### Added

- **payload-images: `objectPosition` on the render-ready doc.** A CSS `object-position` that puts
  the focal point where it sits in the served image, worked out for the ratio the read declared.
  `<ResponsiveImage>` applies it from the doc spread, so a `fill` box keeps the subject in view
  with nothing to wire up. Run `generate:types` again to pick up the field.
- **payload-images: `variantVersion` in `RESPONSIVE_IMAGE_SELECT`**, so a preset URL can be built
  from an `imageFor` doc without a second read.
- **payload-images: `.blur(false)`** on the `imageFor` chain, and `blur: false` in its seed
  argument, opt a read out of the placeholder. Only a hand-written `context` could before.
- **payload-images: `maxDimension` on the plugin marker** (`readImagesMarker(config).maxDimension`).

### Changed

- **payload-images: a requested height keeps its ratio.** The endpoint used to snap width and
  height to the grid independently, which bent small crops into other shapes (`64×79` came back
  `64×64`, `640×480` came back `640×500`). Only the width snaps now; the height follows it at the
  requested ratio.
  - Variants cached under the old heights are no longer requested, so images re-warm. The old
    ones still count toward `variantLimit` until purged; purge an image's variants if it sits
    near its cap.
  - The number of shapes per image is now bounded by `variantLimit` rather than the height grid.
- **payload-images: built URLs carry only what the read declared.** `q` and `fmt` are left off
  unless the render sets them, and the endpoint applies `transform.defaultQuality` /
  `defaultFormat`. They used to be written as `q=90&fmt=auto` whatever the config said, so an
  app with its own default quality requested variants its prewarm never made. Default-render
  URLs change once, so a CDN re-fetches them.
- **payload-images: no paintable placeholder behind transparency, at any tier.** An image with
  alpha (or an SVG) already skipped the default `sm` placeholder; an explicit tier now gets `null`
  too. `blur.format: 'hash'` is still answered.
- **payload-images: `<ResponsiveImage>` always renders `alt`.** A missing or empty alt becomes
  `alt=""` instead of dropping the attribute, so a screen reader skips a decorative image rather
  than reading out its URL.
- **examples: the sandboxes spread the doc into `<ResponsiveImage>`,** and images-sandbox's
  `/responsive` page prints the `srcset` the `<img>` actually carries.

### Fixed

- **payload-images: `srcset` offered rungs past `transform.maxDimension`.** The top rung was the
  source width up to 4096 whatever the limit, so its `w` descriptor claimed more pixels than the
  endpoint returned. Rungs now stop at the limit, on whichever side reaches it first.
- **payload-images: an over-limit width + height came back a different shape.** Each side was
  clamped on its own (`2560×3200` became `2560×2560`); both now scale together.
- **payload-images: a small request could get a full-size stand-in.** The stand-in lookup took
  the 24 widest variants of an image, so one with many variants never offered a small one. It
  now looks outward from the requested width.
- **payload-images: learned prewarm profiles rebuilt heights from a rounded ratio**, which could
  land a pixel off the height a real request asks for.

## [0.9.0] - 2026-12-16

payload-seed stops wiping the database on every run. A seed is now an update by default: it
creates what is new, updates what changed, and skips everything else, so the hundreds of images
you already uploaded are not uploaded again. It also seeds localized fields.

### Added

- **payload-seed: `update` mode.** A run compares each record with what it seeded last time and
  writes only the difference; an unchanged record costs no upload and no database write.
  - Changed data is written in place, field by field: the doc keeps its id, and the fields the
    seed didn't change keep what they hold (an admin edit, a value a hook worked out).
  - A changed source file replaces its doc with a new one made from the new file, and re-points
    every doc and global that references it. A file that was only touched (same bytes) is ignored.
  - A record you remove has its doc deleted. A field, a group's child, or a locale you remove is
    emptied. A renamed `_key` is a delete and a create.
  - A seeded doc you deleted in the admin is recreated with its references re-pointed.
  - A run that fails half-way is picked up by the next one, and a second run started while one
    is in flight waits for it.
  - Docs the seed never created are never touched.
- **payload-seed: `reset` mode** is the previous behaviour, now opt-in: `options.mode: 'reset'`,
  `payload seed --mode reset`, `POST /api/seed?mode=reset`, `seed({ mode: 'reset' })`, or the new
  **"Reset and reseed"** button in the admin.
- **payload-seed: the `t()` token for localized fields.** `title: t({ en: 'Hello', es: 'Hola' })`
  gives a `localized: true` field one value per locale, at any depth (groups, array rows, blocks).
  A locale you leave out falls back as your config says. A required localized field gets the
  default locale's value in the other locales a record writes, since Payload validates each
  locale on its own. Exported alongside `isLocalized`, `Localized` and `SeedLocale`.
- **payload-seed: `t()` mistakes are type errors.** `generate:types` now records the default
  locale and each seeded collection's and global's localized fields in the `SeedRegistry`, so the
  editor flags a `t()` on a field that isn't localized, one nested in another, an unknown locale
  code, a value of the wrong type, and a required field's `t()` without the default locale. Run
  `generate:types` again to switch the checks on. A misplaced `t()`, an unknown locale and a
  missing default locale are also validation errors before anything is written, for a types file
  that is out of date.
- **payload-seed: `SeedResult` reports what a run did** — `mode`, `updated`, `unchanged`,
  `deleted`, and `changed: { collections, globals }` (what was actually written). The CLI log and
  the admin toast print the counts.
- **payload-seed: `SeedMode` and `SeedOptions` types, and `stateSlug` on the marker**
  `readSeedMarker` returns.

### Changed

- **BREAKING — payload-seed: the default mode is `update`, not a wipe.** `payload seed`,
  `POST /api/seed`, the **"Seed your database"** button and `seed()` no longer clear the seeded
  collections. Pass `reset` where you relied on that — a test that wants a known starting state,
  a build that reseeds from scratch.
- **BREAKING — payload-seed registers a hidden `seed-state` collection** to track what it seeded.
  Payload pushes the schema in development; on Postgres or SQLite with migrations, generate and
  run one. `seed()` against a config without `seedPlugin()` can only run `mode: 'reset'`.
- **payload-seed: the first `update` on a database an older version seeded is refused.** That
  database has docs but no tracking, so `update` can't tell which are the seed's and stops with a
  `400` naming the collections instead of creating duplicates. Run `reset` once.
- **payload-seed: a `reset` empties the fields a seeded global no longer sets.** A global is never
  cleared, so a field removed from its seed used to keep its old value.
- **payload-revalidate, payload-images: the after-seed flush follows `result.changed`.** A seed
  run that wrote nothing busts nothing; one that changed two collections busts those two.
- **payload-dev-tools: the seed card has two actions.** "Seed changes" runs an update; "Reset and
  reseed" keeps the click-again confirm and wipes first.
- **examples: `prebuild` seeds with `--mode reset`,** so a build still starts from the same
  content. `pnpm seed` runs the default update. seed-sandbox gains two locales and translated
  seed data.

### Fixed

- **payload-seed: a record with two fields pointing at the same doc in a reference cycle seeds
  again.** Breaking the cycle deferred one field but dropped the dependency for both, so the
  other one could be written before its target existed (`unresolved ref`).
- **payload-fonts: an optimized font whose original was deleted is cleaned up.** On SQL the
  relation is nulled when the original goes, and the stale optimized file was then never removed
  when its typeface was next saved.

## [0.8.8] - 2026-12-14

### Fixed

- **payload-icons: a page that renders an unknown icon name prerenders again under Cache
  Components.** `<Icon>` records a missing name during render, and its throttle read
  `Date.now()`, which Next 16 rejects in a prerender ("encountered the unstable value
  `Date.now()`"). It now reads `performance.now()`, which Next allows. Known icon names were
  never affected, and `ICON_USAGE_TRACKING=false` worked around it.

## [0.8.7] - 2026-12-10

Every package's public API now shows a short explanation and a usage example on hover.

## [0.8.6] - 2026-12-09

Cache Components apps now build on MongoDB. A bare render-time read through the MongoDB driver
touches the clock before its first IO, which Next rejects during a prerender — a local SQLite
file never showed it. payload-images gains a cached getter that invalidates itself,
and `<PreviewFonts>` declares itself request-time.

### Added

- **payload-images: `createCachedImageFor`, from the new `@pro-laico/payload-images/cache`
  entry.** The same `imageFor(id)…fetch()` chain as `createImageFor`, with the read inside a
  `'use cache'` scope — one entry per image and declared render, so `fetch()` can be awaited
  straight from a Server Component and the page still prerenders. Entries are tagged
  `payload-images` and `payload-images:<slug>:<id>` (exported as `IMAGES_REVALIDATE_TAG` /
  `imageRevalidateTag`), and the plugin busts them itself: saving or deleting an image expires
  its tag, and a payload-seed run that touched the images collection flushes them all once.
  Writes carrying `context.disableRevalidate` skip the per-image bust. Needs Next.js 16 with
  `cacheComponents: true`; `createImageFor` is unchanged.
- **examples: every example runs on MongoDB when `DATABASE_URI` is a `mongodb://` URL.** SQLite
  stays the default, and is what CI and the tests run on.

### Changed

- **payload-fonts: `<PreviewFonts>` awaits Next's `connection()` before reading the database.**
  It was always meant to be a per-request read; now it says so, which is what lets a Cache
  Components page prerender around it. It must sit inside `<Suspense>` (as the docs already
  showed) and can't be rendered inside a `'use cache'` scope. Without `cacheComponents` it now
  opts its route into dynamic rendering instead of being frozen at build.
- **payload-icons docs: the stored file is the original upload, and the docs now say so.** They
  claimed every upload was sanitized before storage; only `svgString` — what the site renders —
  is. The original is kept on purpose, so the source artwork stays retrievable from the CMS.
- **examples: images-sandbox and service-co fetch through `createCachedImageFor`.** service-co's
  hand-rolled cached image read, its `ImageFor` / `ImageCompare` components, and the
  `/dev/compare` page are gone.

### Fixed

- **payload-fonts: saving a font from a running Next server no longer skips optimization under
  pnpm's isolated linker** (`Cannot find package 'subset-font'`). This revises the 0.8.4 change
  that put `turbopackIgnore`/`webpackIgnore` on the `fontkit` and `subset-font` imports: an
  ignored import resolves from the app's `.next` output, where a dependency of the plugin is only
  reachable in a hoisted install, so under pnpm the font saved with no optimized files. The
  ignored import is still tried first, and a plain import — linked through the app's
  `serverExternalPackages` — now takes over when it can't resolve. CLI seeds were never
  affected. A package the server can't resolve is now also reported as what it is — the loud
  "subsetter failed to LOAD" error — instead of only "the file may be corrupt". fonts-sandbox
  gains a test that boots a real Next server and saves fonts through it, which is the only place
  this shows up.

## [0.8.5] - 2026-08-14

### Changed

- **payload-revalidate: the dev anti-pattern advisories no longer print to the console by
  default.** They fired once per cache-entry materialization and flooded dev logs; the
  `/dev/revalidate` map still surfaces them all, and `options: { advisories: true }` turns the
  console output back on. Hard failures (untagged entries, dropped tags, missing marker) still
  always log.

## [0.8.4] - 2026-08-12

A CLI seed now starts clean, runs quiet, and exits clean: the Mongo transaction warnings during
clearing, the torn prewarm writes at exit, the flaky lost font weight on Vercel Blob, and the
confusing end-of-seed revalidation notice are all gone. No API changes.

### Changed

- **payload-seed: clearing now also clears queued Payload Jobs.** Jobs queued before a reseed
  reference just-deleted docs; jobs enqueued by the seeding itself survive.
- **payload-revalidate: a seed's end-of-run flush no longer prints the "no Next request scope"
  no-op notice.** A CLI seed has no cache to bust, so the no-op is expected; hook-driven busts
  still warn.

### Fixed

- **payload-images: bulk-deleting sources no longer aborts the variant purge with Mongo
  transaction errors.** The purge runs non-transactionally now — variants are a disposable
  cache, so a rolled-back source delete just regenerates them.
- **payload-fonts: bulk-deleting typefaces no longer aborts the originals/optimized cascade the
  same way** (`Could not delete font original`).
- **payload-images: CLI seeds and scripts exit cleanly instead of tearing prewarm writes
  mid-persist** (`MongoClientClosedError`). Outside a request scope the post-upload kick now
  leaves jobs queued for the next long-lived process instead of racing the exit.
- **payload-fonts: a freshly uploaded original on Vercel Blob no longer loses its weight to
  propagation delay.** The read-back retries fresh originals for over a minute with cache-busted
  reads; local-disk collections still fail fast.
- **payload-fonts: `fontkit`/`subset-font` dynamic imports now carry
  `turbopackIgnore`/`webpackIgnore`**, so a bundler can't rewrite their wasm paths and silently
  break subsetting.
- **payload-images: the alpha/SVG placeholder skip survives narrow `select`s** — `hasAlpha` and
  `mimeType` are force-selected.
- **payload-icons: pages that render icons no longer inherit Next's default 15-minute cache
  lifetime.** The icon-set read pins `cacheLife('max')`; invalidation stays tag-driven.

## [0.8.3] - 2026-08-12

### Fixed

- **payload-images: the implicit `sm` placeholder no longer paints behind transparent images.**
  Alpha/SVG docs (logos, cut-out PNGs) never cover their placeholder, so the 0.8.2 default showed
  a blur wash through them forever; they now skip the implicit default while explicit
  `context.blur` requests are still honored.

## [0.8.2] - 2026-08-12

Prewarming now tends itself, and every image read gets a blur placeholder by default. One breaking
change: the manual Prewarm button is gone — most installs migrate by doing nothing. (Replaces
`v0.8.0`/`v0.8.1`, whose publish runs failed before reaching npm.)

### Changed

- **payload-images: the `placeholder` virtual defaults to the `sm` tier instead of `null`.** An
  explicit `context.blur` / `X-Blurhash` still picks its own tier; `context: { blur: false }` opts
  a read out.

### Removed

- **BREAKING (payload-images): the admin Prewarm button and `POST /api/img/prewarm/:id` are gone**
  — prewarming runs itself, so most installs migrate by doing nothing. **Migrate by** using
  `payload images:prewarm` or the `/api/payload-jobs/run?queue=images-prewarm` cron if you called
  the endpoint directly.

### Fixed

- **payload-images: a dead prewarm runner can no longer report as running forever** — runs
  heartbeat their job, and stale jobs sweep back to runnable after 5 minutes.
- **payload-images: the panel's Ratio column is now filled for generated variants**, not just
  declared presets.
- **payload-revalidate: the `cacheIds` carrying-content warning no longer fires on fields covered
  by the read's declared list scope** (sitemap-style projections such as `slug` or `updatedAt`).

## [0.7.1] - 2026-08-06

### Fixed

- **payload-images: prewarm now runs itself on serverless — Vercel installs need zero wiring.**
  The `autoRun` cron is in-process and never fires on serverless, so enqueued prewarm jobs piled
  up forever. The same knob now also kicks the queue after every upload (via `after()`, once the
  30s coalesce window passes) and drains up to 5 jobs per minute off image traffic. Runs pull one
  job at a time and stop at 290s — under Vercel's 300s ceiling — and jobs stuck `processing` for
  15+ minutes (a dead runner) are swept back to runnable. `autoRun: false` still disables all of
  it.
- **payload-images: degenerate auto-focals are discarded instead of parking the hotspot in a
  corner.** Sharp's attention analysis pins uniform or gradient images to an edge; those points
  are now trusted only 5–95% inside the frame, otherwise the focal stays at Payload's 50/50
  default. Already-saved focals keep their value — drag once or re-upload to correct.

## [0.7.0] - 2026-08-04

Prewarming grows up. One `strategy` option now declares both what a prewarm run warms and when it
runs — and by default it actually runs, on a plugin-owned queue behind a 5-minute cron, so a
zero-config install warms images with no wiring at all. The admin Presets & variants panel gains a
width-axis tick line plotting every cached render, and the docs teach the same model with an
interactive calculator. Three breaking changes in `payload-images` — the `prewarm` reshape, the
50px-grid default `pixelStep`, and the `2xl` / `3xl` placeholder tier renames — each with a
one-step migration below.

### Added

- **payload-images: prewarm strategies — one option now declares what a prewarm run warms and when
  it runs.** `options.prewarm.strategy` takes `'default'` or an inline config: `widths` picks the
  width axis (`'srcset'` for exactly what `srcset` emits, `{ every: n }` for every Nth reachable
  width — the snap grid unioned with the ladder, sampled from the top so the largest rung always
  survives — or an explicit list), `builtIns` / `learned` / `seeds` pick the render sources, and
  `onUpload` / `autoRun` / `queue` govern execution. `onUpload: false` is a batch-only mode: nothing
  enqueues on save, while the admin button, `images:prewarm` CLI, and cron paths keep working. A plan
  that hits `maxVariantsPerImage` now reports `truncated` on the status endpoint and admin panel,
  and a unit that doesn't fit the remaining budget spreads its widths evenly across its range (half
  the budget warms every other width) instead of losing its large end. New exports:
  `PrewarmStrategy`, `PrewarmStrategyConfig`, `PrewarmWidths`, `ResolvedPrewarmStrategy`.
- **payload-images: the admin Presets & variants panel opens with a width-axis tick line.** Every
  cached render is plotted on the 0→`maxDimension` axis — violet for preset-backed variants, green
  for generated ones, amber for renders the prewarm plan will generate — over gray hairlines for
  every width the endpoint could store, with everything beyond the source width shaded. Renders
  sharing a stored width stack, and hovering a position lists each render's dimensions, fit,
  quality, and format. The paginated list below is unchanged.

### Changed

- **BREAKING (payload-images): the micro-webp placeholder tiers are renamed `xxl` → `2xl` and
  `x3` → `3xl`,** so the ladder reads `xs sm md lg xl 2xl 3xl` throughout. The stored fields follow:
  `placeholderXxl` / `placeholderX3` become `placeholder2xl` / `placeholder3xl`. **Migrate by**
  renaming the tier in any read that asks for one (`blur: { quality: '2xl' }`, `?q=3xl`,
  `X-Blurhash`), then running `payload images:backfill` to populate the new fields. An unrecognised
  tier isn't an error — it falls back to the default blurhash — so a missed rename shows a coarser
  placeholder rather than breaking a page. Blurhash tiers and the `sm` default are unchanged, so
  reads that never named a webp tier need nothing.
- **BREAKING (payload-images): `options.prewarm` is reshaped around the strategy** — `seeds`,
  `autoRun`, and `queue` move inside it, and `maxVariantsPerImage` defaults to `32` (the default
  strategy with AVIF already filled the old `24`, starving learned profiles). Zero-config installs
  need nothing: no schema change, behavior only improves. **Migrate by** moving the three fields
  under `strategy`: `prewarm: { seeds, autoRun, queue }` → `prewarm: { strategy: { seeds, autoRun,
  queue } }`.
- **BREAKING (payload-images): prewarm runs by default.** The strategy now wires a 5-minute
  `autoRun` cron (`strategy.autoRunLimit: 50` jobs — one image each — per firing, up to 10 images
  a minute) onto a **plugin-owned `images-prewarm` queue** (was `'default'`), so enqueued jobs
  actually execute in any long-lived process with zero wiring — and the cron and the admin Run-now
  kick can never run the app's own jobs. In-process crons still never fire reliably on serverless:
  schedule `/api/payload-jobs/run?queue=images-prewarm` externally there. **Migrate by** doing
  nothing to accept the runner, `strategy: { autoRun: false }` to restore enqueue-only, and
  re-pointing any runner you aimed at the `default` queue for prewarm at `images-prewarm`.
- **BREAKING (payload-images): the default `pixelStep` is now the 50px grid, not the breakpoint
  ladder.** `srcset` steps every 50px up to the source width (fine-grained width selection; larger
  srcset strings on wide originals), and freeform snaps lose the ladder-rung preference — a URL
  that snapped to a rung (e.g. `h=630` → the ladder's `640`) now takes the nearest grid value
  (`650`), so previously cached rung variants regenerate at grid widths on next request.
  **Migrate by** doing nothing to keep the new default, or pin the old behavior with
  `options: { pixelStep: [640, 750, 828, 1080, 1200, 1920, 2048, 3840] }`.
- **payload-images: the default prewarm warms declared crops, not the upload's native ratio.**
  Pages serve the crops their reads declare, so warming natural-ratio renders mostly heated
  variants nobody requests (the old cold-start list warmed a fixed `320/640/1024/1600` set that
  almost never matched a served width). The default is now a square seed —
  `seeds: [{ aspectRatio: '1:1', quality: 80 }]`, replaced entirely by any seeds you declare — at
  widths derived from `pixelStep`: an every-5th-width skeleton (~every 250px, capped by each
  source's width) on the numeric-grid default, the exact `srcset` ladder for an array. The same
  derived widths back seeds and learned profiles that arrive without observed widths.
- **payload-fonts: a typeface's preferred family is now optional.** It was required, which forced a
  decision at upload time about which slot a typeface was for. Font Set slots no longer filter on it
  either — every slot offers every typeface, since filtering would have made a typeface that declared
  no family unpickable everywhere. The preference now shows in the option text instead (`Inter
  (Sans)`), so it guides the choice without gating it.

### Fixed

- **payload-images: preset↔variant matching in the admin panel works again.** The preset-status
  endpoint replayed cache keys without the source's `filesize` — which is part of the key — so
  every lookup missed and the panel never linked a preset to its cached variant (no `· #id`, and
  preset-backed variants showed as duplicate rows in the list). Surfaced by the new tick line's
  cacheKey-based classification.
- **payload-images: the built-in `src` warm now targets the render `src` actually serves.** The warm
  unit carried the natural aspect ratio, which derived an `h` — but a `src` URL with no declared
  ratio emits no `h`, and `h` is part of the cache key. The default render was therefore never a
  warm hit; it now is, and the srcset ladder unit covers the with-`h` keys browsers resolve from
  `srcset`.
- **payload-mux: a slow encode no longer costs a video its playback URL.** Mux assigns a playback id
  when it creates the asset, seconds before encoding finishes — but the upload hook discarded that
  metadata unless the asset was already `ready` within its 6-second poll. A slower encode therefore
  saved a document with nothing to play, leaving the `video.asset.ready` webhook as the only thing
  that could ever supply one; if that webhook was missed, the video was gone for good. The hook now
  keeps whatever the asset already knows and lets only `status` wait for `ready`.
- **payload-mux: a video that finished encoding no longer looks stuck in the admin.** The uploader
  polled nothing, so an edit view opened before the webhook arrived sat on "Video is being encoded"
  over a document that was already done — with Save greyed out, since nothing on the form had
  changed. It now polls the new `GET /api/mux/refresh`, which asks Mux directly and writes the
  answer, then reloads. That also makes local development work, where Mux can never reach your
  machine, and lets a missed webhook in production recover without a manual save. Gated by
  `options.access.refresh` (any logged-in user by default).

### Upgrade notes

1. **`payload images:backfill`** after upgrading, to fill the renamed `placeholder2xl` /
   `placeholder3xl` fields. Until then those two tiers return null and reads fall back to blurhash;
   the old columns are left behind and can be dropped.
2. **On SQLite, `font` needs a schema push.** Making `family` optional turns a `NOT NULL` column
   nullable and adds `option_label` alongside it, which SQLite can only do by rebuilding the table —
   and Drizzle's dev push can't complete that rebuild against an existing database (`no such column:
   option_label`). Generate a migration, or drop the dev database and reseed. MongoDB is unaffected.
3. **Object-form `prewarm` configs move `seeds` / `autoRun` / `queue` under `strategy`** (see the
   BREAKING entry). Zero-config `imagesPlugin()` needs nothing.
4. **Gitignore `src/app/definition.ts`** and add `payload fonts:download` to `postinstall`. See the
   [fonts quickstart](https://payload-plugins.prolaico.com/docs/plugins/payload-fonts) — the file is a
   snapshot of your database, and every failure path writes an empty definition, so a fresh clone
   still builds.

## [0.6.1] - 2026-07-30

Three fixes, each one a failure you could only hit outside a test: uploading a font from Windows,
saving one against MongoDB, and every video poster whose timestamp was left blank. All three were
invisible locally and are fixed with no migration and no config change.

### Fixed

- **payload-fonts: font uploads no longer fail on Windows.** Windows registers no content type for
  `.ttf`, `.otf`, `.woff`, or `.woff2`, so browsers report `application/octet-stream` and
  `fontOriginal`'s mime whitelist rejected every font — while the identical file uploaded fine from
  macOS, which supplies the type via UTI. The whitelist now covers that, plus the file extensions,
  which is also what stops the admin's file picker from greying fonts out.
- **payload-mux: an unset poster timestamp now means the first frame, not the middle of the video.**
  Mux picks the midpoint when a thumbnail URL carries no `time`, so every video whose poster
  timestamp was left blank got an arbitrary frame — and the field said so rather than fixing it.
  Blank now pins the poster to `0`. Set a timestamp and nothing changes; animated GIF URLs are
  untouched. Existing videos pick this up on the next read, with no migration.
- **payload-fonts: creating a typeface no longer kills the transaction on MongoDB.** Saving a `font`
  could fail with `NoSuchTransaction` — taking every later write in the same transaction down with
  it, so a seed run died at the first font and never reached the rest of the database. The duplicate-
  upload check runs in a `beforeValidate` hook, and its paginated lookup issued a count and a query
  concurrently as the transaction's first command; the two raced `startTransaction` and Mongo aborted
  the transaction. The lookup is now unpaginated, as are the two font-cleanup lookups.

## [0.6.0] - 2026-07-28

`payload-dev-tools` gains three ways to inspect things you normally can't see from your own machine:
a toolbar toggle that renders your site as it would appear to a visitor in another country, a CLI
that boots it against a different `.env` file, and a panel reporting which environment and database
the running process is actually using.

`payload-icons` carries the breaking half. `<Icon>` now caches and tags its own read, so a page full
of icons can prerender and still update when an icon changes — previously those reads were untagged,
and an icon baked into a prerendered page never changed again. It requires Cache Components, and
draft previews now pass a prop. If you don't render icons, this upgrade is a no-op.

### Added

- **payload-dev-tools: a Region toggle.** Pick a location in the toolbar and your app renders as it
  would for a visitor there. Pass your real region through `resolveDevRegion` and branch on the
  returned `consent` (`opt-in` / `opt-out` / `none`) — one axis, not a case per country. Covers the
  30 EEA countries plus GB, CH, BR, CA, JP, CN, US and US-CA; `options.regions` overrides the table.
  Scriptable via `GET /api/dev/region?code=DE`. `regionFor` is pure, for middleware.
- **payload-dev-tools: `payload-dev-env`.** `payload-dev-env staging -- pnpm dev` loads `.env.staging`
  and runs the command with those values in front. A name with no matching file fails loudly.
- **payload-dev-tools: environment diagnostics.** The toolbar and `/dev` now name the env you booted,
  the database host (credentials stripped), and which variables your installed plugins are missing.
  Warns on a dev boot pointed at a remote database. Presence only, never values; also in `GET /api/dev`.

### Changed

- **BREAKING (payload-icons): `<Icon>` no longer reads `draftMode()`.** Reading a request API per icon
  meant no page rendering one could prerender. **Migrate by** passing the flag in preview routes only:
  `<Icon name="cart" draft={(await draftMode()).isEnabled} />`. Nothing to do otherwise.
- **BREAKING (payload-icons): rendering icons requires `cacheComponents: true`.** The active-set read
  is a `'use cache'` entry; without it you get `cacheTag() is only available with the cacheComponents
  config`. Managing icons still needs no Next. **Migrate by** enabling it in `next.config` (Next 16).
- **BREAKING (payload-dev-tools): `enabled` can't force the tools on in production.** A deployed build
  now registers nothing, whatever you pass — it was publishing collection counts, slugs, and seed
  state unauthenticated. `true` still works under `test`. **Migrate by** dropping `enabled: true` from
  deployed environments; there is no replacement.
- **payload-dev-tools: `DevSnapshot['env']` is now an `EnvSnapshot`** — the old `nodeEnv` /
  `nodeVersion` plus `name`, `file`, `database`, `vars`, `warnings`. `DevSnapshot` and
  `PayloadDevToolsMarker` also gain `regions`.
- **The examples model real usage.** All read through cached, tagged getters and prerender; none use
  `connection()`. `prebuild` seeds, which is what gives the build a schema — so `pnpm build` works on
  a fresh clone with no database, and **reseeds destructively**. `icons-sandbox` installs
  payload-revalidate, since caching an icon read without the half that busts it teaches the bug.

### Fixed

- **payload-icons: icon reads materialized untagged and could never be busted.** `cacheTag` ran
  outside any cache scope, inside a `catch {}`, so an SVG baked into a prerendered page survived
  re-uploads and set swaps. The read now tags itself; draft reads claim `payload-icons:draft` too.
- **payload-dev-tools: `/dev` could prerender with build-time counts.** The production clamp above
  removes the possibility rather than guarding against it.

### Docs

New payload-dev-tools pages: [Testing by location](https://payload-plugins.prolaico.com/docs/plugins/payload-dev-tools/regions)
and [Environments](https://payload-plugins.prolaico.com/docs/plugins/payload-dev-tools/environments).
Conventions gains **Prerendering a page that reads Payload** — why Next can't see a Local API read,
and why prerendering one means the build needs a schema.

### Upgrade notes

1. `pnpm install`.
2. Rendering icons: set `cacheComponents: true` (Next 16), and pass `draft` in preview routes.
3. Want icons to update after an edit: install `@pro-laico/payload-revalidate`. Nothing else busts
   the `payload-icons` tag.
4. Drop `enabled: true` from any deployed payload-dev-tools config.

## [0.5.0] - 2026-07-27

Gating a plugin used to mean learning whichever mechanism that plugin happened to pick.
Now every plugin answers the question the same way: one `options.access` block, one gate
per endpoint. Only `payload-mux` consumers have anything to change.

### Uniform endpoint access

Each plugin's HTTP endpoints are gated by a per-endpoint entry under its root
`options.access`. Every value is an `EndpointAccess` — `(req) => boolean | Promise<boolean>`,
the request-first cousin of Payload's collection `Access`:

```ts
imagesPlugin({
  options: {
    access: {
      manage: (req) => Boolean(req.user),  // purge / presets / prewarm
      serve: () => true,                    // public image serving
    },
  },
})
```

The default is any logged-in user. Endpoints that must answer anonymous traffic default to
public instead, and the machine endpoints — the ones a build or a webhook calls, with no
user session — keep their own secret or signature check. Setting a gate replaces that
default, machine ones included, so override those only if you terminate the check upstream.

| Plugin | Keys | Defaults |
| --- | --- | --- |
| `payload-images` | `manage`, `serve` | logged-in user (source read still enforced) · public |
| `payload-mux` | `upload`, `webhook` | logged-in user · Mux signature verification |
| `payload-fonts` | `export` | `PAYLOAD_SECRET` bearer |
| `payload-icons` | `clearRequests` | logged-in user |
| `payload-seed` | `run` | logged-in user |
| `payload-revalidate` | `inspect` | open outside production; logged-in user in production |
| `payload-dev-tools` | `dev` | public (endpoints only register in development) |

Collection reads and writes are unaffected — those stay on
`collections.<name>.overrides.access`, the Payload way. Env kill-switches are a separate
axis and still run first: `payload-seed`'s `/seed` needs both `ENABLE_SEED=true` and a
caller its `run` gate admits.

`EndpointAccess` and each plugin's `<Plugin>AccessOptions` are exported everywhere. A
conformance test pins the contract, including that an explicit `false` from your gate is
honored rather than falling through to the default.

### Changed

- **BREAKING (`@pro-laico/payload-mux`):** the `options.access.read` option is removed —
  it gated the collection, not an endpoint. The `mux-video` collection ships
  `read: authd` (any logged-in user). **Migrate by** moving any `access.read` gate to
  `collections.muxVideo.overrides.access.read`. Keep it closed under a signed playback
  policy: playback URLs are JWT-signed on read, so an anonymous read hands out a working
  signed URL.
- **BREAKING (`@pro-laico/payload-mux`):** the `/mux/upload` endpoints now default to any
  logged-in user, where they previously required an admin-collection user. **Migrate by**
  passing `options.access.upload` if you need the stricter gate.
- The CI lint gate fails on warnings. `check:ci` runs `biome check --error-on-warnings`,
  and the repo's 97 pre-existing warnings are resolved. `noNonNullAssertion` is disabled —
  with a stated reason — only for the image-processing pixel-loop kernels, where Biome's
  `?.` autofix would inject a per-pixel runtime check, and for test assertions. Config
  moved to `biome.jsonc` so those reasons live inline.

### Added

- `@pro-laico/payload-fonts` exports `FontsPluginOptions`, `FontsOptions`, and `Charset`.
  The reference named these types but nothing could import them.

### Deprecated

- `muxVideoPlugin` is now `muxPlugin`, for parity with every other `<packageNoun>Plugin`.
  The old name remains as an alias for this release and is removed in 0.6.0. No behavior
  change — **migrate by** swapping the import name at your leisure.

### Fixed

- `docs` typecheck failed deterministically on a cold cache: `next typegen` truncated the
  `.source/server.ts` that `fumadocs-mdx` had just generated. CI runs typecheck before
  build, so this was a live failure waiting on the next cache miss.

### Docs

- Accuracy pass over all seven plugins, verified claim-by-claim against source. Two samples
  were broken: a cache-getter example imported `cacheDoc` / `getPayloadClient`, which have
  never existed (the `/cache` subpath exports `createCacheHelpers`), and a `payload-seed`
  example passed `assetSubDirs` flat instead of under `options`. Also corrected:
  `payload-images`' env-var precedence was stated backwards (an explicit
  `options.transform.*` wins over `IMAGES_*`), its endpoint table listed two of five routes,
  `RESPONSIVE_IMAGE_SELECT` omitted `aspectRatio`, `payload-revalidate`'s join tags were
  undocumented, and several collections were described as admin-only when the gate is any
  logged-in user.
- `options.access` gates HTTP endpoints, not rendered pages. `payload-dev-tools`' `access.dev`
  closes `/api/dev*` but not the `/dev` pages, which are gated by `enabled` alone — now
  stated in the conventions and the plugin's own reference.

### Upgrade notes

1. Run `pnpm install`.
2. `payload-mux` only: move any `options.access.read` gate to
   `collections.muxVideo.overrides.access.read`.
3. `payload-mux` only: if the upload endpoints must stay admin-only, set
   `options.access.upload` — the default is now any logged-in user.
4. Optionally swap `muxVideoPlugin` imports for `muxPlugin` before 0.6.0 removes the alias.

## [0.4.1] - 2026-07-17

### Changed

- Dependencies bumped to their latest in-range versions. Payload 3.85.2 →
  3.86.0 (`payload` + all `@payloadcms/*`) across every example app and plugin
  peer, plus build/test tooling (`turbo`, `vitest`, `tsx`, `@types/node`,
  `lint-staged` 17, `biome` 2.5.4), styling (`tailwindcss` 4.3.3, `postcss`),
  docs (`fumadocs-*`, `lucide-react`), and the plugins' own runtime deps
  (`sharp` 0.35.3, `svgo` 4.0.2, `@xyflow/react` 12.11.2). No API changes.
- `typescript` held at 6 and `graphql` at 16. Next 16 doesn't yet recognize
  TypeScript 7's native compiler (the build fails auto-installing a compatible
  `tsc`), and `graphql` 17 is out of range for the `payload` 3.86 peer.

## [0.4.0] - 2026-07-17

Every plugin's options now have the same nested shape, and the toggles that never earned their keep
are gone. Configure one plugin and you can guess the next: `enabled`, a `collections` entry per
collection the plugin registers (and `globals` where it has any), the one or two items that *are*
the plugin, then `options` for everything else. Every collection entry reads the same way too —
`slug` to rename, `overrides` for Payload passthrough, `options` for the plugin's own knobs. Four
options were deleted outright — each one's "off" state was already unreachable or incoherent — and
two defaults flip on. Breaking for all seven packages. See **Upgrade notes**.

### Highlights

#### One options shape across all seven plugins

The root of every plugin separates what it *registers* from how it *behaves*: `collections` /
`globals` describe the collections, and a single `options` object holds the plugin's own knobs. The
one or two things that *are* the plugin stay at the root beside `options` (`payload-seed` keeps
`definitions` there). No more flat sprawl of domain options, and no more `admin` block — admin-only
toggles belong to the collection they configure, so they moved onto it.

Every `collections.<name>` (and `globals.<name>`) entry is the same three-part shape:

```ts
imagesPlugin({
  collections: {
    images: {
      slug: 'media',                          // rename it
      overrides: { access: { read } },        // Payload passthrough — anything CollectionConfig has
      options: { folders: true, focalUI },    // this plugin's own knobs for THIS collection
    },
  },
  options: { prewarm: {}, transform: {} },    // the plugin's own behavior
})
```

`overrides` and `options` never bleed together: one is Payload's vocabulary, the other is the
plugin's — and `overrides` excludes `slug` at the type level, so a rename can only go through the
top-level `slug` key the plugin actually threads. A collection the plugin can work without also takes `false` to opt out — retiring the old
boolean-plus-overrides pairs (`includeIconSet` + `iconSetOverrides`, `trackRequests` +
`iconRequestOverrides`), each of which could express an unreachable state. Optional sub-features
read `false | Options` everywhere — the `boolean | Options` form is gone, since `true` never meant
anything `{}` didn't. `payload-revalidate` is the exception that proves the rule: it *annotates*
your collections rather than registering its own, so its `collections` is keyed by your slugs with
no `slug`/`overrides` — just the tracking config, and `false` to opt one out.

Every package resolves its defaults in one place — a `resolveOptions` in `src/options.ts` returning
a mirror type (same keys, same nesting) — so "what's the default for X" is answerable from one file.
Every package also exports a typed `read<Name>Marker(config)` for its `config.custom.payload<Name>`
stash. The uniform `CollectionOption` / `GlobalOption` shape is a shared type, so the structure is
enforced by the compiler, not by convention.

#### One merge contract, and renaming is now first-class

The shape was uniform after the pass above, but what an override *did* still wasn't. Three plugins
carried near-copies of the merge algorithm and one carried a bespoke allowlist, and they had
drifted: `payload-icons` couldn't override `labels` or `versions` at all, and `payload-fonts`' copy
was missing the slug guard — which meant `fontsPlugin({ collections: { font: { slug: 'typefaces' } } })`
type-checked and then died at boot with `Field Font has invalid relationship 'font'`.

There is now one algorithm, in one place, vendored into each package that registers collections:
`slug` renames, `fields` append (a duplicate name is a boot error naming the plugin, the collection,
and the field), `hooks` merge per phase, `access` / `admin` / `upload` / `custom` shallow-merge,
`defaultPopulate` / `forceSelect` merge as selects, everything else replaces. Every override is a
plain `Partial<CollectionConfig>` — whatever Payload's config has, you can override. CI fails if a
package's copy drifts from the source.

`slug` is now a supported override rather than a forbidden one, and each plugin follows the rename
through every reference it owns — relationship and join fields, hooks, endpoints, and the slug it
publishes on its marker. That's what replaces `extendCollection`.

The same vendoring now carries the helpers every plugin had its own copy of: `isRecord` (seven
byte-identical copies), `binScriptPath` (four), and the `authd` / `anyone` access primitives (three).
`binScriptPath` is the one that mattered — it encodes which extension a `config.bin` entry points at,
`.ts` in a workspace and `.js` in a published install, and getting that wrong doesn't fail a build:
the command is simply missing when you run it. A conformance test now asserts every registered bin
resolves to a file that exists.

#### Defaults that stop hiding the feature you installed

`payload-seed`'s button is now always registered. It was already double-guarded — the button
renders nothing and the endpoint 403s unless `ENABLE_SEED=true` — so `adminButton: false` only
meant you could opt into seeding and still get no button. `ENABLE_SEED` is the switch.

`payload-images` turns folders on: the plugin's premise is a managed image library, and a library
without organization is the wrong default. It localizes `alt` when your app configures
localization, because a localized site localizes its alt text — that's an accessibility fact, not
a preference.

#### Toggles removed

`payload-images`' `transform: false` cost 17 conditional branches across the plugin and its
collection layer to support a mode that left you a transform plugin with no transform endpoint —
an upload collection plus a variant cache that never fills. The endpoint is the plugin, so it's
always registered, and `virtualFields` goes with it: it was already derived from `transform`, and
its only remaining state contradicted the plugin's own exported read contract.

`payload-revalidate`'s `endpoint` was a third gate on endpoints that already 404'd when `observe`
was off and still require an authenticated user in production. `observe` alone governs them now —
and with `observe: false` they aren't registered at all, which is stronger than the old 404.

### Changed

- **BREAKING** `@pro-laico/payload-fonts` — one uniform serving path, and `<DevFonts>` is replaced by
  `<PreviewFonts>`. Fonts are now baked everywhere: run `payload fonts:download` (Local API, no
  running site) to write `public/fonts/*.woff2` + the `next/font/local` module, then `extractFonts`
  on `<html>` — in dev and prod alike (wire it on `predev` / `prebuild`, as `service-co` does). The
  old dev-only `<DevFonts>` (which served live in dev and stood down once the definition was baked)
  is gone; in its place `<PreviewFonts>` from `@pro-laico/payload-fonts/PreviewFonts` inlines the live
  `@font-face` selection and works in **any** environment — dev or production — for the isolated case
  where you're previewing a font (a preview route, a font playground; `fonts-sandbox` demonstrates
  it). Render it inside `<Suspense>`, not behind `export const dynamic = 'force-dynamic'`. Its props
  drop `definition` (it never stands down). The two paths are no longer "dev vs prod" — baked is the
  main way, `<PreviewFonts>` is a deliberate escape hatch.
- **BREAKING** `@pro-laico/payload-icons` — `iconOverrides` → `collections.icon.overrides`;
  `iconSetOverrides` → `collections.iconSet.overrides`; `iconRequestOverrides` →
  `collections.iconRequest.overrides`; `includeIconSet: false` → `collections.iconSet: false`;
  `trackRequests: false` → `collections.iconRequest: false`; `usagePanel` →
  `collections.iconSet.options.usagePanel`; `iconRowFields` → `collections.iconSet.options.iconRowFields`.
- **BREAKING** `@pro-laico/payload-fonts` — `fontOverrides` → `collections.font.overrides`;
  `fontOriginalOverrides` → `collections.fontOriginal.overrides`; `fontOptimizedOverrides` →
  `collections.fontOptimized.overrides`; `fontSetOverrides` → `globals.fontSet.overrides`;
  `includeFontSet: false` → `globals.fontSet: false`; `charset` / `families` → `options.charset` /
  `options.families`.
- **BREAKING** `@pro-laico/payload-images` — `imagesOverrides` → `collections.images.overrides`;
  `generatedImagesOverrides` → `collections.generatedImages.overrides`; `focalUI` →
  `collections.images.options.focalUI` (bare `true` form gone — pass `{}` or omit); `folders` →
  `collections.images.options.folders`; `localizeAlt` / `mimeTypes` / `maxOriginalSize` →
  `collections.images.options.*`; `transform` / `prewarm` / `pixelStep` / `presetTemplates` /
  `variantLimit` → `options.*`; `prewarm: true` → `prewarm: {}`.
- **BREAKING** `@pro-laico/payload-mux` — `adminThumbnail` → `collections.muxVideo.options.thumbnail`;
  `initSettings` / `uploadSettings` / `signedUrlOptions` / `playbackPolicy` / `posterExtension` /
  `animatedGifExtension` / `autoCreateOnWebhook` / `access` → `options.*`. The `MuxVideo` collection
  factory is no longer exported; `collections.muxVideo.overrides` covers it. Defaults that were
  implicit fallthroughs are now explicit: `playbackPolicy: 'public'`, `posterExtension: 'png'`,
  `animatedGifExtension: 'gif'`, and the thumbnail cell `'gif'`.
- **BREAKING** all seven — `collections.<name>` / `globals.<name>` is now a three-part entry
  (`slug`, `overrides`, `options`), not a bare `Partial<CollectionConfig>`. Renaming stays
  `collections: { images: { slug: 'media' } }`; your Payload keys move under `overrides`
  (`collections: { images: { overrides: { fields: [...] } } }`); a plugin's own per-collection knobs
  live under `options`. `payload-revalidate` is the exception — it annotates your collections rather
  than registering its own, so its `collections.<yourSlug>` is the tracking config directly, with
  no `slug` / `overrides`.
- **BREAKING** `@pro-laico/payload-icons` — collection overrides are a plain `Partial<CollectionConfig>`
  (under `overrides`) instead of a per-collection allowlist, so keys the allowlist silently dropped
  now apply: `labels`, `versions`, `defaultPopulate`, `forceSelect`, `defaultSort`, `timestamps`,
  `endpoints`, `custom`, every `admin.*` beyond `group`, and `access` on `iconSet` / `iconRequest`
  (which had no access key at all). Three bespoke keys fold into what Payload already has: `adminGroup`
  / `group` → `overrides.admin.group`, `livePreviewUrl` → `overrides.admin.preview` +
  `overrides.admin.livePreview`, `drafts: boolean` → `overrides.versions`.
- **BREAKING** `@pro-laico/payload-icons` — fields passed to `collections.iconSet.overrides.fields`
  now land at the collection's top level, below the tabs, rather than inside the Settings tab. Fields
  append at the collection level in every plugin now; the old builder spliced them into that tab. Only
  the admin layout moves — the data is unchanged. Put a field back inside a tab by overriding the tabs
  field itself.
- **BREAKING** `@pro-laico/payload-mux` — `access` is now two gates, one axis each, under `options`:
  `access: (req) => …` → `options: { access: { read: (req) => …, upload: (req) => … } }`. One function
  used to gate both collection reads and the direct-upload endpoints, so "let the public read videos
  but keep uploads admin-only" was not expressible. Both still default to a logged-in admin-collection
  user.
- **BREAKING** `@pro-laico/payload-seed` — gains `enabled` (default `true`), matching every other
  plugin; `assetsDir` / `assetSubDirs` move under `options`, `definitions` stays at the root.
- **BREAKING** `@pro-laico/payload-revalidate` — `prefix` / `rules` / `observe` move under `options`;
  `collections` / `globals` stay at the root.
- **BREAKING** `@pro-laico/payload-dev-tools` — `devRoute` moves under `options`.
- `@pro-laico/payload-dev-tools` — `enabled` now gates the config once instead of being re-checked
  per request by four endpoint handlers, so when it's off the dev endpoints don't exist at all
  rather than registering and 404ing. Same default (`NODE_ENV === 'development'`).
- `@pro-laico/payload-mux` — gains `collections.muxVideo`; it was the only plugin with no way to
  override its own collection.
- `@pro-laico/payload-images` — the `PayloadImagesMarker` type no longer lies: it declares the
  `options` the plugin has always stashed, and its slug/path fields are required rather than
  optional. `readPluginMarker` → `readImagesMarker`, and it returns `undefined` (not `{}`) when the
  plugin isn't registered.

### Added

- `@pro-laico/payload-icons` — `readIconsMarker`, and `@pro-laico/payload-fonts` — `readFontsMarker`.
  Both plugins already stashed a marker on `config.custom` and both defined the reader internally,
  but neither exported it, so the convention every other plugin follows — and that the docs describe
  as the way to discover a slug — was unavailable for these two. It matters more now that a slug can
  be renamed: the marker is the answer to "which slug did this plugin actually register?".

- `@pro-laico/payload-images` — `collections.renderProfiles`, so the render-profiles collection
  prewarming writes to can be renamed and reshaped like the other two. It's a table in your
  database; it gets a `collections` key like anything else. `prewarm` still owns whether it exists.

- `@pro-laico/payload-images` — **`aspectRatio` is declared once, on the read.** The fetched doc now
  carries the ratio it was cropped to (the read's, else the image's natural one), so spreading it
  into `<ResponsiveImage>` gives the CSS box for free. It used to have to be stated twice — once on
  the read so the crop is computed, once on the component so the box matches — with a silently
  wrong-shaped image if the two drifted. Pass `aspectRatio` to the component only to override.
  Populated upload fields get it too, since `defaultPopulate` is the same projection.
  `aspectRatio` is now genuinely ignored under `fill` (the positioned parent owns the box), which
  the props table always claimed but the component didn't do.
- `@pro-laico/payload-fonts` — **`payload fonts:download`**, a build step that needs no running
  site. It resolves the `fontSet` selection through the Local API and writes the same
  `public/fonts/*.woff2` + `next/font/local` module the HTTP CLI does — but with no
  `FONT_DOWNLOAD_URL`, no `PAYLOAD_SECRET` round-trip, and nothing to be up and publicly reachable
  while `prebuild` runs. Fonts on S3 still work: the read goes through the collection's own storage
  adapter. Point `prebuild` / `predev` at it and delete the two env vars.

  The HTTP `payload-fonts-download` CLI stays as the secondary path, for builds that genuinely can't
  reach the database (a remote build box that can hit the running site but not its DB). It still
  fails soft — every handled failure writes an empty definition and exits 0, deliberately: erroring
  would make the *first* production deploy impossible, since no server yet means no fonts selected,
  which would fail the build, which means you never get a server. When it can't reach a site it now
  points you at `payload fonts:download`, which reads the database directly and needs none.
- `@pro-laico/payload-mux` — `MuxAccessFn` / `MuxAccessOptions` are exported, so a shared `read` /
  `upload` gate can be typed.
- `@pro-laico/payload-mux` — env-name compatibility with `@oversightstudio/mux-video`. Where the
  two disagree, the Oversight name is now read as a fallback: `MUX_WEBHOOK_SIGNING_SECRET` for
  `MUX_WEBHOOK_SECRET`, `MUX_JWT_KEY_ID` for `MUX_SIGNING_KEY`, and `MUX_JWT_KEY` for
  `MUX_PRIVATE_KEY` (`MUX_TOKEN_ID` / `MUX_TOKEN_SECRET` already matched). Switching plugins no
  longer means renaming anything in your host env, and a project that already had the Oversight
  names set no longer silently 401s every webhook. The Mux-SDK name wins when both are set, and an
  explicit `initSettings` field still beats every env var.
- All packages — a typed `read<Name>Marker(config)` export (`readImagesMarker`, `readIconsMarker`,
  `readFontsMarker`, `readMuxMarker`, `readSeedMarker`, `readRevalidateMarker`,
  `readDevToolsMarker`) plus the marker type, so nothing hand-casts `config.custom`.
- `@pro-laico/payload-seed` — `PayloadSeedMarker` (`{ options, endpointPath, assetsDir }`), the
  package's first typed marker.

### Removed

- **BREAKING** `@pro-laico/payload-fonts` — the `<DevFonts>` component and its
  `@pro-laico/payload-fonts/DevFonts` subpath export. Replaced by `<PreviewFonts>`
  (`@pro-laico/payload-fonts/PreviewFonts`) — see **Changed**.
- **BREAKING** `@pro-laico/payload-images` — `transform: false`. `transform` is now only a config
  object; the transform endpoint is always registered.
- **BREAKING** `@pro-laico/payload-images` — `virtualFields`. The virtual URL fields are always
  added, and `defaultPopulate` is always the lean `RESPONSIVE_IMAGE_SELECT`. `forceSelect` still
  carries the virtuals' inputs, so they survive an explicit `select`.
- **BREAKING** `@pro-laico/payload-seed` — `adminButton`. The button is always registered;
  `ENABLE_SEED=true` governs it, as it always did.
- **BREAKING** `@pro-laico/payload-revalidate` — `endpoint`. `observe` governs the map endpoints.
- **BREAKING** `@pro-laico/payload-images`, `@pro-laico/payload-mux` — `extendCollection`. Attaching a
  plugin's fields to a collection you declared yourself was a second way to say what renaming now
  says, and the confusing one: it inverted ownership, needed its own merge order, its own boot
  errors, and a set of "this option is ignored while extending" warnings. Rename the plugin's
  collection instead — it stays the plugin's, wired and working, and your overrides shape it:
  ```ts
  // before
  imagesPlugin({ extendCollection: 'media' })
  // after
  imagesPlugin({ collections: { images: { slug: 'media', fields: [/* yours */] } } })
  ```
  With it go `[payload-mux] extendCollection: collection '<slug>' not found` and the `access.read is
  ignored` warning — neither is reachable now.

### Fixed

- `@pro-laico/payload-fonts` — renaming the font collection no longer breaks the boot.
  `collections: { font: { slug: 'typefaces' } }` type-checked but then threw `Field Font has invalid
  relationship 'font'`, because the plugin hardcoded `'font'` when wiring the `fontOptimized ->
  font` relationship while its marker reported the real slug. Every internal reference now follows
  the resolved slug, and a test asserts the relationship lands on the renamed collection.
- `@pro-laico/payload-dev-tools` — the Mux panel now reports on a renamed Mux collection instead of
  showing it as absent. It read the slug from `options.extendCollection`, so it only ever saw a
  rename made through that option; it now reads `muxVideoSlug` off the marker, which is the slug the
  plugin actually registered.
- `@pro-laico/payload-fonts` — `PAYLOAD_FONTS_*` env vars set in `.env.local` / `.env` now actually
  apply. The download CLI read them out of `process.env` *before* it loaded the env file, so
  `PAYLOAD_FONTS_OUTPUT_DIR` and friends silently fell back to their defaults unless you exported
  them in the shell — while `FONT_DOWNLOAD_URL`, read after the load, worked fine. The env file is
  now loaded before anything else is read, which also gives `payload fonts:download` the same
  handling.
- `@pro-laico/payload-icons` — the IconSet **Requested icons** panel no longer reports
  "0 of 0 … All present ✅" while your manifest has the names. In dev the panel scans live, and that
  scanner swallows every fs error and returns an empty-but-truthy manifest — so a scan that couldn't
  see your code (a cwd that isn't the app root, roots outside `src` / `app`, an aliased `<Icon>` tag)
  silently shadowed the `icon-usage-manifest.json` the CLI wrote, and then printed a green checkmark
  over a scan that had checked nothing. The panel now prefers whichever source actually found names,
  and an empty scan says so plainly instead of passing: the checkmark is unreachable unless something
  was really checked. Copy also reads "3 of 3 requested icons are defined here" rather than
  "names requested in code".
- `@pro-laico/payload-mux` — extending a collection that already defines a field the plugin injects
  (`title`, `assetId`, `status`, `duration`, `playbackOptions`, …) now fails at boot with a
  plugin-attributed error naming the colliding fields, instead of Payload's bare
  `DuplicateFieldName` with no hint as to which plugin put the second field there.
- `@pro-laico/payload-revalidate` — **the finders no longer force `overrideAccess: false`.**
  `findDoc` / `findDocByID` / `findIds` / `findGlobal` now leave access to Payload's own default
  (`true`), matching what you'd get calling `payload.find` yourself. The old default read as an
  anonymous visitor — and since the finders also refuse `user` / `req`, there was no way to be
  anything else — so any collection with a restricted `read` silently came back `null` or empty in
  a getter, with no error to explain it. `@pro-laico/payload-mux`'s admin-only read default hit
  exactly this: cached video docs resolved to `null` and the player rendered nothing.
  Pass `overrideAccess: false` explicitly to keep the old anonymous-scoped behavior for a read.
  **Review any getter that reads an access-gated collection**: a finder that previously returned
  `null` may now return the doc, so a cached entry can hold data an anonymous visitor could not
  read — which is the intent, but it is a change in what lands in a shared cache entry.
- `@pro-laico/payload-mux` — a video whose `video.asset.ready` webhook never arrived is no longer
  stuck on `preparing` forever. Saving the doc now refetches the asset from Mux and lands it on
  `ready` (or `errored`), so a missed webhook — a wrong `MUX_WEBHOOK_SECRET`, an unreachable
  endpoint, Mux downtime — is recoverable from the admin instead of needing the event resent from
  the Mux dashboard or the video re-uploaded. Healing is best-effort: if Mux can't be reached the
  save still goes through and the doc is left as it was.
- `@pro-laico/payload-seed` — installing the plugin with `ENABLE_SEED=true` set gave you no admin
  button unless you also passed `adminButton: true`, which was easy to miss and impossible to
  discover from the admin UI.

### Docs

- **No more `export const dynamic = 'force-dynamic'`** — in the examples or the guidance. Every
  example app now renders live reads as dynamic holes inside `<Suspense>` with `cacheComponents` on
  (a static shell that streams the live parts), and the docs that used to reach for `force-dynamic`
  (payload-dev-tools, payload-fonts) now teach the Suspense pattern. `force-dynamic` opts a whole
  route out of prerendering; it read as the easy answer and set a poor example.
- **Framework requirements are now stated per plugin, and stated correctly.** The docs asserted
  globally that everything needs "Payload `^3`, React 19, and the Next.js App Router" — untrue for
  `payload-mux` and `payload-seed`, which have zero `next/` imports and no `next` peer at all.
  Conventions now carries a per-plugin table: required for `payload-revalidate` (16+),
  `payload-images`, and `payload-dev-tools`; needed only to *render* icons / *serve* fonts for
  `payload-icons` and `payload-fonts`; not needed for `payload-mux` / `payload-seed`.
  `payload-icons` had a Requirements section that never mentioned Next despite `<Icon>` reading
  `draftMode()`; `payload-images` and `payload-dev-tools` — the two with a required `next` peer —
  had no Requirements section at all. All 7 READMEs gained a `Requires` line up front; none had one.
- The shared **Conventions** page documents the options skeleton, the one-key-per-collection rule,
  the `false | Options` rule, and reading a plugin's marker back.
- Every plugin Reference reflects the new nested shape, and the `payload-images` pages drop the
  removed `transform: false` / `virtualFields` modes.
- `payload-mux` **Troubleshooting** leads the stuck-on-`preparing` row with the re-save recovery.
- `payload-images` **Rendering** gains the two examples every other one implied but never showed: a
  **card grid**, where `sizes` is the arithmetic people actually get wrong (describe the slot, not
  the file), and **art direction** — a real `<picture>` with `buildSrcset` giving a different *crop*
  per breakpoint (21:9 desktop → 4:5 phone), which `sizes` alone can't express. `buildSrcset` had
  been name-dropped as existing for "a fully hand-rolled `<img>` / `<picture>`" without ever being
  demonstrated.

### Upgrade notes

1. Run `pnpm install` (or your package manager's equivalent) to pull the new versions.
2. **Adopt the nested shape.** A collection's Payload overrides move under `overrides`, a plugin's
   own per-collection knobs under `options`, and the root domain options under a root `options`.
   Renaming stays a direct `slug` key. Mechanical, but touches every plugin you configure — the
   **Changed** section is the field-by-field map. The two `true` forms that are gone
   (`prewarm: true`, `focalUI: true`) become `{}`.
   ```ts
   // before
   imagesPlugin({ folders: false, prewarm: {}, collections: { images: { fields: [credit] } } })
   // after
   imagesPlugin({
     collections: { images: { options: { folders: false }, overrides: { fields: [credit] } } },
     options: { prewarm: {} },
   })
   ```
3. `@pro-laico/payload-images`: **folders now default on.** This adds a nullable `folder`
   relationship and Payload's hidden `payload-folders` collection — additive, so it needs a schema
   push (`pnpm payload migrate` or a dev push) but no data migration. It also registers Payload's
   folder admin components, so **run `pnpm payload generate:importmap`** and restart, or the admin
   fails to resolve them. Pass `collections: { images: { options: { folders: false } } }` to keep the
   old behavior.
4. `@pro-laico/payload-images`: **`localizeAlt` now defaults to `Boolean(config.localization)`.** If
   your app configures localization and your `alt` field is currently unlocalized, this flips
   `localized` on an existing field — a real data migration. Set
   `collections: { images: { options: { localizeAlt: false } } }` to keep the old behavior, or
   migrate deliberately.
5. `@pro-laico/payload-images`: if you passed `transform: false` or `virtualFields: false`, there is
   no replacement — those modes are gone. Drop the option.
6. `@pro-laico/payload-seed`: remove `adminButton`; set `ENABLE_SEED=true` where you want the button.
   Move `assetsDir` / `assetSubDirs` under `options`; leave `definitions` at the root.
7. `@pro-laico/payload-revalidate`: remove `endpoint`; use `observe` to govern the map endpoints.
   Move `prefix` / `rules` / `observe` under `options`; `collections` / `globals` stay at the root.
8. `@pro-laico/payload-mux`: if you imported `MuxVideo` directly, move those overrides to
   `collections: { muxVideo: { overrides: { … } } }`.
9. `@pro-laico/payload-mux`: split your `access` function in two, under `options`. The same function
   in both slots reproduces today's behavior exactly:
   ```ts
   // before
   muxVideoPlugin({ access: (req) => Boolean(req.user) })
   // after
   const gate = (req) => Boolean(req.user)
   muxVideoPlugin({ options: { access: { read: gate, upload: gate } } })
   ```
10. `@pro-laico/payload-images`, `@pro-laico/payload-mux`: **`extendCollection` is gone.** Rename the
    plugin's own collection instead, and move the fields you had on your collection into `overrides`:
    ```ts
    // before — your `media` collection, with the plugin's fields attached to it
    const media = { slug: 'media', labels: { singular: 'Medium', plural: 'Media' }, fields: [caption] }
    export default buildConfig({ collections: [media], plugins: [muxVideoPlugin({ extendCollection: 'media' })] })

    // after — the plugin's collection, renamed to `media` and shaped by you
    export default buildConfig({
      plugins: [
        muxVideoPlugin({
          collections: { muxVideo: { slug: 'media', overrides: { labels: { singular: 'Medium', plural: 'Media' }, fields: [caption] } } },
        }),
      ],
    })
    ```
    Two behavior changes to check. **Access**: the collection is now the plugin's, so its read gate
    defaults to a logged-in admin user, where your own collection's access previously stood. Set
    `collections.muxVideo.overrides.access.read` (or the plugin's `options.access.read`) to what your
    collection had. And the **table name follows the slug**, so if the slug you rename to is the one
    your collection already used, the data stays put; renaming to anything else is a table rename and
    needs a migration.
11. `@pro-laico/payload-icons`: overrides are now a plain `Partial<CollectionConfig>` (under
    `overrides`) rather than an allowlist, so keys that were silently dropped before — `labels`,
    `defaultPopulate`, `versions`, and the rest — now take effect. If you passed any of those and
    worked around them being ignored, remove the workaround. Rename the bespoke keys under
    `overrides`: `adminGroup` / `group` → `overrides.admin.group`, `livePreviewUrl` →
    `overrides.admin.preview` + `overrides.admin.livePreview`, `drafts: true` →
    `overrides.versions: { drafts: true }`. Move `usagePanel` / `iconRowFields` to
    `collections.iconSet.options`. And if you pass icon-set fields, **look at the edit view after
    upgrading** — they now render below the tabs instead of inside the Settings tab. Data is
    untouched; it's a layout change only.
12. `@pro-laico/payload-revalidate`: audit any cached getter that reads an access-gated collection.
    Finders no longer force `overrideAccess: false`, so a read that used to come back `null` may now
    return the doc. Pass `overrideAccess: false` on that call to keep the old anonymous scoping.
13. `@pro-laico/payload-fonts`: **`<DevFonts>` is gone — bake in dev too.** Point `predev` (and
    `prebuild`) at `payload fonts:download` so `definition.ts` is baked before the server starts, and
    keep `extractFonts(definition)` on `<html>`; that's the whole serving story now, dev and prod.
    Drop the `<DevFonts>` line from your root layout. If you want to preview an unbaked font change,
    render `<PreviewFonts payload={getPayload({ config })} />` (from `@pro-laico/payload-fonts/PreviewFonts`)
    inside a `<Suspense>` in that context — it drops the `definition` prop and works in any
    environment. Do not add `export const dynamic = 'force-dynamic'`; a `<Suspense>` boundary with
    `cacheComponents` is the right way to render a live read.
14. Beyond the images folders/localizeAlt notes above, and a slug rename if you replaced
    `extendCollection`, no data migration is required.

## [0.3.0] - 2026-07-15

A `@pro-laico/payload-images` release. The plugin gains a read-side render contract — you
declare the render on the fetch and get a paintable placeholder and ready-to-spread doc back —
plus named presets, a per-image variant cap, smart prewarming, and an instant nearby-quality
fallback that together make a public transform endpoint both fast and bounded. Its public surface
is cut roughly in half. `@pro-laico/payload-revalidate` adds one-call cached finders. Several
breaking changes; all are pre-1.0 minor and every one has a migration path — see **Upgrade notes**.

### Highlights

#### payload-images: the read-side render contract

Declare the render where you fetch, and the plugin does the rest. `createImageFor` seeds a
fetch helper once with your app's Payload handle (`createImageFor(getPayload({ config }))` — the
promise is fine as-is); then `imageFor(id).aspectRatio('16:9').blur('md').fetch()` runs the
declared read and resolves a render-ready doc (`{ id, alt, src, srcset, placeholder }`) that
spreads straight into `<ResponsiveImage>`. A whole render can seed the chain in one go
(`imageFor(id, { image, blur })`), and chains are immutable, so a partially-applied one can be
shared and branched. The virtual placeholder field it feeds is now named `placeholder` (was
`croppedBlurHash`) and always answers a declared render with a finished, paintable data URI.

#### payload-images: presets, a per-image variant cap, and eager generation

A per-image `variantLimit` (default 200; project default via `imagesPlugin({ variantLimit })`)
closes the public endpoint's unbounded-storage vector — past the cap a new freeform size is served
from a nearby existing variant or generated-but-not-stored, so a public URL can't accumulate
unbounded files. **Presets** are the exemption: named, cap-exempt variants
(`imagesPlugin({ presetTemplates })`, a default `og` 1200×630 ships) that editors toggle onto
images by name in a new admin panel, seed as plain data, and serve via
`/api/img/:id?preset=<name>` (or `getImageUrl(doc, { preset: 'og' })`). Presets honor exact
dimensions and are pre-generated on upload / file / focal change, so a cold social crawler never
races generation. New `./admin/presetManager` export.

#### payload-images: prewarming + instant nearby-quality fallback

Two features that make transform cache misses rare, then instant. **Smart prewarming**
(`prewarm: true | {...}`, default off) learns which renders the site actually serves — browser-chosen
widths, real fit/quality/format, recorded off the serving path into a hidden
`image-render-profiles` collection — and pre-generates exactly those variants for new /
file-replaced / re-focused images via a deferred, idempotent `imagesPrewarm` Payload Job (budgeted,
deduped against organic traffic, enqueued 30s out so purges land first). Ships an opt-in `autoRun`
cron and a `payload images:prewarm` CLI (`--now` for runner-less bulk warms). The **nearby-quality
fallback** (default on) covers the residual misses: a miss with a same-geometry variant already
generated (identical crop, any quality/width/format) serves those bytes instantly with
`Cache-Control: no-store` while the exact variant generates in the background, so the accurate
image takes over on the very next request. Disable with `transform: { fallback: false }`.

#### payload-revalidate: one-call cached finders

`createCacheHelpers` gains `findDoc`, `findDocByID`, `findIds`, and `findGlobal` — each runs the
Payload query AND tags the entry in one call inside your `'use cache'` getter, shrinking a getter
body to a line and typing the collection once. Atomic defaults are baked in (`depth: 0`,
`overrideAccess: false`, errors → `null`; `findIds` forces `select: {}` so an id-list can never
cache content) with full local-API passthrough, results typed from your generated `payload-types`,
one `draft` flag driving both fetch and `:draft` tag variants, and pagination meta from `findIds`
without a second query. `user`/`req` are refused (types + runtime) — a shared cache entry must
never hold a requester-scoped read. The low-level `cacheDoc` / `cacheIds` / `cacheGlobal`
primitives stay exported for getters the finders can't express.

### Added

- `@pro-laico/payload-images` — `createImageFor` fetch helper, per-image `variantLimit` +
  cap-exempt named presets (`./admin/presetManager`), smart prewarming (`prewarm`, `autoRun`
  cron, `payload images:prewarm` CLI), and the nearby-quality transform fallback. See Highlights.
- `@pro-laico/payload-revalidate` — one-call cached finders (`findDoc` / `findDocByID` /
  `findIds` / `findGlobal`) on `createCacheHelpers`. See Highlights.
- `@pro-laico/payload-revalidate` — declared list scopes accept a `string[]` shorthand:
  `lists: { featured: ['featured', 'publishedAt'] }`. The `{ fields: [...] }` object form still
  works and remains the extension slot.

### Changed

- **BREAKING** `@pro-laico/payload-images` — the public surface is cut roughly in half. What
  examples and docs teach is untouched (`imagesPlugin`, `createImageFor`, `RESPONSIVE_IMAGE_SELECT`,
  `<ResponsiveImage>`, `getImageUrl`, `buildSrcset`); the removed names were internals leaking out:
  - `transform` config loses its duplicate/dead knobs — `transform.presetTemplates` (silently
    ignored; the top-level option always won), `transform.variantLimit` (duplicated the top-level
    option), `transform.sourceSlug` (a near-alias of `extendCollection`), and `transform.variantSlug`
    (renamed an internal cache collection). Use the top-level `variantLimit` / `presetTemplates` /
    `extendCollection`; the cache collection is always `generated-images`.
  - `buildSrcset` now takes an id **or a populated doc** and derives the width cap + cache-busting
    `v` token itself — `buildSrcset(doc, { aspectRatio: '16:9' })` is the whole call (returns `null`
    for an empty resource). The `sourceWidth` option and the lower-level pieces it made you thread
    (`buildVariantUrl`, `deriveVersion`, `stepWidths`, `DEFAULT_TRANSFORM_API_PATH`, `VersionSource`)
    leave `/utils/urls`.
  - `focalUI` absorbs `previewRatios` (`focalUI: { previewRatios: [...] }` replaces the top-level
    option); an array `pixelStep`'s widths now pass the endpoint's snap exactly, dropping the
    "multiples of 50" caveat and the `transform.dimensionStep` escape hatch.
  - The main entry stops exporting placeholder/preset internals nobody consumed (`coverCropWindow`,
    `cropBlurhashCoefficients`, `blurhashToPngDataUri`, `BLURHASH_QUALITIES`, `WEBP_QUALITIES`,
    `DEFAULT_BLURHASH_QUALITY`, `DEFAULT_PRESET_TEMPLATES`, `DEFAULT_VARIANT_LIMIT`,
    `IMAGE_RENDER_PROFILES_SLUG`, and the types `CropWindow`, `BlurhashRequest`, `BlurhashQuality`,
    `WebpQuality`, `PrewarmReason`, `ImageGetter`, `PresetTemplate` — use `PresetSpec`). The render
    contract + palette types (`PlaceholderQuality` / `PlaceholderFormat` / `ImagePalette` /
    `PaletteSwatch`) and `PREWARM_TASK_SLUG` stay; `ResponsiveImage` is now a named export only.

    _Migrate by:_ replacing any use of the removed knobs/exports with the top-level options and
    `PresetSpec` above, and importing `ResponsiveImage` by name.

- **BREAKING** `@pro-laico/payload-images` — the virtual `croppedBlurHash` field is now
  `placeholder` (the old name matched neither what it returns — a finished data URI for declared
  renders — nor the `<ResponsiveImage>` prop it feeds). The field is virtual, so nothing is stored
  under the old name. _Migrate by:_ updating any code reading `doc.croppedBlurHash` (selects via
  `RESPONSIVE_IMAGE_SELECT` already carry the new name), then regenerating your payload types.

- **BREAKING** `@pro-laico/payload-images` — the default `pixelStep` is now a conventional width
  ladder (`[640, 750, 828, 1080, 1200, 1920, 2048, 3840]`, next/image's deviceSizes) instead of a
  dense 50px grid: a wide original emits ~8 `srcset` URLs per read instead of ~82, and the
  stored-variant space per image shrinks accordingly. Freeform widths still snap to the 50px
  anti-DoS grid. _Migrate by:_ nothing required — old variant files remain valid; pass
  `pixelStep: 50` to restore the old dense behavior.

- **BREAKING** `@pro-laico/payload-images` — replacing an image's bytes under the same filename
  (`overwriteExistingFiles`, the admin crop tool) now purges stale variants and busts caches:
  `filesize`/`width`/`height` participate in the variant identity, the cache key, and the `v=`
  version token in lockstep. _Migrate by:_ nothing required — existing cache keys and version
  tokens change once on upgrade; variants regenerate on first request (or next prewarm) and CDN
  caches bust once.

- `@pro-laico/payload-images` — `generated-images` read access now requires an authenticated user
  AND defers to the source collection's read access (re-rooted through the `source` relationship),
  so a tenant-scoped or owner-only source policy protects the cached variant docs and bytes too —
  previously any logged-in user could read every variant. Override stays available via
  `generatedImagesOverrides.access.read`.

### Removed

- **BREAKING** `@pro-laico/payload-revalidate` — internal shapes are no longer exported from the
  package root: `createTags`, `readRevalidateMarker`, and the types `PayloadRevalidateMarker`,
  `ResolvedRevalidateOptions`, `CollectionSettings`. _Migrate by:_ replacing `createTags(prefix)`
  with `tagsFor(payload)` (prefix-safe); the lane-aware `revalidateDoc` / `revalidateList` /
  `revalidateGlobal` busters are almost always the better tool, and nothing else had a supported use.

### Fixed

- `@pro-laico/payload-images` — full audit-findings pass: the fallback picker no longer serves
  cross-crop-family or hotspot-mismatched stand-ins (ratio-drift gate, persisted `windowed` render
  path, webp only for webp-capable clients, achievable-width floor for cropped sources, png-quality
  tie-break); transform cache misses no longer hold original Buffers while queued and same-key
  requests coalesce across the endpoint AND the prewarm job through the deferred-persist window;
  the prewarm recorder no longer drops or double-counts observations under concurrent flushes; a
  save landing while a pending prewarm job is picked up re-defers that job instead of stranding the
  new identity; `prewarm.formats` is validated against `transform.formats`; `buildVariantUrl`
  accepts numeric ids and never emits `h=0`; `imagesOverrides` / `generatedImagesOverrides` can no
  longer desync internals via `slug`; `extendCollection` throws a plugin-attributed error on
  field-name collisions; `imageFor()` resolves `null` instead of rejecting when the plugin isn't
  registered; the SSRF guard catches IPv4 addresses smuggled in IPv6 literals
  (`::ffff:169.254.169.254` and hex/compat forms); `readPluginMarker`, the marker types, and both
  collection slugs are now exported.

- `@pro-laico/payload-images` — a read that declared an **empty** render (`context: { image: {} }`,
  or a natural-ratio render with no `blur`) got the raw `sm` blurhash as its `placeholder` instead
  of a data URI; `<ResponsiveImage>` then painted the hash as a CSS `url()`, firing a garbage
  request per image (`GET /LJJtSD~p…` → 404). Any declared render now answers with a paintable data
  URI, and `<ResponsiveImage>` refuses to paint a non-URI placeholder.

- `@pro-laico/payload-images` — the admin Presets panel read the `presets` array through
  `useField(path)`, whose value on a loaded doc is the row *count*, not the rows: saved presets were
  invisible after reload. The panel now reads and mutates rows through the form's rows API
  (`useAllFormFields` + `addFieldRow` / `removeFieldRow`), so add → save → reload → remove
  round-trips.

- All packages — every editor-facing collection (Images, Icons, Icon sets, Fonts, Mux videos) and
  the internal asset caches now set `admin.enableListViewSelectAPI: true`, so the list view queries
  only the columns it renders instead of whole documents — a real win on the large variant-cache
  tables. Custom thumbnail cells that read non-column fields keep working via `forceSelect`.

### Docs

- New docs-wide `<Flow>` process diagrams — a read-only React Flow canvas (data-driven nodes/edges,
  themed light/dark, pan/pinch-zoom) with 10 flows across 6 plugins where the docs narrate a
  process (transform pipeline, revalidate read/write loops, font subsetting, seed sequence, …).
- Readability refactor — split the plugin docs into focused pages with a per-plugin Reference and a
  shared Conventions page.
- Accuracy audit — fixed 22 doc/source mismatches across 5 plugins.

### Upgrade notes

1. Run `pnpm install` (or your package manager's equivalent) to pull the new versions.
2. `@pro-laico/payload-images`: rename any `doc.croppedBlurHash` reads to `doc.placeholder`, import
   `ResponsiveImage` as a named export, and swap the removed `transform`/`buildSrcset` knobs and
   internal exports for the top-level options and `PresetSpec` (see Changed), then **regenerate your
   payload types**.
3. `@pro-laico/payload-revalidate`: replace `createTags(prefix)` with `tagsFor(payload)`.
4. No data migration is required — existing image variants stay valid; a byte-replaced image's
   caches bust once and its variants regenerate on first request.

## [0.2.0] - 2026-07-09

### Added

- `@pro-laico/payload-revalidate` — surgical Next.js cache revalidation for Payload (App
  Router, Cache Components): auto-attached hooks that bust exactly the tags a change touches
  (doc tags always, scoped list tags only when a declared field or membership changes, draft
  saves only the draft lane), atomic `cacheDoc` / `cacheIds` / `cacheGlobal` read helpers
  that keep references id-keyed and walk fetched values to tag every embedded doc, join-aware
  membership busts (`{child}:join:{on}:{parentId}`), a schema-derived dependency map at
  `GET /api/revalidate-map` (rendered by `@pro-laico/payload-dev-tools` at `/dev/revalidate`),
  and one precise flush at the end of a `@pro-laico/payload-seed` run. Requires `next >= 16`
  with `cacheComponents: true`. Adds the `revalidate-sandbox` example and a docs page.
- `payload revalidate-map` — a `@pro-laico/payload-revalidate` CLI (Payload custom bin) that
  prints a project's cache dependency map — tag vocabulary, per-collection blast radius, and
  the full reference graph — as Markdown or JSON, straight from the config with no server
  booted. Handy for a committed `REVALIDATION.md` or as context for an AI working in the repo.
  Exposed programmatically as `renderRevalidateMap(buildStaticInspection(config))`.

## [0.1.0] - 2026-07-02

### Added

- `@pro-laico/payload-dev-tools` — build Payload projects faster: a floating dev toolbar,
  `/dev` pages inside your app (one catch-all drop-in file via `createDevPage`), cookie-staged
  A/B test and header/footer variant previews (`defineTest` / `resolveDevChrome`), and a
  machine-readable app snapshot (`GET /api/dev`) for AI agents. Dev-only — disappears in
  production. Adds a docs page.
- `@pro-laico/payload-fonts` — custom fonts for Payload: a Font typeface collection that
  subsets uploaded files (including italics) to served WOFF2s, an optional active-font
  global, an export endpoint + `payload-fonts-download` CLI that writes the active fonts to
  disk for `next/font/local`, and declarative seeding. Adds the `fonts-sandbox` example and
  a docs page.
- `@pro-laico/payload-icons` — SVG icons for Payload: an Icon upload collection that
  optimizes and sanitizes SVGs on save (svgo + viewBox tightening + `currentColor` theming),
  a drop-in `<Icon name>` server component that inlines the SVG, a `payload-icons-scan` CLI,
  and one-line declarative seeding via `@pro-laico/payload-seed`. Adds the `icons-sandbox`
  example and a docs page.
- `@pro-laico/payload-images` — on-demand image optimization for Payload: an Images upload
  collection that stores only the original, a Sharp transform endpoint (focal-aware crop,
  format negotiation, built-in LQIP placeholders), a durable variant cache with two-way
  purge, an admin focal-point picker, and a responsive `<ResponsiveImage>` component. Adds
  the `images-sandbox` example and a docs page.
- `@pro-laico/payload-mux` — Mux Video for Payload: a `mux-video` collection that uploads
  directly to Mux, public or signed playback, virtual playback/poster/gif URLs, two-way
  delete, an admin uploader with list-view previews, and `mux/upload` + `mux/webhook`
  endpoints. Ported from `@oversightstudio/mux-video` (MIT). Adds the `mux-sandbox` example
  and a docs page.
- `@pro-laico/payload-seed` — type-safe database seeding: `seed.ts` files with typed
  cross-file `ref()` / `asset()` references, dependency ordering, media uploads, a
  `POST /api/seed` endpoint + admin button, and a `SeedRegistry` injected into
  `payload-types.ts`, all behind an `ENABLE_SEED` kill switch. Adds the `seed-sandbox`
  example and a docs page.
- Initial monorepo scaffold: pnpm workspaces + Turborepo, Biome (144-col, import
  organizing off), shared `tsconfig.base.json`, swc package builds, lockstep release
  tooling (`tools/releaser`) with a tag-triggered npm publish workflow, and a
  fumadocs documentation site.
