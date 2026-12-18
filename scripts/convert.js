const terms = new Set([
    "Fall 1",
    "Fall 2",
    "Spring 1",
    "Spring 2",
    "Summer"
]);

const field_map = {
    "Class Code:": "class_code",
    "Name of Course:": "course_name",
    "Preferred Days:": "preferred_days",
    "Preferred Times:": "preferred_times",
    "Credit Hours:": "credit_hours",
    "Preferred Course Modality:": "preferred_modality",
    "Course Length:": "course_length",
    "Other Sections Offered:": "other_sections_offered",
    "Offered Another Semester:": "offered_another_semester",
    "Type of Course": "course_type",
    "Course Modalities Offered:": "modalities_offered",
    "Notes:": "notes",
}

const root_field_map = {
    "Program Name": "program_name",
    "Degree Type": "degree_type",
    "Program Start": "program_start",
    "Program Track": "different_start_or_program_track",
    "Days and Times Listed?": "days_and_times_listed",
    "Years Valid": "years_valid"
}

const section_marker = /^\[(\w+)\]$/;
const list_separator = ";";

const program_field_map = {
    "program_name": "program_name",
    "degree_type": "degree_type",
    "program_start": "program_start",
    "program_track": "different_start_or_program_track",
    "days_and_times_listed": "days_and_times_listed",
    "years_valid": "years_valid"
}

const course_column_map = {
    "code": "class_code",
    "name": "course_name",
    "credit_hours": "credit_hours",
    "course_length": "course_length",
    "course_type": "course_type",
    "preferred_days": "preferred_days",
    "preferred_times": "preferred_times",
    "preferred_modality": "preferred_modality",
    "modalities_offered": "modalities_offered",
    "other_sections_offered": "other_sections_offered",
    "offered_another_semester": "offered_another_semester",
    "notes": "notes"
}

const list_fields = new Set([
    "course_type",
    "preferred_days",
    "modalities_offered",
    "offered_another_semester"
]);

function clean(value) {
    if (value === null || value === undefined) {
        return "";
    }

    return String(value).trim();
}

function parseCsv(text) {
    const content = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < content.length; i++) {
        const char = content[i];
        const nextChar = content[i + 1];

        if (inQuotes) {
            if (char === '"' && nextChar === '"') {
                cell += '"';
                i++;
            } else if (char === '"') {
                inQuotes = false;
            } else {
                cell += char;
            }
        } else {
            if (char === '"') {
                inQuotes = true;
            } else if (char === ",") {
                row.push(cell);
                cell = "";
            } else if (char === "\r" || char === "\n") {
                if (char === "\r" && nextChar === "\n") {
                    i++;
                }
                row.push(cell);
                rows.push(row);
                row = [];
                cell = "";
            } else {
                cell += char;
            }
        }
    }

    if (cell.length > 0 || row.length > 0) {
        row.push(cell);
        rows.push(row);
    }
    
    return rows;
}

export async function parseCompletionGuide(csvInput) {
    // accepts either raw CSV string or browser object
    const rawContent = typeof csvInput === "string" ? csvInput : await csvInput.text();
    const rows = parseCsv(rawContent);

    if (rows.some((row) => clean(row[0]) === "[program]")) {
        return parseSectionedCompletionGuide(rows);
    }

    return parseLegacyCompletionGuide(rows);
}

function splitSections(rows) {
    const sections = {};
    let current = null;

    for (const row of rows) {
        const values = row.map(clean);

        if (values.every((value) => value === "")) {
            continue;
        }

        const marker = values[0].match(section_marker);
        if (marker) {
            current = { header: null, records: [] };
            sections[marker[1]] = current;
            continue;
        }

        if (current === null) {
            continue;
        }

        // first row after a marker is the header
        if (current.header === null) {
            current.header = values;
            continue;
        }

        const record = {};
        current.header.forEach((name, i) => {
            record[name] = values[i] ?? "";
        });
        current.records.push(record);
    }

    return sections;
}

function parseSectionedCompletionGuide(rows) {
    const sections = splitSections(rows);

    for (const name of ["program", "courses", "schedule"]) {
        if (!(name in sections)) {
            throw new Error(`Missing section [${name}]`);
        }
    }

    const result = {};

    for (const record of sections.program.records) {
        const key = program_field_map[record.field];

        if (key && record.value) {
            if (key === "days_and_times_listed") {
                result[key] = record.value === "TRUE";
            } else {
                result[key] = record.value;
            }
        }
    }

    const courses = new Map();

    for (const record of sections.courses.records) {
        const course = {};

        for (const [column, key] of Object.entries(course_column_map)) {
            const value = record[column];

            if (!value) {
                continue;
            }

            if (list_fields.has(key)) {
                course[key] = value
                    .split(list_separator)
                    .map((x) => x.trim())
                    .filter(Boolean);
            } else if (key === "credit_hours" && /^\d+$/.test(value)) {
                course[key] = parseInt(value, 10);
            } else {
                course[key] = value;
            }
        }

        courses.set(course.class_code, course);
    }

    for (const record of sections.schedule.records) {
        const yearKey = `Year ${record.year}`;
        result[yearKey] ??= {};
        result[yearKey][record.term] ??= [];
        const items = result[yearKey][record.term];

        if (record.kind === "course") {
            const course = courses.get(record.value);

            if (!course) {
                throw new Error(`Schedule: course "${record.value}" is not listed in [courses]`);
            }

            items.push({
                type: "course",
                ...course
            });
        } else if (record.kind === "certification") {
            items.push({
                type: "certification",
                name: record.value
            });
        } else if (record.kind === "limited_enrollment" && record.value === "TRUE") {
            items.push({
                type: "limited_enrollment",
                enabled: true
            });
        }
    }

    return result;
}

function parseLegacyCompletionGuide(rows) {
    const result = {};
    let currentYear = null;
    let currentTerm = null;
    let rowIndex = 0;

    while (rowIndex < rows.length) {
        const row = rows[rowIndex];
        const values = row.map(clean);
        
        // detect root fields (such as program name, program type, etc.)
        for (let i = 0; i < values.length; i++) {
            const label = values[i];

            if (label in root_field_map) {
                const key = root_field_map[label];
                const val = values[i + 2];

                if (val) {
                    if (
                        key === "days_and_times_listed"
                    ) {
                        result[key] = val.toLowerCase() === "true"; // turns the checkbox into a boolean
                    } else {
                        result[key] = val;
                    }
                }
            }
        }

        // detect year
        for (const cell of values) {
            if (/^Year\s+\d+$/.test(cell)) {
                currentYear = cell;
                if (!(currentYear in result)) {
                    result[currentYear] = {};
                }
            }
        }

        // detect term
        let termFound = null;
        for (const cell of values) {
            if (terms.has(cell)) {
                termFound = cell;
                break;
            }
        }

        if (termFound) {
            if (currentYear === null) {
                rowIndex += 1;
                continue;
            }

            currentTerm = termFound;
            result[currentYear][currentTerm] = [];
            
            // course section is contained in the next 12 rows
            const blockRows = rows.slice(rowIndex, rowIndex + 12);

            // find every course position dynamically
            const firstRow = blockRows[0] || [];
            const courseColumns = [];
            
            firstRow.forEach((value, colIndex) => {
                if (clean(value) === "Class Code:") {
                    courseColumns.push(colIndex);
                }
            });

            // extract course data
            for (const startCol of courseColumns) {
                const course = {};
                
                for (const detailRow of blockRows) {
                    if (startCol >= detailRow.length) {
                        continue;
                    }
                    
                    const label = clean(detailRow[startCol]);

                    if (label in field_map) {
                        let value = "";

                        if (startCol + 1 < detailRow.length) {
                            value = clean(detailRow[startCol + 1]);
                        }

                        if (value) {
                            const key = field_map[label];

                            // convert selected fields to arrays
                            if (
                                key === "modalities_offered" ||
                                key === "offered_another_semester" ||
                                key === "course_type" ||
                                key === "preferred_days"
                            ) {
                                course[key] = value
                                    .split(",")
                                    .map((x) => x.trim())
                                    .filter(Boolean);
                            } else {
                                course[key] = value;
                            }
                        }
                    }
                }

                // convert credit hours to integer
                if ("credit_hours" in course) {
                    if (/^[+-]?\d+$/.test(course.credit_hours)) {
                        course.credit_hours = parseInt(course.credit_hours, 10);
                    }
                }

                // ignore empty placeholders
                if (course.class_code || course.course_name) {
                    result[currentYear][currentTerm].push({
                        type: "course",
                        ...course
                    });
                }
            }
        }

        // detect certification section
        if (currentYear && currentTerm) {
            for (let i = 0; i < values.length; i++) {
                if (values[i] === "Certifications") {
                    const certName = values[i + 2];

                    if (certName) {
                        result[currentYear][currentTerm].push({
                            type: "certification",
                            name: certName
                        });
                    }
                }
            }
        }

        // detect limited enrollment header
        if (currentYear && currentTerm) {
            for (let i = 0; i < values.length; i++) {
                if (values[i] === "Limited Enrollment Threshold") {
                    const limitedEnrollment = values[i + 2].toLowerCase() === "true"; // turns the checkbox into a boolean

                    // only add if it is true, so that it doesn't increase the size of the semester object, 
                    // which is used to determine if the semester has any content
                    if (limitedEnrollment === true) {
                        result[currentYear][currentTerm].push({
                            type: "limited_enrollment",
                            enabled: limitedEnrollment
                        });
                    }
                }
            }
        }

        rowIndex += 1;
    }

    return result;
}