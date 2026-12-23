# English Teaching Studio — v2.26 (Teaching Groups)

## Upgrade from v2.25
1. Open the **same Supabase project**, SQL Editor → New query. Run the separate UPDATE_TEACHING_GROUPS.sql (or copy the identical .txt file using a text editor). The migration is transactional and assumes v2.25 has already been applied.
2. Extract this cumulative website archive into the existing GitHub Pages repository and replace matching files. Keep unrelated files and any CNAME. After deployment, reload the site (Ctrl+F5).
3. Teacher Workspace → Teaching Groups. Create groups such as 5/1 and 5/2, choose grade and school year. Use Open planning or go to Unit Planning and choose the group in Unit 2.
4. If there are old unassigned marks for a unit, select the appropriate group and use Assign to selected group. Confirm the label before proceeding. The transfer is one-time per unit and merges without overwriting existing marks. The original source rows remain in the database, read-only. There is no automatic copy to other groups.

**Do not publish private sequence JSON or migration SQL/TXT in the public GitHub repository.** No sequence reimport is necessary if the v2 unit is already imported. Do not edit marks with the old v2.25 UI after running the migration; its old checklist table becomes read-only.

## Groups and checklist
- One shared sequence per unit. The selected group only changes the checklist marks and progress.
- Active groups are filtered by the unit's grade; the last selection is remembered locally in this browser, per teacher and grade. Marks are saved in Supabase. If no group is selected, methodical content remains available and progress controls are disabled.
- Stable UUIDs retain history after renames. Each group has a grade and academic year (e.g. 2026/2027); the year is editable, grade is fixed on creation to avoid transferring progress between grades. Names may be reused across school years. Archive/restore instead of deletion.
- Counts reflect current checklist IDs (including reserve items); each section and unit show completed/remaining progress. Show remaining items only and Reset checklist apply to the selected group. Reset requires confirmation and only affects the selected section.
- Existing marks survive imports that preserve stable IDs. Archived groups are hidden in the active selector; their history is retained and becomes available again on restore.
- JSON Schema v1 and v2, methodical content, materials catalogue and original lesson details are unchanged. No group IDs or checklist marks go into the sequence JSON.
- RLS, explicit owner constraints, grade constraints and group-scoped writes use the existing teacher authentication. Legacy transfer is an atomic database function with restricted execute permissions.

## Validation
Automated mock DOM and cloud tests used the supplied actual Unit 2 v1 and v2 (20 lessons, 90 checklist items, 51 catalogue links), independently exercised two grade-5 groups and verified selection persistence, counts, filters, reset isolation, failed write/reset handling, group lifecycle, one-time explicit assignment of legacy marks, reimport, stale asynchronous load protection, and old lesson/material details. The API tests checked scoped queries/writes, pagination, and authentication. The database migration has not been executed against a live Supabase/PostgreSQL project; the actual deployed website has not been visually tested. Verify those in the existing project after deployment.
