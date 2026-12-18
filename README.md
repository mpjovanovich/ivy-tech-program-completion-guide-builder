# Program Completion Guide Builder

Turns a spreadsheet of courses into a printable program completion guide.

## How to use it

<!-- 1. Copy `data/SDEV-AAS.csv` and open it in Excel or Google Sheets. -->

1. Copy `data/example.csv` and open it in Excel or Google Sheets.
2. Edit it for your program (see below).
3. Save or download it as **CSV**.
4. Upload it on the site. If anything needs fixing, you'll see a list of what and where.
5. Click **Print** to save as PDF or print.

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
program_start,Fall
program_track,Web Developer Track
years_valid,2027-2028
degree_description,Associate of Applied Science
credit_hours,60
unscheduled_credit_hours,3
limited_enrollment_after,Year 1 Fall
```

`program_name`, `degree_type` and `days_and_times_listed` are required. Leave the others blank if you don't need them.

`icons_listed` controls the icon row at the top of the guide and the icons on the right of each course. Use `TRUE` to show them, or `FALSE` to hide them. Leave it blank to show them.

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

**`[schedule]`**: what goes in each term, in the order it should print.

```
[schedule]
year,term,code
1,Fall 1,SDEV 120
```

`code` must match a course in `[courses]`.

**`[unscheduled]`**: optional list of courses students choose from. These print at the bottom of the guide as a selection bucket. The heading uses `unscheduled_credit_hours`, for example "Select 3 Credit Hours".

```
[unscheduled]
code
TEST 111
TEST 112
```

Each `code` must match a course in `[courses]`, and a course can't be both scheduled and unscheduled.

## Choices

| column                                        | choices                                                              |
| --------------------------------------------- | -------------------------------------------------------------------- |
| `year`                                        | 1, 2, …                                                              |
| `term`                                        | Fall 1, Fall 2, Spring 1, Spring 2, Summer                           |
| `course_type`                                 | Core Course, General Education, Elective, Pre-Requisite, Dual Credit |
| `preferred_days`                              | Monday through Sunday, spelled out                                   |
| `program_start`                               | Fall, Spring                                                         |
| `days_and_times_listed`                       | TRUE, FALSE                                                          |
| `icons_listed`                                | TRUE, FALSE                                                          |
| `limited_enrollment_after`                    | Year, then Fall, Spring or Summer (e.g. Year 1 Fall)                 |

## Tips

- To list more than one choice, separate them with a semicolon: `Monday;Wednesday`.
- Capital letters and spaces don't matter: `fall1` works for `Fall 1`.
- Blank rows are fine.
- Each course can only appear once in `[courses]`, and once in either `[schedule]` or `[unscheduled]`.
