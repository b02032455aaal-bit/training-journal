# Training Journal

Japanese personal training site. Vinext serves the journal shell from `journal.html`, static assets from `public/`, and a protected measurement API. The Sites build generates `dist/`.

## Source and scope

Source: https://intriguing-snake-5bf.notion.site/24829078737c47509997f047b063c847
Programs were checked on 2026-11-21. The November and December calendars were rechecked on 2026-12-12. No original Notion content was modified.

- Three programs and the weekly routine come from the 2026 Q3 section. Q4 had no program contents exposed.
- Program prescriptions use the stated set counts, not checkbox numbering (which is inconsistent on the source).
- The selected October and November calendar views contain 33 source pages: September spillover 2, October 22, November 9. Dates were verified against the rendered day columns. All 19 previously imported record IDs are preserved; 5 October and 9 November pages were added.
- Distinct source pages sharing a date/name remain distinct records. The November 9 page titled 朝 has no specified training type and is classified as 未分類.
- November 30 was a plan during the original import. No set information confirmed completion in the updated calendar, so it remains a plan. The untitled November 22 page has no set data and is excluded. December had no entries through the 12th.
- Source records have unknown duration and completed-set counts. They are not treated as completed detailed workout sessions.
- No archive outside the selected October/November calendar views is imported. All original information remains accessible via source links.
- Owner-only /api/workouts creates workout_records on first authenticated initialization and seeds 33 Notion records. Each browser merges training-journal-v1 once by ID; the original stays untouched. For other origins, export JSON there and import via Guide. Existing IDs including deletion markers win. Reload to refresh. Unfinished set checks stay local. No Notion write-back.
- JSON backup export/import supports user-created records. No authentication secrets or private integrations are embedded.

## Weekly reports and InBody

- Week starts on Monday in Japan. Count each recorded local workout once. Exclude rest, plans, future dates and unclassified source pages. Count matching same-day Notion titles once while preserving all source pages in the archive. Show distinct workout days independently.
- Cloudflare Access protects gym-tyo.com. Set ACCESS_ISSUER to the HTTPS team origin, ACCESS_AUD to the application audience tag and INBODY_OWNER to the permitted email using Worker secrets. Configure before deploying. Do not commit values. Restrict other routes and preview domains separately.
- Apply drizzle/0000_inbody.sql only for an empty database. The DB binding stores all measurements under owner-v1. No initial data secrets are needed. Import measurements privately after authentication checks. The workout log remains browser-local in this phase.
- Run node tests/owner.mjs using Node 24 for synthetic authentication and storage tests.
- The public journal's JSON backup contains local workout logs only. The separate InBody history requires the configured Cloudflare Access identity.
- Run node --check on public/app.js, public/data.js, public/progress.js and public/running.js. Check TypeScript and build before deploying. Exercise the public screen and responsive layouts in the managed preview.

## Exercise artwork and personal running — 2026-11-21

- All 12 strength exercise cards have illustrations appropriate to the movement. Superset art depicts both exercises. Nine new assets (eight strength illustrations and a treadmill runner) complement the existing three. See `docs/illustrations.md` for prompts and asset paths.
- A running view at `#programs/running` offers the user's 60-minute Zone 2 plan separately from the original Q3 pace-run guide. It is accessible from programs, home and the guide.
- User-provided figures: Zepp Zone 2 136–147 bpm, 145 bpm adjustment cue, cruise target 138–143 bpm, app-estimated LTHR 169 bpm, reported race peak/average 200/179 bpm, HYROX duration 1:20:48 and average run pace 4:30/km. These are labeled reported/app-estimated values, not independently measured physiology.
- The provided phase table (0–10, 10–35, 35–60 minutes) is used; 20/40 minutes are hydration checks, not phase boundaries. The user’s unsupported population rankings, inferred LTHR of 175–180 and guaranteed HR response claims are not presented as facts.
- Elapsed time and heart rate are manual inputs. There is no Zepp connection or automatic alert. The record form has a note template for actual average HR, time in the zone, first/second half HR and setting changes. It does not invent measured outcomes.
- Background references: [AHA target heart rates](https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/target-heart-rates/), [Polar factors affecting HR](https://support.polar.com/uk-en/heart_rate_based_training), [Polar lactate threshold measurement](https://www.polar.com/us-en/guide/heart-rate-data-analysis). Personal targets originate from the user, not these references.
- Verified syntax, preserved original prescriptions and IDs, record counts/types/planned status, phase boundaries, 136/145/147/148 bpm transitions and invalid HR inputs. Browser QA covers desktop and a 390px mobile iframe, exercise image loading, no horizontal overflow on checked views, set toggle/progress, rest timer, running controls and prefilled record dialog. Existing browser storage format is unchanged.

## Illustrated UI refresh — 2026-10-31

- Added three original, transparent training illustrations in `dist/assets/`: incline dumbbell press, lat pulldown, and barbell squat. They are used on the home page, program cards, and program detail headers.
- Added larger set controls, per-exercise completion states, an optional automatic rest timer, and a fixed session progress/save bar.
- Added a mobile bottom navigation, horizontally scrollable program choices that keep the selected card visible, a compact calendar with day details, and a mobile record list.
- Preserved the source prescriptions, imported records, and existing `training-journal-v1` localStorage format.
- Verified in the Sites managed preview at desktop and 390px iframe widths: illustrations, navigation, program switching, set progress, automatic rest timer, session save/reload/detail, calendar selection/month navigation, and record search. Confirmed no horizontal page overflow on the tested mobile views. The temporary QA record and mobile wrapper were removed before publication.

## D1 recovery
The Worker stores a SHA-256 checked snapshot of both application tables (including deletion markers and revisions) in training-journal-backups. Days start at 03:00 JST. Retry slots at 04:00 and 05:00 and authenticated app startup fill a missing snapshot. The last 30 successful days are retained. A failed check raises a Worker log error and an in-app warning on load. No email is sent. This is a separate database in the same account. Add external copies for account-wide incidents. Monitor size before 1,800,000 UTF-8 bytes per snapshot. Update backup and recovery code before changing the schema. Never commit exports.

Run node tests/backup.mjs to verify offline recovery. For an actual restore, use a private directory and Node 22.13+ with authenticated Wrangler. Replace the date with the snapshot day. Use a UTF-8 shell (PowerShell 7+ or bash).
```sh
mkdir -p private-backups
npx wrangler d1 execute training-journal-backups --remote --json --command="SELECT * FROM snapshots WHERE day='2026-12-12'" > private-backups/source.json
node scripts/restore-backup.mjs private-backups/source.json private-backups/recovered.sql
npx wrangler d1 create training-journal-restore
npx wrangler d1 execute training-journal-restore --remote --file=private-backups/recovered.sql
```
Only use a fresh empty recovery DB. Check COUNT(payload) for both tables against the printed counts, inspect dates and compare recent writes before any explicit binding cutover. Keep the original DB for rollback. Recreate any new indexes/triggers separately (the current schema has only primary keys).

## Mobile installation

Sign in at https://gym-tyo.com/ and open ホーム画面に追加 from the sidebar.
On iOS use Safari's share sheet and enable web app mode if offered.
On Android use the install prompt or Chrome's menu. An installed app
may require a fresh Access login. Save unfinished sessions before switching
browsing contexts because set drafts are local to each context.

The manifest link includes credentials for Cloudflare Access. Keep the manifest,
icons and service worker on the same origin. The service worker never writes
Cache Storage, never intercepts APIs or Access paths, and only returns a
self-contained rest timer on a failed network request to the journal root.
Authentication redirects and HTTP errors pass through. An online visit is
required to register the worker. Records require connectivity and owner
authentication. Reconnecting does not replay writes. Retry unsaved edits manually.
Run node tests/pwa.mjs for manifest, icon, route isolation and timer checks.

## Set logging and weekly analysis

At /#analysis, compare weekly training and daily-last InBody measurements aggregated to weekly means. The range ends today (Japan time) and starts on a Monday. Training frequency uses the existing weekly deduplication rules. Missing loads and body measurements stay missing. The two comparison endpoints are the first and last weeks containing both workout and measurement data. The current week can be partial.

The optional workout payload field exercises holds a list of {name, mode, sets} entries. Each set has {kg, reps, warmup}. Modes are total (total external weight), pair (one dumbbell multiplied by two) and added (external resistance only). Body weight is excluded. A warmup is retained but does not count toward volume, working sets or strength peaks. A program's completion checklist and target ranges remain in the legacy sets field. No planned values are inferred from these fields.

The three standard lifts use a rolling 28-day best for each week ending Sunday, or today in the current week. The sums for highest actual external weight and for estimated 1RM are independent. A sum requires three qualifying lifts. The application uses actual singles and the [Epley formula](https://www.rcp.ac.uk/media/j1llw4ul/pr_faqs_v51_aug_2025.pdf#page=18) for 2–10 repetitions, excluding added-only loads. These estimates do not imply a tested maximum.

D1 table layout, access checks and daily snapshots stay unchanged. A Notion supplement can only update exercises on the D1 copy of a completed classified seed, using its revision. It does not alter the source, create an additional session, or modify InBody. JSON exports still contain only local-origin sessions. Use D1 backups to restore the Notion supplements.

Run node tests/analysis.mjs, node tests/owner.mjs, node tests/backup.mjs and node tests/pwa.mjs before release.
