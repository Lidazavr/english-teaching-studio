# English Teaching Studio — 2.21 cumulative update

## Install
Extract the archive into the existing English Teaching Studio repository, replacing matching files. Keep unrelated files and any CNAME. Commit and redeploy. Refresh Material Catalogue with Ctrl+F5, then choose the common teaching-materials folder or the appropriate class folder and rescan.

## Final reviewed inventory (21 December 2026)

| Class | Textbook | Worksheet sets | Supporting files | Total local file entries |
|---|---|---:|---:|---:|
| 5 | Orange Line 1 | 48 | 24 | 116 |
| 6 | Orange Line 2 | 33 | 27 | 77 |
| 7 | Orange Line 3 | 26 | 25 | 68 |
| 8 | Orange Line 4 | 23 | 19 | 57 |
| Total | | 130 | 95 | 318 |

Grades 5 and 6 retain their catalogue data. Grade 7 adds 47 new local file entries, and Grade 8 adds 57 entries plus the existing New York vocabulary link. Grade 8 covers Zoom in and Units 1–3; the Unit 4–5 filters are ready for future materials. Non-selected Grundkurs materials are not included. Material selections and paths follow the reviewed inventory; the teacher confirmed manual copying complete.

The catalogue has the existing List/Cards views, searches, categories, links and read-only local file matching. The all-unit section filter now also includes sections outside the Grade 8 Zoom in introduction. The existing online lessons, cloud studios, saved file links and original matcher are preserved. No new lesson sequence feature is included yet; the indexed materials with tags and textbook references form its foundation.

The archive contains web code and the catalogue index, not the original lesson files kept on the PC/SSD. No database migration or upload of local lesson files is needed. As before, catalogue descriptions and relative filenames may be visible on a public hosted site. A separate JSON catalogue snapshot is available for future planning.

## Validation
All 318 expected paths are unique per class; every prior catalogue path is preserved. Verified exact path matching, doubled extensions and nested class-folder matching on all 318 synthetic paths. Simulated DOM/controller tests passed for all four class lists, Grade 8 Zoom in and Station 2 filters, search, List/Cards toggle and Grade 9 empty-state. JavaScript syntax checks passed. Chromium was unavailable, so live browser visual testing and actual PC/SSD access could not be verified; verify after deploying.
