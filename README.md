# Program Completion Guide Builder

Turns a spreadsheet of courses into a printable program completion guide.

An example output file is [`docs/example-output.pdf`](docs/example-output.pdf).

## How to use it

1. Open the app: <https://mpjovanovich.github.io/ivy-tech-program-completion-guide-builder/>
2. Download [`docs/example-input.csv`](data/example-input.csv) and open it in Excel or Google Sheets.
3. Edit it for your program (see below).
4. Save or download it as **CSV**.
5. Drop the file on the app, or click to choose it. If anything needs fixing, you'll see a list of every problem and the row it's on. Fix them and upload again.
6. Click the printer button to print or save as PDF. Shorter guides shrink to fit one letter-size page. Once the scheduled and unscheduled courses together pass 26, the guide stays full size and continues on the next page. The PDF is named after the program.

## What goes in the file

The file has three required parts, plus an optional `[unscheduled]` part. Each starts with a label in column A, followed by a row of column headings.

**`[program]`**: details for the top of the guide.

```
[program]
field,value
program_name,Software Development
degree_type,AAS
days_and_times_listed,FALSE
icons_listed,TRUE
shrink_to_fit_page,TRUE
program_start,Fall
program_track,Web Developer Track
years_valid,2027-2028
degree_description,Associate of Applied Science
credit_hours,60
unscheduled_credit_hours,3
limited_enrollment_after,Year 1 Fall
```

`program_name`, `degree_type` and `days_and_times_listed` are required. Leave the others blank if you don't need them.

`program_start` and `program_track` print next to "Completion Guide" under the title, for example "Fall Start" and "Web Developer Track". `years_valid` prints at the end of the footer.

`days_and_times_listed` controls the column with each course's `preferred_days` and `preferred_times`. Use `TRUE` to show it, or `FALSE` to hide it and leave more room for course names.

`icons_listed` controls the icon row at the top of the guide and the icons on the right of each course. Use `TRUE` to show them, or `FALSE` to hide them. Leave it blank to show them.

`shrink_to_fit_page` controls shrinking for shorter guides. Use `TRUE` to fit one letter-size page, or `FALSE` to keep full size. Leave it blank to shrink. Once the scheduled and unscheduled lists together have more than 26 courses, the guide stays full size and continues on the next page either way.

`degree_description` and `credit_hours` fill the box at the bottom of the guide, for example "Associate of Applied Science (60 Credit Hours)". `credit_hours` must be a whole number and needs a `degree_description`.

`limited_enrollment_after` adds a red notice telling students to finish or be enrolled in the courses above it before registering for programmatic courses. Give a year and season, like `Year 1 Fall`, and the notice prints under that season's courses. Leave it blank for no notice.

`unscheduled_credit_hours` is how many credit hours students must complete from the `[unscheduled]` course list. It must be a whole number of 1 or more, and it needs at least one `[unscheduled]` course.

**`[courses]`**: every course in the program, one per row. Include electives even if they aren't in the schedule.

```
[courses]
code,name,credit_hours,course_length,course_type,preferred_days,preferred_times
SDEV 120,Computing Logic,3,8 Weeks,Pre-Requisite;Dual Credit,Monday;Wednesday,6:00pm - 8:45pm
```

Only `code` and `name` are required.

`course_type` sets the icons on each course row. Pre-Requisite, Elective, General Education and Dual Credit each have an icon; Core Course has none. The icon key at the top of the guide only lists the icons that are used.

**`[schedule]`**: what goes in each term, in the order it should print. Fall 1 and Fall 2 print together as one Fall block, and the same goes for Spring.

```
[schedule]
year,term,code
1,Fall 1,SDEV 120
```

`code` must match a course in `[courses]`.

**`[unscheduled]`**: optional list of courses students choose from. These print at the bottom of the guide as a selection bucket. The heading uses `unscheduled_credit_hours`, for example "Unscheduled: Select 3 Credit Hours".

```
[unscheduled]
code
TEST 111
TEST 112
```

Each `code` must match a course in `[courses]`, and a course can't be both scheduled and unscheduled.

## Choices

| column                     | choices                                                              |
| -------------------------- | -------------------------------------------------------------------- |
| `year`                     | 1, 2, …                                                              |
| `term`                     | Fall 1, Fall 2, Spring 1, Spring 2, Summer                           |
| `course_type`              | Core Course, General Education, Elective, Pre-Requisite, Dual Credit |
| `preferred_days`           | Monday through Sunday, spelled out                                   |
| `program_start`            | Fall, Spring                                                         |
| `days_and_times_listed`    | TRUE, FALSE                                                          |
| `icons_listed`             | TRUE, FALSE                                                          |
| `shrink_to_fit_page`       | TRUE, FALSE                                                          |
| `limited_enrollment_after` | Year, then Fall, Spring or Summer (e.g. Year 1 Fall)                 |

## Tips

- To list more than one choice, separate them with a semicolon: `Monday;Wednesday`.
- Capital letters, spaces, hyphens and underscores don't matter: `fall1` works for `Fall 1`, and `sdev120` works for `SDEV 120`.
- Blank rows are fine.
- Start a course `code` with `//` to keep the row in the file but leave that course out of the guide.
- Each course can only appear once in `[courses]`, and once in either `[schedule]` or `[unscheduled]`.
