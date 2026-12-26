# English Teaching Studio v2.30 — Grade 6 Unit Planning catalogue

Cumulative website update based on the current v2.29 didactic-marker pilot. Replace matching website files in the existing GitHub Pages repository with the contents of the archive. Keep unrelated files and any CNAME. Reload after publication (Ctrl+F5). No new SQL migration is required; existing v2.29 installation prerequisites remain unchanged.

## Grade 6 only
- Added Unit 4 — Food and drink (OL2-U04), Unit 5 — In the news (OL2-U05), Unit 6 — Goodbye Greenwich (OL2-U06). Titles were checked against the matching 2014 Klett Orange Line 2 table of contents (https://bridge.klett.de/EBK-E1XIIA3SNK/).
- The existing Unit Planning catalogue-based navigation now shows all six units, including those with no sequence. These show "No sequence imported" and support the existing Import JSON workflow.
- Only title and number are registered for the new units (section/material catalogue entries remain empty until their real materials are catalogued). No placeholder sequences or teaching content are supplied.
- Cache-busted the material catalogue script in both existing HTML consumers. No changes to layout, styles, import logic, JSON schema, cloud logic, storage, or existing materials, unit IDs and progress.

## Validation
- Catalogue deep comparison against v2.29: only the three Grade 6 entries added.
- Actual UI script chain with a simulated DOM and cloud: six Grade 6 entries before the new imports; expected empty-state text and Import JSON action; independent valid v3 test imports for OL2-U04, OL2-U05 and OL2-U06; all retained after refresh; existing Grade 6 sequence, revision, manual links and per-group checklist marks remained untouched. Other grades' navigation unchanged.
- v2.29 marker regression passed (optional marker schema, rendering, missing-note validation and group progress). v2.28 regression suite passed (v1/v2/v3 compatibility, existing material resolution, teaching guide links and card toggles, group progress).
- Test fixtures are not included in the release; no live account or Supabase database was changed.
