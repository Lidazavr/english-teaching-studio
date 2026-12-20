# English Teaching Studio – data-only import format (v1)

The first importer supports vocabulary sets. A package is a ZIP archive named
`Topic.ets.zip`. Do not extract it before importing. It contains a root
`manifest.json` and optional JPG, PNG or WebP images under `media/`.
ZIP entries may be stored or deflate-compressed; stored is recommended for
maximum compatibility. No HTML, scripts or executable files are accepted.

Example:

```json
{
  "format": "english-teaching-studio",
  "version": 1,
  "type": "vocabulary",
  "title": "School Subjects",
  "grade": 5,
  "source_type": "textbook",
  "textbook": "Orange Line 1",
  "unit": "Unit 2",
  "section": "Part A",
  "textbook_pages": "",
  "vocabulary_pages": "",
  "edition": "",
  "course": "ALL",
  "description": "Vocabulary for the lesson",
  "activities": ["cards", "picture_quiz", "recall", "complete", "word_list"],
  "items": [
    {
      "en": "Maths",
      "de": "Mathe",
      "example": "We work with numbers in Maths.",
      "cloze": "We work with numbers in ___.",
      "options": ["Music", "Geography"],
      "image": "media/maths.webp"
    }
  ]
}
```

Required fields: format, version, type, title, grade (5–9), items (1–80).
Each item requires en and de. Other fields are optional.

Source metadata (optional, backward-compatible with v1):
- `source_type`: `textbook`, `extra`, or `unassigned`. Without it,
  textbook is inferred only when a textbook name is supplied; otherwise unassigned.
- `textbook`: textbook title, required only when source_type is textbook.
  Orange Line is the default series; add other recurring textbooks by typing their titles.
- `edition`: edition or ISBN; optional.
- `unit`, `section`: lesson position, optional.
- `textbook_pages`, `vocabulary_pages`: exact page ranges from the user's textbook,
  optional text. Never invent them.
- `course`: `GK`, `EK`, `ALL` or empty.
- `source_note`: optional reference for extra materials. One-off activities
  from other series, films and holiday lessons use the extra category.
  
Example extra material: `"source_type": "extra", "unit": "Christmas", "source_note": "Film lesson"`.
Older sets can be classified using Edit details. No media re-upload is required.
The filter and group structure is derived from saved sets, so new recurring
textbook names become available after saving a classified set.
The English word is always the correct option. The options array supplies up
to two distractors; the player fills missing choices from other English words
in the set. Use distinct options appropriate to each word's context.
Picture quiz uses only pictured entries; complete uses only entries with
a cloze containing three underscores. Word list paginates at 16 entries.
Maximum archive size: 25 MiB. Maximum image size: 2 MiB. Use optimized WebP.
Media paths must be simple filenames directly within media/.
All user content is treated as text, never executed.

In the private My Vocabulary library, import the package, inspect metadata and
words, preview the activities, then save. The platform uploads referenced
images to the private teaching-media bucket and stores a vocabulary_set
record in teaching_materials. No new SQL migration is necessary for v2.14.
