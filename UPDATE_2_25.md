# English Teaching Studio — v2.25 (Section Overview & checklist)

## Upgrade from v2.23 / v2.24
1. Open the **same Supabase project**, SQL Editor → New query. Run the separate `UPDATE_UNIT_PLANNING_V2.sql` once. The existing `ets_unit_sequences` table is retained, and its content constraint accepts schema versions 1 and 2. A new private checklist table is created, with access restricted to the same teacher account. No existing plans, catalogue records, manual links, or audio/vocabulary tables are deleted. This migration assumes the v2.23 setup has already been run.
2. Extract this cumulative website archive into the existing GitHub Pages repository and replace matching files. Keep unrelated files and any CNAME. After deployment, reload the site (Ctrl+F5).
3. Teacher Workspace → Unit Planning → Import JSON. Select the provided private `OL1-U02_Sequence_v2(1).json` and choose **Update sequence** if the old Unit 2 has already been imported, otherwise **Import sequence**. Leave preservation of manual material links and completed material tasks selected unless you intentionally want to replace those.
4. Choose a section (for example Station 1). The Section Overview is the default view; Unit overview remains available, and Detailed lesson plans expands the original lesson cards.

**Do not publish the private sequence JSON or the migration SQL in the public GitHub repository.** The site only includes structural schemas, not the actual unit plan.

## Checklist
- Exercises grouped by Core, Flexible and Reserve; SB/WB references, activity type, brief description, linked lesson numbers and distinct Lehrerband/Teacher proposal labels. Numbered and unnumbered exercise counts are shown separately using the imported overview.
- Checked marks save automatically to Supabase, independently of lesson edits and revisions. The remaining filter and completed/remaining counts refer to all checklist items, including optional reserve entries. Failed marks roll back and show a retry message.
- Reset checklist asks for confirmation, then resets only that unit's selected section (not the sequence, materials or other sections).
- Marks survive reopening and sequence updates if checklist item IDs remain unchanged; new IDs start unchecked. Keep IDs stable in future JSON files. Completion state is deliberately not included in exported sequence JSON.
- Schema v1 units remain importable and readable, with full lesson plans and a message that Section Overview requires v2. Importing an older v1 file over an existing v2 unit is blocked to prevent losing its overview.

## Validation
Both supplied schemas and sequences passed structural and application validation. The v2 document is identical to v1 outside schemaVersion and the seven new sectionOverview objects: 20 lessons, 90 checklist items (71 core, 13 flexible, 6 reserve), 51 recognized catalogue links, 8 material tasks, and 15 optional activities. All section exercise counts match their supplied checklists. Mock UI tests exercised v1→v2 import, duplicate prevention, reimport with stable IDs, mark/unmark, filter, failed write/reset rollback, cancel/reset without affecting other sections, reload, old lesson/material details and missing checklist storage. Mock cloud tests confirmed paginated checklist loads and owner/unit/section filters. No SQL was executed in the user's live project and no live visual browser rendering is claimed. The previously approved E favicon remains on every page.
