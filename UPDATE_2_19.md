# English Teaching Studio — 2.19 cumulative update

Extract the archive into the existing English Teaching Studio repository, replacing matching files. Keep unrelated files and any CNAME. Commit and redeploy. Refresh the catalogue (Ctrl+F5), then use **Rescan and auto-link** or reconnect the common materials folder if requested.

## Corrected local filename matching

Screenshots showed Windows filenames with repeated extensions, e.g. `03. Exit Ticket – Last Weekend.pdf.pdf` while the catalogue expects `03. Exit Ticket – Last Weekend.pdf`. The updated matcher recognises repeated identical final extensions, including PDF, DOCX and image file extensions. It preserves the exact real path for opening and downloading and does not rename, move or upload files. An exact filename remains preferred if an exact and doubled variant coexist. Equally strong ambiguous variants still require confirmation. Existing manually saved links are preserved.

No catalogue data, folder hierarchy, or interactive lesson content changes.

## Verification

Tested all 214 catalogue paths for Grades 5–7 against canonical names, repeated and tripled extensions, mixed single/double extensions, and combined numbering/punctuation variations. All matched correctly. Also reproduced the individual file lists from the two screenshots: all ten doubly suffixed files matched their intended entries; the additional A5 variant was not substituted. Tested exact filename priority, tied ambiguity and preservation of Key files. Actual desktop files/browser permissions were not accessible; verify the result after deployment.
