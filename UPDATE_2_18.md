# English Teaching Studio — 2.18 cumulative update

## Install

Extract into the existing English Teaching Studio repository and replace the matching files, including the new `material-catalog-matcher.js`. Keep unrelated repository files and any CNAME. Commit and redeploy. No database migration or catalogue data changes. The Grade 5–7 entries and existing interactive activities are identical to 2.17.

## One local root for all classes

Open Material Catalogue and choose **My local materials → Choose folder**. Select either the common directory containing all classes or an individual class directory. The catalogue scans the chosen directory, recognises subfolders such as `5. Klasse` or `Orange Line 1`, and uses the selected class's Unit folders. The selected root stays connected when switching class tabs within the current page session. If multiple possible copies of a class exist, select its class subfolder once. Subfolder preferences are remembered in browser storage. The browser may require reconnecting the main folder after a reload or on another device.

The scan checks existing saved links, numbered relative paths, matching Unit/section/type folders, canonical filenames, original filenames, and safe punctuation/numbering variants. Previously saved mappings can be reused after moving a matching folder from SSD to PC when the old relative file location still identifies it unambiguously. Results show matched catalogue files, cases needing a choice, and files not found. Use **Rescan and auto-link** after adding or renaming files. A file that has been renamed substantially or is absent may still need a manual link. The catalogue deliberately does not choose between duplicate or ambiguous candidates, or guess from a number alone. Manual selection is restricted to the chosen class scope, with filename search or a list of compatible files. Matching is read-only and local; no files are uploaded or renamed.

## Verification

Simulated the common root with all 214 expected file paths across Classes 5–7. All 116, 77 and 21 expected paths respectively matched; changing folder numbering, punctuation and leading zeroes also matched all. Using original filenames, 114 of 116 Grade 5 paths matched (two ambiguous duplicates deliberately remained for review), all 77 Grade 6 and all 21 Grade 7 matched, with no incorrect links in the test. Verified old saved link portability, isolation from a different class, rejection of duplicate candidates, and switching class tabs without reconnecting the root. JavaScript syntax checked. Actual desktop folder contents and browser permissions are not accessible in the build environment; confirm the scan result after installation.
