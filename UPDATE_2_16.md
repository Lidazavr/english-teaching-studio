# English Teaching Studio — 2.16 cumulative update

This update retains the 2.15 catalogue and all existing platform pages, and improves the local SSD file resolver. Install the full archive as before by extracting and replacing the matching repository files. No Supabase migration is required.

## SSD access

- Select the class folder containing its numbered Unit folders under My SSD.
- Preview / Open first looks for the catalogue path or a previously saved file link. It also tolerates punctuation, spacing, leading zero and typical folder title differences, and checks the original filename in the appropriate folder when that match is unambiguous.
- If there is no unique match, the preview displays candidate files from the selected local folder. Search for the file and choose **Link file** once. The correspondence is saved as a relative path in browser storage, separately for the selected class/folder name. No file contents or associations are sent to Supabase or GitHub. Reconnect the SSD when requested; links persist in the same browser/profile/site origin unless browser storage is cleared or the folder name changes.
- After opening a file, choose **Choose a different file** if the match is incorrect. **Forget saved link** removes a saved correspondence. **Rescan folder** refreshes the candidate list after adding or renaming files.
- The catalogue doesn't claim every listed file exists on the SSD; optional workbook extracts may have been intentionally omitted. A file that was never copied cannot be opened, and Office/ZIP formats are not directly previewed.

Static catalogue descriptions and original filenames may be visible on a public GitHub Pages site; local file contents never leave the device through this feature.
