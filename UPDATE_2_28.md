# English Teaching Studio v2.28 — Unit Planning usability

Upgrade an existing v2.27 deployment by extracting this cumulative website archive and replacing matching website files in the same GitHub Pages repository. Keep unrelated files and any CNAME. Reload after publication (Ctrl+F5). **No new SQL migration is required** if the v3 migration has already been applied.

Then import the supplied full private OL1-U02_Sequence_v3_ETS_lesson_links(1).json via Unit Planning → Import JSON → Update sequence. Leave manual link/task preservation enabled. Do not publish the private sequence JSON to GitHub. JSON Schema version remains 3. Older v1/v2/v3 sequences remain readable.

- Teaching Guide entries accept optional unique lessonIds (stable lesson IDs in the same unit). When provided, compact links appear in the recommendation heading. Each label is calculated from the lesson's current one-based position in its section; the Lesson Plans cards use the same local numbering. If a lesson was moved to another section, that section name is included in the badge, and the link navigates there. Unknown IDs and duplicates are rejected.
- The link selects Lesson Plans, opens the target card, focuses its summary, and scrolls to it. Individual card state remains usable.
- One button on top of Lesson Plans says Collapse all whenever any card in that section is open, otherwise Expand all. It only changes outer lesson-card disclosures in that section. Nested disclosure states are preserved; individual cards remain independently operable.
- Neither navigation nor bulk disclosure writes classroom or sequence data. No database or progress changes. The supplied sequence differs from the previously approved v3 only by the 37 lesson links across 32 guide entries.

Validation: standard and application JSON validation, actual v1/v2/v3 data and supplied v3 file, unchanged existing IDs/content/51 recognized catalogue links, import over prior v3, link navigation and local numbering after reordering, cross-section move, focus/scroll calls, individual and bulk toggling, progress retained across unchanged groups. These were tested using the actual HTML/script chain with simulated DOM and cloud, not a live site or browser. The previous RLS, groups, sequence storage and material catalogue are unchanged.
