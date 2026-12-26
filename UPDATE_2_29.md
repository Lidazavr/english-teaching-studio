# English Teaching Studio v2.29 — didactic marker pilot

## Installation

1. Back up the current GitHub Pages files and export the current private Unit 2 sequence.
2. Extract this cumulative website archive and replace matching website files in the same repository; leave unrelated files and CNAME intact. Hard refresh after publication.
3. Separately import OL1-U02_Sequence_v3_Didactic_Markers_Pilot.json inside Unit Planning. Choose Update sequence and preserve manual material links and completed material tasks. Do not publish this private JSON to GitHub.
4. No new Supabase SQL migration is required if the existing v3 setup is available.

## Pilot scope

- Optional didacticMarkers array on existing v3 checklist and Teaching Guide entries.
- Green marker = a coursebook, workbook or Lehrerband activity/recommendation covers the stage. It is not a judgement of quality or a completion check.
- Red marker with “Missing” and a short note = the required methodological stage is absent or not adequately addressed by the course. The note proposes a small addition, adaptation, or reuse of ETS material.
- Existing group progress, item IDs, counts, teaching group selection, manual link preservation, lesson plans, and materials-to-create IDs are unchanged. No new tabs, database columns, or checklist items.
- Three identified gaps: focused first-pass reading/listening for SB 34/2 and SB 38/1, and practice of core At break dialogue chunks (Quick Revision already exists in ETS).
- Source audit covered the supplied SB, WB and Lehrerband page images. For mediation, the original task includes a real communicative context and preparatory recommendation, so it is marked provided; the existing ETS extension worksheet still needs to be checked against the separate Grade 6 Unit 2 model before a fuller expansion is specified.
- Film Corner has source-confirmed Pre-, While- and Post-watching stages. Checkpoint self-assessment does not require full pre/while/post cycles.

## Tests

Standard Draft 2020-12 JSON Schema validation for old/new v3, actual runtime validation for v2 + old/new v3 (51 recognized material links each, 0 unresolved / warnings), invalid marker and missing-note rejection, stable checklist IDs and counts, same group-completion calculation, marker helper output and rendering wiring. The provided Chromium binary could not launch, so desktop/mobile browser layout and a live deployment were not tested. No production data was changed.
