const terms = new Set([
    "Fall 1",
    "Fall 2",
    "Spring 1",
    "Spring 2",
    "Summer"
]);

const section_marker = /^\[(.+)\]$/;
const list_separator = ";";

const program_field_map = {
    "program_name": "program_name",
    "degree_type": "degree_type",
    "program_start": "program_start",
    "program_track": "different_start_or_program_track",
    "days_and_times_listed": "days_and_times_listed",
    "icons_listed": "icons_listed",
    "shrink_to_fit_page": "shrink_to_fit_page",
    "years_valid": "years_valid",
    "degree_description": "degree_description",
    "credit_hours": "credit_hours",
    "unscheduled_credit_hours": "unscheduled_credit_hours",
    "limited_enrollment_after": null
}

// the guide prints Fall 1 and Fall 2 as one Fall block, so the notice is placed by season
const season_terms = {
    "Fall": ["Fall 1", "Fall 2"],
    "Spring": ["Spring 1", "Spring 2"],
    "Summer": ["Summer"]
}

const season_lookup = lookup(Object.keys(season_terms));

const course_column_map = {
    "code": "class_code",
    "name": "course_name",
    "credit_hours": "credit_hours",
    "course_length": "course_length",
    "course_type": "course_type",
    "preferred_days": "preferred_days",
    "preferred_times": "preferred_times"
}

const list_fields = new Set([
    "course_type",
    "preferred_days"
]);

const section_order = ["program", "courses", "schedule", "unscheduled"];
const required_sections = ["program", "courses", "schedule"];

const section_labels = {
    "program": "Program",
    "courses": "Courses",
    "schedule": "Schedule",
    "unscheduled": "Unscheduled"
}

const section_columns = {
    "program": ["field", "value"],
    "courses": Object.keys(course_column_map),
    "schedule": ["year", "term", "code"],
    "unscheduled": ["code"]
}

const section_column_lookups = Object.fromEntries(
    Object.entries(section_columns).map(([name, columns]) => [name, lookup(columns)])
);

const program_field_lookup = lookup(Object.keys(program_field_map));

const required_program_fields = ["program_name", "degree_type", "days_and_times_listed"];

const true_false = lookup(["TRUE", "FALSE"]);

// keyed by program field or column name
const allowed_values = {
    "program_start": lookup(["Fall", "Spring"]),
    "days_and_times_listed": true_false,
    "icons_listed": true_false,
    "shrink_to_fit_page": true_false,
    "course_type": lookup(["Core Course", "General Education", "Elective", "Pre-Requisite", "Dual Credit"]),
    "preferred_days": lookup(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]),
    "term": lookup(terms)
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

    if (!rows.some((row) => section_marker.test(clean(row[0])))) {
        return {
            data: null,
            errors: ["This file doesn't use the current template. It needs [program], [courses] and [schedule] sections."]
        };
    }

    return parseSectionedCompletionGuide(rows);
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
                errors.push(`Row ${rowNumber}: "${values[0]}" is not a known section. Use [program], [courses], [schedule] or [unscheduled].`);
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
                errors.push(`Row ${rowNumber}: this row is not inside a section. Every row must come after a [program], [courses], [schedule] or [unscheduled] label.`);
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
        errors.push("Sections must be in this order: [program], [courses], [schedule], then optional [unscheduled].");
    }

    for (const name of required_sections) {
        if (!(name in sections)) {
            errors.push(`Missing section [${name}]. Add the [${name}] label row, then the column headings.`);
        }
    }

    for (const name of section_order) {
        if (name in sections && sections[name].header === null) {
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
    let limitedEnrollment = null;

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

        if (field === "limited_enrollment_after") {
            const match = normalize(rawValue).match(/^(?:year)?([1-9]\d*)([a-z]+)$/);
            const season = match && season_lookup.get(match[2]);

            if (season) {
                limitedEnrollment = { year: match[1], season, where, rawValue };
            } else {
                errors.push(`${where}, limited_enrollment_after: "${rawValue}" should be a year and season, like "Year 1 Fall". Seasons are: ${Object.keys(season_terms).join(", ")}.`);
            }
            continue;
        }

        const value = canonicalValue(field, rawValue, where, errors);
        if (value === null) {
            continue;
        }

        const key = program_field_map[field];
        if (key === "days_and_times_listed" || key === "icons_listed" || key === "shrink_to_fit_page") {
            result[key] = value === "TRUE";
        } else if (key === "credit_hours") {
            if (/^\d+$/.test(value)) {
                result[key] = parseInt(value, 10);
            } else {
                errors.push(`${where}, credit_hours: "${value}" is not a whole number.`);
            }
        } else if (key === "unscheduled_credit_hours") {
            if (/^[1-9]\d*$/.test(value)) {
                result[key] = parseInt(value, 10);
            } else {
                errors.push(`${where}, unscheduled_credit_hours: "${value}" is not a whole number of 1 or more.`);
            }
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
        if (providedFields.has("credit_hours") && !providedFields.has("degree_description")) {
            errors.push("Program: credit_hours is only shown with degree_description. Add a degree_description or remove credit_hours.");
        }
    }

    const courses = new Map();
    const courseRows = new Map();

    for (const record of records("courses")) {
        const where = `Courses row ${record.row}`;
        const rawCode = record.values.code ?? "";

        // a code that starts with // stays in the file but is left out of the guide
        if (rawCode.startsWith("//")) {
            continue;
        }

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
        const code = record.values.code ?? "";
        let valid = true;

        if (!year) {
            errors.push(`${where}: year is required.`);
            valid = false;
        } else if (!/^[1-9]\d*$/.test(year)) {
            errors.push(`${where}, year: "${year}" is not a whole number of 1 or more.`);
            valid = false;
        }

        let term = null;
        if (!rawTerm) {
            errors.push(`${where}: term is required.`);
            valid = false;
        } else {
            term = canonicalValue("term", rawTerm, where, errors);
            if (term === null) {
                valid = false;
            }
        }

        if (!code) {
            errors.push(`${where}: code is required.`);
            valid = false;
        }

        if (!valid) {
            continue;
        }

        const codeKey = normalize(code);

        if (!courses.has(codeKey)) {
            errors.push(`${where}: course "${code}" is not listed in [courses].`);
            continue;
        }
        if (scheduledRows.has(codeKey)) {
            errors.push(`${where}: course "${code}" is already scheduled on row ${scheduledRows.get(codeKey)}.`);
            continue;
        }
        scheduledRows.set(codeKey, record.row);

        const yearKey = `Year ${year}`;
        result[yearKey] ??= {};
        result[yearKey][term] ??= [];
        result[yearKey][term].push({
            type: "course",
            ...courses.get(codeKey)
        });
    }

    const unscheduledRows = new Map();
    const unscheduledCourses = [];

    for (const record of records("unscheduled")) {
        const where = `Unscheduled row ${record.row}`;
        const code = record.values.code ?? "";

        if (!code) {
            errors.push(`${where}: code is required.`);
            continue;
        }

        const codeKey = normalize(code);

        if (!courses.has(codeKey)) {
            errors.push(`${where}: course "${code}" is not listed in [courses].`);
            continue;
        }
        if (scheduledRows.has(codeKey)) {
            errors.push(`${where}: course "${code}" is already scheduled on row ${scheduledRows.get(codeKey)}.`);
            continue;
        }
        if (unscheduledRows.has(codeKey)) {
            errors.push(`${where}: course "${code}" is already listed on row ${unscheduledRows.get(codeKey)}.`);
            continue;
        }
        unscheduledRows.set(codeKey, record.row);

        unscheduledCourses.push({
            type: "course",
            ...courses.get(codeKey)
        });
    }

    const hasUnscheduledHours = providedFields.has("unscheduled_credit_hours");
    if (unscheduledCourses.length > 0 && !hasUnscheduledHours) {
        errors.push("Program: unscheduled_credit_hours is required when [unscheduled] lists courses.");
    }
    if (hasUnscheduledHours && unscheduledCourses.length === 0) {
        errors.push("Unscheduled: add the courses students can choose from, or remove unscheduled_credit_hours.");
    }
    if (unscheduledCourses.length > 0 && hasUnscheduledHours && result.unscheduled_credit_hours != null) {
        const listedHours = unscheduledCourses.reduce((sum, course) => sum + (course.credit_hours ?? 0), 0);
        const missingHours = unscheduledCourses.some((course) => course.credit_hours == null);
        if (!missingHours && listedHours < result.unscheduled_credit_hours) {
            errors.push(`Unscheduled: the listed courses add up to ${listedHours} credit hours, which is less than unscheduled_credit_hours (${result.unscheduled_credit_hours}).`);
        }
        result.unscheduled = unscheduledCourses;
    }

    if (limitedEnrollment) {
        const { year, season, where, rawValue } = limitedEnrollment;
        const yearTerms = result[`Year ${year}`] ?? {};
        const lastTerm = season_terms[season].findLast((term) => term in yearTerms);

        if (lastTerm) {
            yearTerms[lastTerm].push({
                type: "limited_enrollment",
                enabled: true
            });
        } else {
            errors.push(`${where}, limited_enrollment_after: no courses are scheduled in "${rawValue}", so there's nowhere to show the notice.`);
        }
    }

    return {
        data: errors.length > 0 ? null : result,
        errors
    };
}