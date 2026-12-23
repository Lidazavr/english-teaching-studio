# English Teaching Studio — v2.23 cumulative update

## First-time setup (private Teacher Workspace)

1. In the **same Supabase project** used by Cloud Audio Studio and Cloud Vocabulary Studio, open **SQL Editor**, create a new query, copy the contents of the separately delivered **SETUP_UNIT_PLANNING.sql**, and choose **Run**. It creates a new dedicated table, ets_unit_sequences, and restricts access to the existing teacher account using Row Level Security. The migration does not modify existing audio, vocabulary, or storage tables. No new account or service is required.
2. Extract this cumulative website ZIP into the existing GitHub Pages repository, replacing matching files. Keep unrelated files and any CNAME. Upload/commit, redeploy and refresh with Ctrl+F5.
3. On the homepage choose **Teacher Workspace → Unit Planning**. Use the same teacher login as the existing cloud studios, if not already signed in.
4. Choose **Import JSON**, select the previously supplied agreed OL1-U02_Sequence(1).json from your computer, review 20 lessons and the material-link report, then choose **Import sequence**.
5. Opening the unit again will load it from your private account. New sequences can be added through Import JSON without GitHub updates. Export JSON to keep a local backup. Use Save changes after editing. Reimports show an update preview and can preserve manual material links and completed tasks.

Do not upload the actual sequence JSON to the public GitHub repository. The website archive contains the UI/code and public catalogue metadata only, not the private unit plan. The migration SQL is delivered separately and is run in Supabase, not hosted as part of the site.

## What's included
- Separate authenticated Teacher Workspace and Unit Planning pages, with a Materials to Create overview.
- Year-independent grade/unit/section/lesson navigation, compact overview and expandable lesson details, references, vocabulary, activities, competences, available materials, tasks and optional activities.
- Import/Export JSON v1, preview and checked counts, duplicate prevention, revision-filtered updates, editing lesson content/order, managing tasks and material links.
- All existing catalogue card IDs and 318 paths preserved. 318 persistent individual file IDs assigned exactly as in the v1 proposal; 18 existing homepage modules retain their original identities with canonical WEB IDs and aliases. The existing catalogue folder memory and matcher remain in place. The catalogue accepts ID-based deep links to a file preview, while online modules open normally in a separate tab.
- Existing student-facing interactive pages remain unchanged. No pupil data, calendars, grades, schedules or classroom-specific progress are stored.

## Validation
- The agreed first sequence validated against the original JSON Schema v1 and the application validator. 20 scheduled lessons, 7 sections, 19–20 recommended lessons, 51 recognized material links, 0 unrecognized, 8 material tasks, 15 optional activities. The original source JSON is unchanged. Normalization only resolves catalogue link IDs.
- The full agreed sequence passed import, duplicate prevention, rendering and reload in mocked DOM/cloud tests. A second synthetic sequence tested manual link replacement, lesson editing, save/update preservation and task overview.
- Identical original catalogue data except added file IDs, exact original module bank, all 318 previous matching/rendering checks and direct material-link preview checks.
- Mock Supabase auth, owner filter, optimistic revision conflict handling passed. SQL access rules have not been executed against your live project; actual browser rendering, Supabase permissions, and your PC folder access must be checked after deployment. No live Chromium executable was available in the test environment.
