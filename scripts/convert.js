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

const section_marker = /^\[(.+)\]$/;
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

const section_order = ["program", "courses", "schedule"];

const section_labels = {
    "program": "Program",
    "courses": "Courses",
    "schedule": "Schedule"
}

const section_columns = {
    "program": ["field", "value"],
    "courses": Object.keys(course_column_map),
    "schedule": ["year", "term", "kind", "value"]
}

const section_column_lookups = Object.fromEntries(
    Object.entries(section_columns).map(([name, columns]) => [name, lookup(columns)])
);

const program_field_lookup = lookup(Object.keys(program_field_map));

const required_program_fields = ["program_name", "degree_type", "days_and_times_listed"];

const true_false = lookup(["TRUE", "FALSE"]);
const modalities = lookup(["Hybrid", "In-Person", "Online"]);

// keyed by program field or column name
const allowed_values = {
    "program_start": lookup(["Fall", "Spring"]),
    "days_and_times_listed": true_false,
    "course_type": lookup(["Core Course", "General Education", "Elective", "Pre-Requisite", "Dual Credit"]),
    "preferred_days": lookup(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]),
    "preferred_modality": modalities,
    "modalities_offered": modalities,
    "other_sections_offered": lookup(["Yes", "No"]),
    "offered_another_semester": lookup(terms),
    "term": lookup(terms),
    "kind": lookup(["course", "certification", "limited_enrollment"])
}

// ignores case, spaces, hyphens and underscores so "fall1" matches "Fall 1"
function normalize(value) {
    return value.toLowerCase().replace(/[\s_-]+/g, "");
}

// maps normalized spellings to the canonical value
function lookup(values) {
    return new Map([...values].map((value) => [normalize(value), value]));
}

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

    if (rows.some((row) => section_marker.test(clean(row[0])))) {
        return parseSectionedCompletionGuide(rows);
    }

    return {
        data: parseLegacyCompletionGuide(rows),
        errors: []
    };
}

function columnLetter(index) {
    let letters = "";
    let n = index + 1;

    while (n > 0) {
        const remainder = (n - 1) % 26;
        letters = String.fromCharCode(65 + remainder) + letters;
        n = Math.floor((n - 1) / 26);
    }

    return letters;
}

// returns the canonical spelling, or reports the value and returns null if it isn't allowed
function canonicalValue(column, value, where, errors) {
    const allowed = allowed_values[column];

    if (!allowed) {
        return value;
    }

    const canonical = allowed.get(normalize(value));
    if (canonical === undefined) {
        errors.push(`${where}, ${column}: "${value}" is not allowed. Use one of: ${[...allowed.values()].join(", ")}.`);
        return null;
    }

    return canonical;
}

// row numbers in records and messages match spreadsheet row numbers
function splitSections(rows, errors) {
    const sections = {};
    let current = null;
    let skipping = false;

    rows.forEach((row, index) => {
        const rowNumber = index + 1;
        const values = row.map(clean);

        if (values.every((value) => value === "")) {
            return;
        }

        const marker = values[0].match(section_marker);
        if (marker) {
            const name = normalize(marker[1]);
            current = null;
            skipping = true;

            if (!section_order.includes(name)) {
                errors.push(`Row ${rowNumber}: "${values[0]}" is not a known section. Use [program], [courses] or [schedule].`);
            } else if (name in sections) {
                errors.push(`Row ${rowNumber}: section [${name}] appears more than once.`);
            } else {
                current = { name, header: null, records: [] };
                sections[name] = current;
                skipping = false;
            }
            return;
        }

        if (current === null) {
            if (!skipping) {
                errors.push(`Row ${rowNumber}: this row is not inside a section. Every row must come after a [program], [courses] or [schedule] label.`);
                skipping = true;
            }
            return;
        }

        const label = section_labels[current.name];

        // first row after a marker is the header
        if (current.header === null) {
            const columns = section_column_lookups[current.name];
            current.header = values.map((name) => columns.get(normalize(name)) ?? name);
            checkHeader(current, rowNumber, errors);
            return;
        }

        const record = { row: rowNumber, values: {} };
        values.forEach((value, i) => {
            const name = current.header[i];

            if (name) {
                record.values[name] = value;
            } else if (value) {
                errors.push(`${label} row ${rowNumber}: column ${columnLetter(i)} has a value but no column heading.`);
            }
        });
        current.records.push(record);
    });

    const present = section_order.filter((name) => name in sections);
    const inFileOrder = Object.keys(sections);
    if (present.join() !== inFileOrder.join()) {
        errors.push("Sections must be in this order: [program], [courses], [schedule].");
    }

    for (const name of section_order) {
        if (!(name in sections)) {
            errors.push(`Missing section [${name}]. Add the [${name}] label row, then the column headings.`);
        } else if (sections[name].header === null) {
            errors.push(`${section_labels[name]}: section [${name}] is missing its column headings.`);
        }
    }

    return sections;
}

function checkHeader(section, rowNumber, errors) {
    const where = `${section_labels[section.name]} row ${rowNumber}`;
    const expected = section_columns[section.name];
    const seen = new Set();

    for (const name of section.header) {
        if (!name) {
            continue;
        }
        if (!expected.includes(name)) {
            errors.push(`${where}: "${name}" is not a known column heading. Use: ${expected.join(", ")}.`);
        } else if (seen.has(name)) {
            errors.push(`${where}: column heading "${name}" appears more than once.`);
        }
        seen.add(name);
    }

    const missing = expected.filter((name) => !seen.has(name));
    if (missing.length > 0) {
        errors.push(`${where}: missing column heading${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}.`);
    }
}

function parseSectionedCompletionGuide(rows) {
    const errors = [];
    const sections = splitSections(rows, errors);
    const records = (name) => sections[name]?.records ?? [];

    const result = {};
    const seenFields = new Set();
    const providedFields = new Set();

    for (const record of records("program")) {
        const where = `Program row ${record.row}`;
        const rawField = record.values.field ?? "";
        const field = program_field_lookup.get(normalize(rawField));
        const rawValue = record.values.value ?? "";

        if (!rawField) {
            errors.push(`${where}: field name is missing.`);
            continue;
        }
        if (field === undefined) {
            errors.push(`${where}: "${rawField}" is not a known field. Use one of: ${Object.keys(program_field_map).join(", ")}.`);
            continue;
        }
        if (seenFields.has(field)) {
            errors.push(`${where}: "${field}" is listed more than once.`);
            continue;
        }
        seenFields.add(field);

        if (!rawValue) {
            continue;
        }
        providedFields.add(field);

        const value = canonicalValue(field, rawValue, where, errors);
        if (value === null) {
            continue;
        }

        const key = program_field_map[field];
        if (key === "days_and_times_listed") {
            result[key] = value === "TRUE";
        } else {
            result[key] = value;
        }
    }

    if (sections.program) {
        for (const field of required_program_fields) {
            if (!providedFields.has(field)) {
                errors.push(`Program: ${field} is required.`);
            }
        }
    }

    const courses = new Map();
    const courseRows = new Map();

    for (const record of records("courses")) {
        const where = `Courses row ${record.row}`;
        const course = {};

        for (const [column, key] of Object.entries(course_column_map)) {
            const value = record.values[column] ?? "";

            if (!value) {
                continue;
            }

            if (list_fields.has(key)) {
                const items = value
                    .split(list_separator)
                    .map((x) => x.trim())
                    .filter(Boolean);

                course[key] = items
                    .map((item) => canonicalValue(column, item, where, errors))
                    .filter((item) => item !== null);
            } else if (key === "credit_hours") {
                if (/^\d+$/.test(value)) {
                    course[key] = parseInt(value, 10);
                } else {
                    errors.push(`${where}, credit_hours: "${value}" is not a whole number.`);
                }
            } else {
                const canonical = canonicalValue(column, value, where, errors);
                if (canonical !== null) {
                    course[key] = canonical;
                }
            }
        }

        if (!course.class_code) {
            errors.push(`${where}: code is required.`);
            continue;
        }
        if (!course.course_name) {
            errors.push(`${where}: name is required.`);
        }

        const codeKey = normalize(course.class_code);
        if (courses.has(codeKey)) {
            errors.push(`${where}: course "${course.class_code}" is already listed on row ${courseRows.get(codeKey)}.`);
            continue;
        }

        courses.set(codeKey, course);
        courseRows.set(codeKey, record.row);
    }

    const scheduledRows = new Map();

    for (const record of records("schedule")) {
        const where = `Schedule row ${record.row}`;
        const year = record.values.year ?? "";
        const rawTerm = record.values.term ?? "";
        const rawKind = record.values.kind ?? "";
        const value = record.values.value ?? "";
        let valid = true;

        if (!year) {
            errors.push(`${where}: year is required.`);
            valid = false;
        } else if (!/^[1-9]\d*$/.test(year)) {
            errors.push(`${where}, year: "${year}" is not a whole number of 1 or more.`);
            valid = false;
        }

        const [term, kind] = [["term", rawTerm], ["kind", rawKind]].map(([column, columnValue]) => {
            if (!columnValue) {
                errors.push(`${where}: ${column} is required.`);
                valid = false;
                return null;
            }

            const canonical = canonicalValue(column, columnValue, where, errors);
            if (canonical === null) {
                valid = false;
            }
            return canonical;
        });

        if (!value) {
            errors.push(`${where}: value is required.`);
            valid = false;
        }

        if (!valid) {
            continue;
        }

        let item = null;

        if (kind === "course") {
            const codeKey = normalize(value);

            if (!courses.has(codeKey)) {
                errors.push(`${where}: course "${value}" is not listed in [courses].`);
                continue;
            }
            if (scheduledRows.has(codeKey)) {
                errors.push(`${where}: course "${value}" is already scheduled on row ${scheduledRows.get(codeKey)}.`);
                continue;
            }
            scheduledRows.set(codeKey, record.row);

            item = {
                type: "course",
                ...courses.get(codeKey)
            };
        } else if (kind === "certification") {
            item = {
                type: "certification",
                name: value
            };
        } else if (kind === "limited_enrollment") {
            const enabled = true_false.get(normalize(value));

            if (enabled === undefined) {
                errors.push(`${where}, value: "${value}" is not allowed for limited_enrollment. Use one of: TRUE, FALSE.`);
                continue;
            }

            // only add if it is true, so that it doesn't increase the size of the semester object
            if (enabled === "TRUE") {
                item = {
                    type: "limited_enrollment",
                    enabled: true
                };
            }
        }

        const yearKey = `Year ${year}`;
        result[yearKey] ??= {};
        result[yearKey][term] ??= [];

        if (item) {
            result[yearKey][term].push(item);
        }
    }

    return {
        data: errors.length > 0 ? null : result,
        errors
    };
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