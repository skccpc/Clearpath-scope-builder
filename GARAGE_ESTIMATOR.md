# Fast Estimator: detached garages first (spec, in progress)

Branch: `feature/garage-estimator`

A click-through page for sales to quickly estimate a detached garage. The
inputs fill a copy of the Google Sheet estimate template, and the garage
scope template is adjusted to match, producing a Scope Builder project.

## Decided

- **Sheet integration: Google Apps Script web app.** The site posts the
  inputs to a script that copies the template, writes the inputs, and returns
  the new sheet's link plus its totals. There are no new OAuth scopes on the
  site's Google sign-in and no Google app verification.
- **Scope base: the saved template "2-Car Detached Garage"** (admin Templates
  screen, Supabase `library_sections` id `__template_mx7ywp3k_e6srt5`), not
  the built-in `garage` entry in `PROJECT_TEMPLATES`. Load it with
  `cpGetTemplate(id)` and adjust a deep copy (see "Scope mapping" below).
- **Output: a new Scope Builder project** with the adjusted garage scope and
  price filled in, linked to the filled-in estimate sheet copy.

## Built so far

Built as a generic **Fast Estimator** so other project types (kitchen, master
bath, …) can be added later without page code changes.

- `estimators/garage.js`: everything garage-specific, as data. Steps, fields,
  options, defaults, and the scope edits each answer makes. Placeholders are
  marked `TBD`. The shape is documented at the top of the file.
- `FastEstimator.jsx`: generic. `buildEstimateScope(type, scope, answers)`
  (template + answers → adjusted scope plus a change log) and the page: a type
  picker (skipped while only one type exists), a built-in Client step, the
  type's steps, a built-in Review step, and Create Project.
- `app.jsx`: a Home screen (default view, cards in `HOME_TOOLS`) branches to
  Scope Projects (`?view=projects`), the **Fast Estimator**
  (`?view=estimator`) and Templates.
- `index.html`: loads each `estimators/*.js` file, then `FastEstimator.jsx`.
- Answers are saved on the project as
  `info.fastEstimate = { type, answers, templateId, createdAt }`, ready for the
  sheet step. **Not built yet:** the Apps Script and Google Sheet link, and
  pricing.
- No AI runs in the app. Answers map to scope edits by fixed rules, so the
  same answers always give the same scope.

### Adding a project type later

1. Save the type's starting scope as a template (admin Templates screen).
2. Copy `estimators/garage.js` to e.g. `estimators/kitchen.js`; set `id`,
   `label`, `labelPlural`, `projectType`, `templateId`/`templateName`,
   `sheet`, `defaults`, `steps` and `edits`.
3. Add `<script src="estimators/kitchen.js"></script>` to `index.html` next
   to the garage one.

With two or more types the estimator opens on "What are you estimating?" and
the "detached garages only" note disappears by itself. `hidden: true` keeps a
half-built type out of the picker.

## Where the estimate sheet goes (Drive)

Projects already get a Drive folder from an existing automation (seen
2026-12-14):

- Parent folder: **"0 - Sales & Estimating Phase"** (id
  `1GeNsuJC1Ky0v4gzOoFbmlBJoEm6c6BWa`, owned by the sales account).
- One folder per client, named `Last, First` (e.g. "McCambridge, Kevin") or
  just `Last` (e.g. "Diaz").
- In it the automation puts `<folder name> - Consult Notes` (.docx) and
  `<folder name> - Estimate`, a copy of the general estimate template.

The Fast Estimator adds its sheet **to that same folder**, alongside the
general estimate (two estimate sheets for now; reconciling them is later
work):

- Name: `<folder name> - Garage Estimate (Fast Estimator)`.
- Copied from the garage estimate template, then the inputs are written in.

**Matching the folder:** client names typed in Scope Builder won't reliably
match folder names ("Kevin McCambridge" vs "McCambridge, Kevin"). Plan: on
the Client step, the page asks the Apps Script for the folders in "0 - Sales
& Estimating Phase" and sales **picks the folder** from a searchable list,
pre-filtered by the last name they typed. The folder id is saved on the
project (`info.fastEstimate.driveFolderId`) so the sheet and any later
re-run land in the same place.

**No folder yet (decided 2026-12-14): create it.** If sales finds no match in
the picker, they choose "Create new folder" and the Apps Script makes one in
"0 - Sales & Estimating Phase", named `Last, First` from the client name
(confirmed by sales before it's created), then adds the garage sheet there.
Only the garage sheet goes in; the Consult Notes doc and general Estimate stay
the intake automation's job.

**To check with the intake automation:** whether it looks for an existing
folder before making one. If it doesn't, a Fast Estimator client who later
goes through intake would end up with two folders. Fix it there (reuse a
folder with the same name) rather than in the Fast Estimator.

## Sheet template

"2-Car Detached Garage Estimate Template" (Google Sheets, owner: Jiya).
Id `1niBZJs95sHvcSRk2NJU7n_KBaRperlsntN-b90cmNS8`.
Current defaults: 24'x24', two 9'x7' doors, two 3'x5' windows, one 3/0 man
door, 2' block, 10' walls, 8/12 roof, Hardie with brick skirt, paintable B&B,
unconditioned. Inputs today are hand-typed quantities on the `Estimate` tab
(col E) and dimensions on `Takeoffs`.

**Still being finalized.** Don't hard-code cell addresses until it settles.
Ask for a dedicated `Inputs` tab (named ranges) that the rest of the sheet
reads from, so the script writes to one stable place.

## Inputs (click-through steps)

1. **Size**
   - Car count: 2 / 3 / 4, each with a standard size, **or**
   - Custom size: width x depth
2. **Overhead doors**
   - Count
   - Size
   - Premium or standard
   - Upgraded motors or standard
3. **Floor**: epoxy options (none / options TBD)
4. **Bonus room above**: none / unfinished / finished
5. **Bathroom**: none / powder bath / full bath
6. **Side shed-roof porch**: yes / no (size TBD)

## Scope template: what it includes today

Read 2026-12-11. Included lines by section (C = custom line):

- **Preconstruction** (6/8): planning and permitting, site visits, 16 hr
  design, design overage note, survey (`preconstruction_5`), building permit
  (C `1796327434971`).
- **Site Prep** (5/5): protection, cleanup, dumpster, adjacent protection,
  restroom.
- **Earthwork**: standard excavation limits and exclusions, rough grading
  (C `1796327434972`).
- **Foundation** (4/4): footings, CMU block up to 2' (`foundation_1`), slab,
  waterproofing and drainage.
- **Framing** (4/6): 2x4, walls, roof trusses or stick framing, sheathing.
- **Roofing**: Tamko Heritage shingles, underlayment and flashing, 6" gutters,
  vinyl soffit.
- **Exterior Finishes**: three "Option -" lines are all checked: Hardie w/
  Brick Skirt (`exterior_finishes_0`), All Brick (`exterior_finishes_1`), All
  Hardie (C `1796327434973`), plus caulking.
- **Windows & Doors** (custom section `custom_1778852511854`, 3/5): two 3'x5'
  windows and one man door (`_0`); **two Cloplay 9'x7' insulated steel doors
  with standard openers (`_2`)**; install and flashing (`_4`).
- **Insulation** (3/3), **Drywall** (Level 4 walls and ceiling).
- **Plumbing**: one line, "excluded". **HVAC**: one line, "excluded"
  (C `1796327434974`).
- **Electrical**: rough and final, standard devices, 100-amp sub panel
  (`electrical_9`), house service run excluded (~$3,000, `electrical_12`),
  up to 4 shop lights plus exterior lights (C `1796327434975`).
- **Interior Trim**: baseboard and casing. **Paint**: interior drywall and trim.
- **Flatwork**: trowel-finished slab; drive and apron excluded.
- **Closeout** (3/3).
- **Assumptions** (custom section, 5/5): site plan and setbacks, level site
  with up to 2' foundation, permit included but not HOA or variance, match not
  guaranteed (initial), **"Garage is unconditioned space."**
- Not used: fireplace, cabinetry, countertops, appliances, tile, flooring.
- The template also has `allowances`, `addOns`, `requiredItems` and
  `exclusions` (standard list).

## Scope mapping (draft)

How each input changes a copy of the template. Rewrites replace the line's
`text` and keep its id.

| Input | Scope change |
|---|---|
| Car count / size | Rewrite the size wherever it appears (assumptions, and a new "Garage approx. W' x D'" line in Framing). Swap the "2-Car" wording in the project name. |
| Door count, size | Rewrite Windows & Doors `_2`: "N Cloplay W' x H' …". |
| Premium doors | Same line: premium door model/description instead of "white insulated steel". |
| Upgraded motors | Same line: "with upgraded [motor] openers" instead of "standard openers". |
| Exterior / siding | Uncheck the two "Option -" lines not chosen. *Not on the input list yet, but the template expects one choice.* |
| Epoxy floor | Rewrite Flatwork's slab line to add the epoxy system, or add a line; "none" keeps trowel finish. |
| Bonus room: unfinished | Add framing lines (floor system, stairs, attic trusses or 2nd floor walls), roof/wall height note; keep drywall garage-only. |
| Bonus room: finished | As unfinished, plus insulation, drywall, trim, paint, flooring and electrical for the room; replace "HVAC excluded" with a mini-split line; rewrite the "unconditioned" assumption to "garage unconditioned; bonus room conditioned". |
| Powder bath | Replace "Plumbing excluded" with rough-in and fixtures lines; check tile/flooring, trim door, exhaust fan (electrical); note water and sewer connection to the house as excluded or an allowance. |
| Full bath | Powder bath plus shower/tub, more tile, water heater. Likely needs conditioning (HVAC line), so the "unconditioned" assumption changes. |
| Side shed-roof porch | Add lines in Foundation (porch slab or piers), Framing (shed roof, posts), Roofing (porch roof), Paint/Exterior (posts, ceiling). |

## Open questions

- Standard dimensions for 2, 3 and 4 car garages.
- Door sizes offered and the premium and motor upgrade prices.
- Epoxy floor options and pricing.
- Porch sizing: fixed or entered.
- Bonus room: does it change wall height and roof pitch, stairs, HVAC?
- Baths: do they pull in plumbing, HVAC, tile and so on (sections not in the
  garage scope today)?
- Exact wording for each added or rewritten scope line in the mapping above
  (premium door model, motor upgrade, epoxy system, bonus room, baths, porch).
- The template has all three exterior "Option -" lines checked. Should
  exterior choice become an estimator input?
- Baths and a finished bonus room need sections the template leaves off
  (plumbing, HVAC, tile, flooring). Pull lines from the master library, or
  write garage-specific ones?
- Do windows, man doors, exterior/siding and electrical stay at template
  defaults, or become inputs later?
- Who owns and deploys the Apps Script, and where copied sheets are saved
  (Drive folder).
