# English Teaching Studio — 2.20 cumulative update

Extract the archive into the existing English Teaching Studio repository, replacing matching files. Keep unrelated files and any CNAME. Commit and redeploy. Refresh the catalogue with Ctrl+F5.

## Material Catalogue — List / Cards

- List is the initial default for quick lesson preparation. Every catalogue file has its own compact clickable row, with the original numbering, meaningful filename, format and copy-path action.
- Grouped by Unit, textbook section (including page references), and material category. Includes slides/preps, images, worksheets and keys, audio/video, and online activities. Online links repeated within one section are shown only once.
- Cards retains the existing detailed catalogue view and file expansion.
- Both modes use the current class, Unit, section, category and search filters; the list shows just the selected material type when a category is selected. Switching modes does not reset filters or reconnect the folder. The selected display mode is remembered in the browser.
- Clicking a file name uses the same local preview and file-matching logic as the previous version. No catalogue data, local paths, file mappings or interactive lesson content have been modified. Unmatched files still require selection as before.

## Verification

JavaScript syntax and automated DOM/controller tests passed for 116 Grade 5, 77 Grade 6 and 21 Grade 7 file rows, online links, filtering, view persistence, switching classes, direct PDF preview with a repeated extension, copying the real matched path, and empty-class fallback. The actual live website and desktop folder could not be visually tested in this environment.
