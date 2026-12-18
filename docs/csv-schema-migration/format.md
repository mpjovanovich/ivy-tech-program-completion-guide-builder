# Completion Guide File Format

This explains how to fill in a completion guide file. A guide is one CSV file. You can create and edit it in Excel or Google Sheets; save or download it as **CSV** before uploading.

The file has three parts, always in this order:

1. **Program**: the name, degree type and other details printed at the top of the guide.
2. **Courses**: every course in the guide, one row per course.
3. **Schedule**: which courses (and certificates) go in which year and term.

Course details are written once, in Courses. The Schedule only uses the course code, so moving a course to a different term means changing one row.

## General rules

- Each part starts with a label row: `[program]`, `[courses]` or `[schedule]` in the first column, including the square brackets.
- The row right after the label is the column headings, as shown below.
- Blank rows are fine anywhere. Use them to make the file easier to read.
- Some columns accept more than one value, such as a course offered on Monday and Wednesday. Separate the values with a semicolon: `Monday;Wednesday`. Spaces after the semicolon are fine.
- Capital letters, spaces, hyphens and underscores don't matter in labels, column headings, field names, choices from a list, or course codes. For example, `fall 1`, `Fall1` and `FALL 1` all count as `Fall 1`, and `sdev120` matches `SDEV 120`. The spelling still has to be right: `Fal 1` or `Mon` won't work.
- If something is wrong, the upload page lists every problem with the part and row number so you can fix them all at once.

## Program

Two columns: `field` and `value`. One row for each field.

| field | required? | what to enter |
|---|---|---|
| `program_name` | yes | Program name, e.g. `Software Development` |
| `degree_type` | yes | Degree type, e.g. `AAS` |
| `days_and_times_listed` | yes | `TRUE` to print preferred days and times, `FALSE` to hide them |
| `program_start` | no | `Fall` or `Spring` |
| `program_track` | no | Track name, e.g. `Web Developer Track` |
| `years_valid` | no | Catalog years, e.g. `2027-2028` |

Leave the value blank for any optional field you don't need.

## Courses

One row per course. Each course can only be listed once. List every course in the program here, including electives that aren't part of the recommended schedule. Courses that aren't scheduled don't appear on the printed guide.

| column | required? | what to enter |
|---|---|---|
| `code` | yes | Course code, e.g. `SDEV 120`. This is what the Schedule uses. |
| `name` | yes | Course name, e.g. `Computing Logic` |
| `credit_hours` | no | Whole number, e.g. `3` |
| `course_length` | no | e.g. `8 Weeks` |
| `course_type` | no | One or more of: `Core Course`, `General Education`, `Elective`, `Pre-Requisite`, `Dual Credit` |
| `preferred_days` | no | One or more of: `Monday`, `Tuesday`, `Wednesday`, `Thursday`, `Friday`, `Saturday`, `Sunday` |
| `preferred_times` | no | e.g. `1:00pm - 3:45pm` |
| `preferred_modality` | no | One of: `Hybrid`, `In-Person`, `Online` |
| `modalities_offered` | no | One or more of: `Hybrid`, `In-Person`, `Online` |
| `other_sections_offered` | no | `Yes` or `No` |
| `offered_another_semester` | no | One or more of: `Fall 1`, `Fall 2`, `Spring 1`, `Spring 2`, `Summer` |
| `notes` | no | Any text |

`Elective`, `General Education`, `Pre-Requisite` and `Dual Credit` each print a badge next to the course. `Core Course` doesn't have a badge.

## Schedule

Four columns: `year`, `term`, `kind` and `value`. One row per item. Rows print in the order they're listed within each term.

| column | what to enter |
|---|---|
| `year` | Program year as a whole number: `1`, `2`, … |
| `term` | One of: `Fall 1`, `Fall 2`, `Spring 1`, `Spring 2`, `Summer` |
| `kind` | `course`, `certification` or `limited_enrollment` (see below) |
| `value` | Depends on `kind` (see below) |

What each kind means:

- **`course`**: puts a course in this term. `value` is the course code, which must match a `code` in Courses. Each course can only be scheduled once.
- **`certification`**: shows a certificate or degree box after this term. `value` is the text to show, e.g. `Associate of Applied Science (60 Credit Hours)`.
- **`limited_enrollment`**: shows the limited enrollment notice after this term. `value` is `TRUE`.

Terms with no rows are left off the guide. Fall 1 and Fall 2 print together under "Fall", and Spring 1 and Spring 2 print together under "Spring".

## Full example

The Software Development AAS (Web Developer Track) guide:

```
[program]
field,value
program_name,Software Development
degree_type,AAS
days_and_times_listed,FALSE
program_start,Fall
program_track,Web Developer Track
years_valid,2027-2028

[courses]
code,name,credit_hours,course_length,course_type,preferred_days,preferred_times,preferred_modality,modalities_offered,other_sections_offered,offered_another_semester,notes
IVYT 115,Student Success - Information Technology,1,8 Weeks,Core Course,Monday;Wednesday,5:00pm - 5:50pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 120,Computing Logic,3,8 Weeks,Pre-Requisite;Dual Credit,Monday;Wednesday,6:00pm - 8:45pm,Hybrid,Online,Yes,Fall 1;Fall 2;Spring 1;Spring 2;Summer,
INFM 109,Informatics Fundamentals,3,8 Weeks,Pre-Requisite;Dual Credit,Tuesday;Thursday,1:00pm - 3:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SVAD 150,Cloud Foundations,3,8 Weeks,Core Course;Dual Credit,Monday;Wednesday,9:00am - 11:45am,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 140,Introduction to Software Development,3,8 Weeks,Pre-Requisite;Dual Credit,Monday;Wednesday,1:00pm - 3:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
DBMS 110,Introduction to Data Analytics,3,8 Weeks,Core Course;Dual Credit,Friday,1:00pm - 3:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 153,Website Development,3,8 Weeks,Core Course;Dual Credit,Monday;Wednesday,1:00pm - 3:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 143,Version Control and Collaboration,3,8 Weeks,Core Course,Monday;Wednesday,6:00pm - 8:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
AAIT 110,AI Essentials,3,8 Weeks,Core Course;Dual Credit,Tuesday;Thursday,1:00pm - 3:45pm,In-Person,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 255,Web Application Development,3,8 Weeks,Core Course,Tuesday;Thursday,1:00pm - 3:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
ENGL 111,English Composition,3,8 Weeks,General Education;Dual Credit,Monday;Wednesday,11:00am - 12:15pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
PSYC 101,Intro to Psychology,3,8 Weeks,General Education;Dual Credit,Tuesday;Thursday,6:00pm - 8:50pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
COMM 101,Fundamentals of Public Speaking,3,8 Weeks,General Education;Dual Credit,Tuesday;Thursday,1:00pm - 3:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SCIN 111,Physical Science,3,8 Weeks,General Education;Dual Credit,Tuesday;Thursday,8:00am - 11:50am,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 240,Software Development with C#,3,8 Weeks,Elective;Dual Credit,Tuesday;Thursday,6:00pm - 8:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 257,Front-End Frameworks,3,8 Weeks,Elective,Tuesday;Thursday,6:00pm - 8:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
MATH 135,Finite Math,3,8 Weeks,General Education;Dual Credit,Tuesday;Thursday,1:00pm - 3:45pm,In-Person,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 243,Software Resilince and Reliability,1,8 Weeks,Elective,Tuesday;Thursday,5:00pm - 5:50pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
CPIN 269,Information Technology Project Management,3,8 Weeks,Core Course;Dual Credit,Tuesday;Thursday,6:00pm - 9:50pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
CPIN 279,Information Technology Capstone,1,8 Weeks,Core Course,Monday;Wednesday,5:00pm - 5:50pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,
SDEV 265,Systems/Software Analysis and Projects,3,8 Weeks,Core Course,Tuesday;Thursday,6:00pm - 8:45pm,Hybrid,Online,Yes,Spring 1;Fall 1;Fall 2;Spring 2;Summer,

[schedule]
year,term,kind,value
1,Fall 1,course,IVYT 115
1,Fall 1,course,SDEV 120
1,Fall 1,course,INFM 109
1,Fall 2,course,SVAD 150
1,Fall 2,course,SDEV 140
1,Fall 2,course,DBMS 110
1,Spring 1,course,SDEV 153
1,Spring 1,course,SDEV 143
1,Spring 1,course,AAIT 110
1,Spring 2,course,SDEV 255
1,Spring 2,course,ENGL 111
1,Summer,course,PSYC 101
1,Summer,course,COMM 101
2,Fall 1,course,SCIN 111
2,Fall 1,course,SDEV 240
2,Fall 2,course,SDEV 257
2,Fall 2,course,MATH 135
2,Spring 1,course,SDEV 243
2,Spring 1,course,CPIN 269
2,Spring 2,course,CPIN 279
2,Spring 2,course,SDEV 265
2,Spring 2,certification,Associate of Applied Science (60 Credit Hours)
```

## Common errors

| message | how to fix |
|---|---|
| `Schedule row 14: course "SDEV 2555" is not listed in [courses].` | Fix the code in Schedule, or add the course to Courses. |
| `Courses row 3, preferred_days: "Mon" is not allowed. Use one of: Monday, …` | Use the full day name, e.g. `Monday`. |
| `Schedule row 6, term: "Fal 1" is not allowed. Use one of: Fall 1, …` | Fix the spelling of the term. |
| `Courses row 8, credit_hours: "3.0" is not a whole number.` | Enter `3`. |
| `Courses row 9: course "SDEV 120" is already listed on row 4.` | Keep one row for the course and delete the other. |
| `Schedule row 20: course "SDEV 120" is already scheduled on row 12.` | A course can only appear in one term. Remove the extra row. |
| `Missing section [schedule]. Add the [schedule] label row, then the column headings.` | Add the `[schedule]` label row, then the column headings. |

Row numbers are the row numbers you see in Excel or Google Sheets.
