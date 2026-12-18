# CSV Schema Migration Plan

## Goal

Replace the current grid-style completion guide CSV with a sectioned CSV that separates program metadata, course information, and sequencing. The JSON produced by `parseCompletionGuide` must stay the same, so `pageBuilder.js` doesn't change. `upload.js` changes only to show errors (step 5).

## Problems with the current format

- Fields are found by position: a term label, then the next 12 rows, with each value one column right of its label.
- Course details and course placement are mixed together. Moving a course means moving a 12×2 block of cells.
- Empty course slots and empty `Certifications` rows exist only as padding.
- Labels are repeated in every block, and some have trailing spaces (`Course Length: `).
- Fields that hold lists need quoting because they use commas between items.

## New schema

One CSV file with three required sections, plus an optional `[unscheduled]` section, in this order. Each section starts with a marker row (`[program]`, `[courses]`, `[schedule]` or `[unscheduled]` in column A). The row after the marker is the section's header row. Blank rows are ignored anywhere. All cells are trimmed.

Fields that hold lists use `;` between items, so they never need quoting.

### `[program]`

Rows of field and value. Header: `field,value`.

| field                      | maps to JSON key                                               | notes                                                                  |
| -------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `program_name`             | `program_name`                                                 | required                                                               |
| `degree_type`              | `degree_type`                                                  | required                                                               |
| `program_start`            | `program_start`                                                | `Fall` or `Spring`; optional                                           |
| `program_track`            | `different_start_or_program_track`                             | optional                                                               |
| `days_and_times_listed`    | `days_and_times_listed`                                        | required; `TRUE` or `FALSE`, converted to a boolean                    |
| `icons_listed`             | `icons_listed`                                                 | optional; `TRUE` or `FALSE`, converted to a boolean. Blank shows icons |
| `shrink_to_fit_page`       | `shrink_to_fit_page`                                           | optional; `TRUE` or `FALSE`, converted to a boolean. Blank shrinks     |
| `years_valid`              | `years_valid`                                                  | optional                                                               |
| `degree_description`       | `degree_description`                                           | optional; text of the box at the bottom of the guide                   |
| `credit_hours`             | `credit_hours`                                                 | optional integer; needs `degree_description`                           |
| `unscheduled_credit_hours` | `unscheduled_credit_hours`                                     | optional integer of 1 or more; hours required from `[unscheduled]`     |
| `limited_enrollment_after` | `limited_enrollment` item in that season's last scheduled term | optional; year and season, e.g. `Year 1 Fall`                          |

### `[courses]`

One row per course. A course appears at most once per guide, so recommended scheduling details (preferred days and times) live here rather than in the schedule.

| column            | maps to JSON key  | type                     |
| ----------------- | ----------------- | ------------------------ |
| `code`            | `class_code`      | string; unique, required |
| `name`            | `course_name`     | string; required         |
| `credit_hours`    | `credit_hours`    | integer                  |
| `course_length`   | `course_length`   | string                   |
| `course_type`     | `course_type`     | list                     |
| `preferred_days`  | `preferred_days`  | list                     |
| `preferred_times` | `preferred_times` | string                   |

Empty cells are left out of the course object, which matches current behavior.

`preferred_modality`, `modalities_offered`, `other_sections_offered`, `offered_another_semester` and `notes` were in the original format but removed in step 6.5 because nothing on the guide used them.

### `[schedule]`

Course sequencing only. Header: `year,term,code`.

| column | values                                                 |
| ------ | ------------------------------------------------------ |
| `year` | positive integer (`1`, `2`, …)                         |
| `term` | `Fall 1`, `Fall 2`, `Spring 1`, `Spring 2` or `Summer` |
| `code` | a `code` from `[courses]`                              |

Row order is display order within a term.

### `[unscheduled]`

Optional. Courses students choose from to meet `unscheduled_credit_hours`. Header: `code`.

| column | values                    |
| ------ | ------------------------- |
| `code` | a `code` from `[courses]` |

A course can appear in `[schedule]` or `[unscheduled]`, not both. Row order is display order. These courses print at the bottom of the guide under a heading such as "Select 3 Credit Hours".

### Example (abbreviated)

```
[program]
field,value
program_name,Software Development
program_start,Fall
program_track,Web Developer Track
degree_type,AAS
days_and_times_listed,FALSE
icons_listed,TRUE
years_valid,2027-2028
degree_description,Associate of Applied Science
credit_hours,60

[courses]
code,name,credit_hours,course_length,course_type,preferred_days,preferred_times
IVYT 115,Student Success - Information Technology,1,8 Weeks,Core Course,Monday;Wednesday,5:00pm - 5:50pm
SDEV 120,Computing Logic,3,8 Weeks,Pre-Requisite;Dual Credit,Monday;Wednesday,6:00pm - 8:45pm

[schedule]
year,term,code
1,Fall 1,IVYT 115
1,Fall 1,SDEV 120
```

## JSON output contract (unchanged)

```
{
  program_name, degree_type, program_start,
  different_start_or_program_track, days_and_times_listed, icons_listed, shrink_to_fit_page, years_valid,
  degree_description, credit_hours, unscheduled_credit_hours,
  "Year 1": {
    "Fall 1": [
      { type: "course", class_code, course_name, credit_hours, ... },
      { type: "limited_enrollment", enabled: true }
    ],
    ...
  },
  ...
  unscheduled: [
    { type: "course", class_code, course_name, credit_hours, ... }
  ]
}
```

Rules to keep:

- Year keys are `"Year N"`, built from the `year` column.
- Years and terms appear in the order they first show up in `[schedule]`. The current format uses file order, and `pageBuilder.js` renders in insertion order.
- `[unscheduled]` courses go in the `unscheduled` array, after every `"Year N"` key. `pageBuilder.js` prints that group at the bottom of the guide, with a heading built from `unscheduled_credit_hours`.
- A `limited_enrollment` item is added only when `limited_enrollment_after` is set. It goes at the end of the last scheduled term in that season (for example `Fall 2`, or `Fall 1` if there's no `Fall 2`), because the guide prints both halves of a season as one block.
- `credit_hours` is converted to an integer. Anything that isn't a whole number is rejected (see step 5).

## Migration steps

### 1. Write the format spec for users

Add a short user-facing guide as the repo's `README.md`, covering the three sections, the `;` list delimiter, the allowed values for every fixed-list column, and a full example. Non-technical users will eventually edit these files, so use plain language and avoid JSON.

### 2. Convert the existing data

Convert `data/SDEV-AAS.csv` to the new format as `data/SDEV-AAS-new.csv`. Copy values exactly, including the existing typo "Software Resilince and Reliability" and the order of semesters in `offered_another_semester`, so the parity check in step 4 gives an exact match. Fix data issues in a separate change afterward.

There's only one data file, so convert it by hand. If more legacy files show up before the cutover, write a one-off converter that runs the legacy parser and writes the new format.

### 3. Update the parser (`scripts/convert.js`)

- Keep the existing `parseCsv` tokenizer.
- Add a section splitter. Walk the rows, start a new section at each `[name]` marker, treat the next non-blank row as that section's header, and collect the rows after it as records (header name → cell value).
- Build the program fields from `[program]` using the mapping above.
- Build a course lookup by `code` from `[courses]`, splitting list fields on `;` and converting `credit_hours`.
- Walk `[schedule]` in order, creating `"Year N"` and term entries as needed, and add the course, certification or limited-enrollment items.
- Detect the format. If the file has a `[program]` marker, use the new parser. Otherwise fall back to the legacy parser. Keep the legacy code path, renamed (for example `parseLegacyCompletionGuide`), until the cutover in step 6.

### 4. Check that output matches

Run the legacy parser on `data/SDEV-AAS.csv` and the new parser on `data/SDEV-AAS-new.csv`, and deep-compare the JSON. They must be identical, including key order for years and terms, with one expected difference: the legacy parser adds an empty array for every term block in the grid (e.g. Year 2 Summer), while the new parser only creates terms that have schedule rows. `pageBuilder.js` already skips empty terms, so remove empty term arrays from the legacy output before comparing. Then render both through `guide.html` and compare visually, including print preview.

### 5. Report errors in user terms

Users will see these errors, so each message should name the section and spreadsheet row, and say what was expected. For example: `Schedule row 14: course "SDEV 2555" is not listed in [courses].` or `Courses row 3, preferred_days: "Mon" is not allowed. Use one of: Monday, Tuesday, …`

Matching ignores case, spaces, hyphens and underscores. This applies to section labels, column headings, program field names, fixed-list values, and course codes used in the schedule. For example, `[Program]`, `Credit Hours`, `fall1`, `in person`, `true` and `sdev120` are all accepted. Values are converted to their standard spelling (`Fall 1`, `In-Person`, `SDEV 120`) so badges and labels still render correctly. Anything that doesn't match after that, such as `Mon` or `Fal 1`, is an error. Collect all errors in a single pass rather than stopping at the first one, so users can fix everything at once. Allowed values are listed in `README.md`.

Errors (stop and show the list):

- A `[program]`, `[courses]` or `[schedule]` section is missing, or sections are out of order. `[unscheduled]` is optional and comes last.
- A section has unknown, missing or duplicate header columns.
- A required value is missing (`program_name`, `degree_type`, `days_and_times_listed`, a course `code` or `name`).
- A value isn't one of its allowed values (`program_start`, `days_and_times_listed`, `icons_listed`, `shrink_to_fit_page`, `term`, `course_type`, `preferred_days`, `limited_enrollment_after`).
- `limited_enrollment_after` names a season with no scheduled courses.
- `year` isn't a whole number of 1 or more.
- `credit_hours` isn't a whole number.
- `unscheduled_credit_hours` isn't a whole number of 1 or more.
- `unscheduled_credit_hours` is set but `[unscheduled]` has no courses, or `[unscheduled]` has courses but `unscheduled_credit_hours` is missing.
- The `[unscheduled]` courses add up to fewer credit hours than `unscheduled_credit_hours`.
- Two `[courses]` rows share the same `code`.
- A schedule or unscheduled `code` refers to a course that isn't in `[courses]`.
- The same course is scheduled more than once, listed more than once in `[unscheduled]`, or both scheduled and unscheduled.

A course listed in `[courses]` but not used in `[schedule]` is fine and expected. `[courses]` tracks the program's full course set, including electives that aren't in the recommended sequence.

Making `days_and_times_listed` required replaces the current check in `pageBuilder.js`, which never fires because of `!daysAndTimesListed === null`.

`parseCompletionGuide` returns `{ data, errors }`. When there are errors, `data` is `null` and `upload.js` lists the errors in a panel under the drop zone instead of going to `guide.html`. The file input is cleared after each upload so the same file can be re-uploaded once it's fixed.

### 6. Cutover

- Remove the legacy parser and the format detection. A file without section labels now gets a single error saying it doesn't use the current template.
- Remove the unreachable `days_and_times_listed` check in `pageBuilder.js`, since the parser now requires that field.
- Update any upload page text or sample links so they point to the new format.

### 6.5 Audit for unused functionality

Done: removed the course columns the guide never displayed (`preferred_modality`, `modalities_offered`, `other_sections_offered`, `offered_another_semester`, `notes`) from the parser, `data/example.csv` and `README.md`. The guide data for the remaining columns is unchanged.

Review the "guide.html" file. Not sure what this was doing or if it's really even necessary. Is this what format.md was supposed to be documenting?

### 6.5.5 Fix awkward formatting of footer row

Done: the degree box at the bottom of the guide was a `certification` row in `[schedule]` (`2,Spring 2,certification,Associate of Applied Science (60 Credit Hours)`), but year and term never mattered for it. It now comes from two `[program]` fields, `degree_description` and `credit_hours`, and `pageBuilder.js` builds the "(60 Credit Hours)" text and renders the box once after all semesters. `certification` is no longer a schedule `kind`, and the `certification` item is gone from the JSON.

Done: `limited_enrollment` rows also moved out of `[schedule]`, into a `[program]` field, `limited_enrollment_after` (e.g. `Year 1 Fall`). `[schedule]` is now just `year,term,code`, with no `kind` or `value` columns. The JSON and `pageBuilder.js` are unchanged.

### 6.5.6 Add a way to add courses that can be slotted into any slot (no preferred term)

Done: selection-bucket courses live in an optional `[unscheduled]` section (`code` column), and `[program]` field `unscheduled_credit_hours` is how many hours students must complete from that set. Those courses print at the bottom of the guide under a heading such as "Select 3 Credit Hours".

### 6.6 Add option to hide icons row / inline badges

Done: `[program]` field `icons_listed` (`TRUE` or `FALSE`). `FALSE` hides the icon legend at the top of the guide and the badges on the right of each course row. Blank or omitted keeps the icons, which is the previous default.

### 6.6.6 Update README to reflect changes made

Refer to this plan and functionality. There is probably missing documentation. Keep it brief - users can always ask.

Also add link to running GH pages application.

Done: added the app link, upload and print behavior, and what `program_start`, `program_track`, `years_valid`, `days_and_times_listed` and `course_type` change on the guide.

### 6.6.9 Move shrink to fit to an option

Done: `[program]` field `shrink_to_fit_page` (`TRUE` or `FALSE`). Blank or omitted keeps the previous default of shrinking a shorter guide onto one letter-size page. `FALSE` keeps full size. The course limit is hardcoded at 26, counted across `[schedule]` and `[unscheduled]`. Past that, the guide stays full size and continues on the next page.

### 6.7 Add rendered examples.

Have full rendered PDF in the docs folder. Link to this. Use following options:

- show icons
- do not show dates
- shrink to fit

Really the date option is not preferred. Maybe it'd be good to show an example image in the readme showing the rendered file without dates, so that it doesn't look as cluttered.

### 7. Port all AAS courses from other planning program

Add all of these to the courses list in the data file.
Alphebetize the courses list.

## Out of scope

- An Excel workbook template with per-sheet data validation. This is the likely next step for non-technical users, and the schema above maps directly onto one sheet per section.
- An in-app editing form.
- Cleaning up data (typos, normalizing semester order).
