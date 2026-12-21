# English Teaching Studio — 2.22 cumulative update

## Install
Extract the archive into the existing GitHub Pages repository and replace matching files. Keep unrelated files and any CNAME. Commit and redeploy; refresh the Material Catalogue (Ctrl+F5).

## Remember the local teaching-materials folder
1. Open Material Catalogue in Chrome and choose the common local teaching-materials folder once. The browser grants read-only access.
2. On reopening the catalogue, it restores the saved directory handle from IndexedDB and scans the selected class automatically if permission is still granted.
3. If Chrome needs permission again, click **Allow access** (no need to browse for the folder). When offered, select **Allow on every visit** to keep permission for future visits. This option may appear on the next visit after closing all tabs for the site, not on the first folder selection.
4. Use **Change folder** to choose a different folder or disk; **Forget folder** removes the remembered selection without deleting any files. Use the browser's site settings to revoke the site's permission itself.

The remembered folder belongs to the same browser profile and site origin, not your online account. Clearing site data, revoking permissions, using private browsing, or moving/disconnecting the directory may require reconnecting. Browsers without native directory handles use a session-only folder picker; persistent access is not available in that fallback. Only a browser-native directory handle is saved; contents stay on your machine, and no files or full OS paths are uploaded.

## Changes
The 318 material paths for grades 5–8, existing file matching, manual links, List/Cards views, online lessons and all existing modules are unchanged. The separate JSON snapshot does not need updating or uploading to make folder memory work.

## Validation
JavaScript syntax and simulated DOM/IndexedDB tests passed: restore with granted access, restore with permission prompt, denied permission and retry, change/cancel selection, forget, fallbacks and serialized memory transactions. All 318 previous matcher and rendering checks passed. Chrome's actual permission dialogs and PC file access must be checked after deployment; a live Chromium executable was unavailable in the test environment.
