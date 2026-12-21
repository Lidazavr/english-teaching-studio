# English Teaching Studio — 2.17 cumulative update

## Install

Extract the full archive into the same repository/folder that already hosts English Teaching Studio, replacing files with matching names. Keep unrelated files and any CNAME. Commit and deploy as before. No database or Supabase migration is required. Existing interactive pages and the Grade 5 catalogue data are unchanged.

## Material Catalogue

| Class | Textbook | Worksheet sets | Supporting files | Existing online links |
|---|---|---:|---:|---:|
| 5 | Orange Line 1 | 48 | 24 | 7 |
| 6 | Orange Line 2 | 33 | 27 | 8 |
| 7 | Orange Line 3 | 8 | 6 | 0 |

Grades 6–7 are newly indexed. Grade 6 has material for Units 1–3. Grade 7 has the materials reviewed so far in Units 1, 2 and 4; the other unit filters are ready for future additions. Grade 7 unit names are thematic labels based on the provided planning overview, not confirmed official folder titles. Grade 8/9 catalogue records are not added yet. Existing online activities remain available. Skills belong to Extra Activities.

Each worksheet set has its associated keys and related supporting files under the same title where applicable. Textbook references, tags and descriptions help prepare a later teaching sequence. Seasonal independent lessons remain under the agreed Extra Activities sections. No lesson sequencing feature was added in this release.

## Connect materials on your PC or SSD

Choose **Material Catalogue**, select the class, and under **My local materials** select the class folder directly containing its numbered Unit folders. The selected location may be on the working computer or an SSD. Reconnect after reloading or switching class as required. Relative paths, original filenames, fallback file selection and saved links use the same resolver and browser storage keys as 2.16. If the SSD backup mirrors the computer folder, the relative catalogue paths remain the same; folder name or file differences may require relinking. Files are read only and stay local. Keep a separate backup, because the catalogue is not a storage or synchronization service.

PDF, image and supported audio/video previews use local files; Word, PowerPoint and ZIP entries can be saved as a copy or opened from their corresponding local location. If a file is missing, choose a matching candidate once. No original teaching documents or audio files from the local inventory are included in this archive. Catalogue titles, descriptions and relative filenames are visible on the site and may be public if the repository/site is public.

## Checks

All indexed paths are unique per class; every entry matches its unit, section and material folder. All online links resolve to packaged pages. The Grade 5 data is unchanged. JavaScript syntax, class selection/filter rendering, grouped worksheet/answer/presentation entries, original-filename matching and saved manual path mapping passed local simulated DOM tests. A full live-browser test was unavailable in the build environment; verify local file access in your actual browser after deploying.
