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

The file has three parts. Each starts with a label in column A, followed by a row of column headings.

**`[program]`**: details for the top of the guide.

```
[program]
field,value
program_name,Software Development
degree_type,AAS
days_and_times_listed,FALSE
program_start,Fall
program_track,Web Developer Track
years_valid,2027-2028
```

`program_name`, `degree_type` and `days_and_times_listed` are required. Leave the others blank if you don't need them.

**`[courses]`**: every course in the program, one per row. Include electives even if they aren't in the schedule.

```
[courses]
code,name,credit_hours,course_length,course_type,preferred_days,preferred_times,preferred_modality,modalities_offered,other_sections_offered,offered_another_semester,notes
SDEV 120,Computing Logic,3,8 Weeks,Pre-Requisite;Dual Credit,Monday;Wednesday,6:00pm - 8:45pm,Hybrid,Online,Yes,Fall 1;Fall 2;Spring 1;Spring 2;Summer,
```

Only `code` and `name` are required.

**`[schedule]`**: what goes in each term, in the order it should print.

```
[schedule]
year,term,kind,value
1,Fall 1,course,SDEV 120
2,Spring 2,certification,Associate of Applied Science (60 Credit Hours)
```

`kind` is `course` (`value` is a course code from `[courses]`), `certification` (`value` is the text to show), or `limited_enrollment` (`value` is `TRUE`).

## Choices

| column                                        | choices                                                              |
| --------------------------------------------- | -------------------------------------------------------------------- |
| `term`, `offered_another_semester`            | Fall 1, Fall 2, Spring 1, Spring 2, Summer                           |
| `course_type`                                 | Core Course, General Education, Elective, Pre-Requisite, Dual Credit |
| `preferred_days`                              | Monday through Sunday, spelled out                                   |
| `preferred_modality`, `modalities_offered`    | Hybrid, In-Person, Online                                            |
| `program_start`                               | Fall, Spring                                                         |
| `days_and_times_listed`, `limited_enrollment` | TRUE, FALSE                                                          |
| `other_sections_offered`                      | Yes, No                                                              |

## Tips

- To list more than one choice, separate them with a semicolon: `Monday;Wednesday`.
- Capital letters and spaces don't matter: `fall1` works for `Fall 1`.
- Blank rows are fine.
- Each course can only appear once in `[courses]` and once in `[schedule]`.
