# English Teaching Studio v2.27 — Unit Planning v3

## Install
1. In the **same, existing Supabase project**, SQL Editor → New query, run the separate UPDATE_UNIT_PLANNING_V3.sql (the text version contains identical SQL).
2. Extract this cumulative website archive and replace matching website files in the existing GitHub Pages repository. Keep unrelated files and any CNAME. Reload after publication (Ctrl+F5).
3. Open Teacher Workspace → Unit Planning. Existing v1 and v2 sequences are available immediately. No reimport is required just to use the new interface.
4. To populate Teaching Guide and response modes, import the new, full private Schema v3 **unit sequence JSON** prepared in the Unit Planning chat. Select Update sequence, leave preservation of manual material links and completed tasks selected, and review the IDs and links. The schema file itself is a contract, not an importable unit.

The migration replaces only the version check on ets_unit_sequences; it explicitly drops both known prior constraint names (including ets_unit_sequences_check) and allows versions 1, 2 and 3. It does not update or delete any records, create teaching groups, alter RLS or reset progress. Do not rerun earlier migrations after this one, as they might reintroduce a version restriction. Do not publish private unit sequences or SQL/TXT files in the public GitHub repository.

## Interface
- Two tabs at the top of each section: Section Overview (initial/default) and Lesson Plans. The last tab is remembered for each section during the current session. Detailed lessons are rendered only on the Lesson Plans tab.
- Teaching Guide and Exercise Checklist start expanded. Learning goals, text and language focus, exercise counts, teaching notes and preparation are collapsed. Their open states are remembered during the session.
- The guide displays items in the order supplied by the sequence JSON, with source, recommendation and references. No teaching recommendations are generated or inferred by the website.
- Response mode is the primary exercise badge; existing activityType remains as secondary information. Old v2 exercises display activityType without any assigned mode.
- Exact response-mode filter (oral / written / either / combined / receptive), plus Not specified (legacy) if the section has old unclassified exercises. Combine with Show remaining items only. Filter selections are remembered across tab switches, and the remaining filter remains group-specific.
- Progress counts and Reset checklist always refer to the full selected group and section, regardless of filter. Unit progress and all individual checklist marks still live in the existing group tables, separately from the sequence.

## Compatibility
Version 3 extends v2 only. The new schema requires sectionOverview.teachingGuide (one or more ordered entries) and a responseMode for every checklist item. Older JSON is read with its own original schema; no automatic conversion or guesses. For a v1 sequence, the Lesson Plans tab still contains the original lessons; its Overview has no invented checklist.
The import blocks downgrading an existing sequence from a newer schema and blocks missing existing section, lesson or checklist IDs when upgrading to v3. The update review lists new and removed checklist IDs; unchanged IDs retain existing group progress. All imported material-link resolution, editing and export features remain available.

## Validation
- Standard JSON Schema Draft 2020-12 validation: full actual Unit 2 v2, v1 derived for backward-compatibility checking, and a private additive v3 test copy with synthetic test-only fields. Removing those test fields recovers v2 exactly. Missing or invalid new v3 fields are rejected.
- The application validator recognizes all 51 catalogue links in the full 20-lesson, 90-item Unit 2.
- Integration test loads the actual HTML script chain into a simulated DOM and cloud: v1/v2/v3 import, only active overview or lesson tab, guide order/source/references, all modes and legacy fallback, combined filters, progress independent of filters, toggling, group switch, scoped reset, stable-ID checks and downgrade prevention.
- Archive checks confirm the prior Teaching Groups script-loading hotfix and byte-identical old schemas, group/cloud code, catalogue and other website components are retained. The test sequence is not in the release.
- The new SQL has not been run on the user's actual Supabase project, and the UI has not been visually tested in a live browser. Verify deployment and import after running the migration.
