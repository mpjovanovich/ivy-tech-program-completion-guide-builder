const checkboxPath = "assets/svgs/checkbox-empty.svg";
const electivePath = "assets/svgs/Elective.svg";
const genEdPath = "assets/svgs/Gen_ed.svg";
const requirementPath = "assets/svgs/Requirement.svg";
const dualCreditPath = "assets/svgs/DC.svg";

const groupedSemesters = {
    "Fall": ["Fall 1", "Fall 2"],
    "Spring": ["Spring 1", "Spring 2"],
    "Summer": ["Summer"]
}

const dayMap = {
    "Monday": "Mon",
    "Tuesday": "Tues",
    "Wednesday": "Wed",
    "Thursday": "Thu",
    "Friday": "Fri",
    "Saturday": "Sat", // Saturday and Sunday will likely be completely unused(?), but still including for consistency
    "Sunday": "Sun" 
}

const programStartMap = {
    "Spring": "Spring Start",
    "Fall": "Fall Start"
}

// first item is the path for the badge on the course row
// second item is the id for showing in the legend
const badgeMap = {
    "General Education": [genEdPath, "legend-general-badge"],
    "Elective": [electivePath, "legend-elective-badge"],
    "Pre-Requisite": [requirementPath, "legend-required-badge"],
    "Dual Credit": [dualCreditPath, "legend-dual-credit-badge"]
};

// Scheduled plus unscheduled courses. About 25 fit on one letter page at full
// size. Past this count, keep full size and continue on the next page.
const maxCoursesToShrink = 26;

function buildPage() {
    const content = document.querySelector('.page-content');
    const page = document.querySelector('.page');
    const storedData = sessionStorage.getItem("csvData");
    
    if (storedData) {
        const data = JSON.parse(storedData);
        
        try {
            setName(data.program_name, data.degree_type);
        } catch(e) {
            sendInputErrorAlert(e.message);
        }

        setProgramStart(data.program_start);
        setProgramTrack(data.different_start_or_program_track);
        setYearsValid(data.years_valid);

        const daysAndTimesListed = data.days_and_times_listed
        // blank or missing keeps the current default of showing icons
        const iconsListed = data.icons_listed !== false;
        // blank or missing keeps the current default of shrinking to one page
        const shrinkToFitPage = data.shrink_to_fit_page !== false;
        let maxBadgeLength = 0;
        let displayedCourseCount = 0;

        // function expressions stay inside this block so they can use the constants above
        const addCourseRow = function(table, course) {
            displayedCourseCount++;
            const row = createTableRow(table);

            addTableData(row, buildCheckbox());
            addTableData(row, buildCourseName(course.class_code, course.course_name));
            addTableData(row, buildTextSpan(course.credit_hours + " Credits"));
            addTableData(row, buildTextSpan(parseDayTime(course.preferred_days, course.preferred_times)), daysAndTimesListed);
            addTableData(row, buildTextSpan(course.course_length));
            const badges = iconsListed ? buildBadges(course.course_type) : buildBadges(null);
            addTableData(row, badges, iconsListed);
            if (badges.children.length > maxBadgeLength) {
                maxBadgeLength = badges.children.length;
            }
        }

        for (const [yearKey, yearValue] of Object.entries(data)) {
            if (yearKey === "unscheduled") {
                continue;
            }

            let semesters = {}; // for grouping (e.g. "Fall 1" and "Fall 2" are grouped into "Fall")
            // these should be objects with key year, and value array of semester items
            for (const [semesterKey, semesterValue] of Object.entries(yearValue)) {
                const matchedKey = Object.keys(groupedSemesters).find(key => groupedSemesters[key].includes(semesterKey));
                if (matchedKey) {
                    if (!semesters[matchedKey]) {
                        semesters[matchedKey] = [];
                    }
                    for (course of semesterValue) {
                        semesters[matchedKey].push(course);
                    }
                }
            }
            for (const [semesterKey, semesterValue] of Object.entries(semesters)) {
                if (semesterValue.length == 0) {
                    // don't add semester or degree blocks if there are no courses or certs
                    continue;
                }
                const _currentTable = createSemesterBlock(semesterKey);
                
                // each semester should hold an array of courses
                for (const [, course] of Object.entries(semesterValue)) {
                    if (course.type == "course") {
                        addCourseRow(_currentTable, course);
                    }

                    if (course.type == "limited_enrollment") {
                        if (course.enabled == true) {
                            buildLimitedEnrollmentBlock();
                        }
                    }
                }
            }
        }

        const unscheduledCourses = data.unscheduled ?? [];
        if (unscheduledCourses.length > 0) {
            const hours = data.unscheduled_credit_hours;
            const hourLabel = hours === 1 ? "Credit Hour" : "Credit Hours";
            const unscheduledTable = createSemesterBlock(`Select ${hours} ${hourLabel}`);
            for (const course of unscheduledCourses) {
                if (course.type == "course") {
                    addCourseRow(unscheduledTable, course);
                }
            }
        }

        setDegreeDescription(data.degree_description, data.credit_hours);

        // make the badges column width fit to the amount of badges that are added
        // 16 is the width of each badge in pixels, and 4 is the gap size between each badge
        let badgesWidth;
        if (maxBadgeLength > 0) {
            badgesWidth = ((maxBadgeLength * 16) + (4 * (maxBadgeLength - 1))) + "px";
        } else {
            badgesWidth = "0px";
        }
        document.documentElement.style.setProperty("--badgesColumnWidth", badgesWidth);

        // make the course name column bigger if dates and times aren't shown
        if (daysAndTimesListed) {
            document.documentElement.style.setProperty("--courseNameColumnWidth", "50%");
        } else {
            document.documentElement.style.setProperty("--courseNameColumnWidth", "85%");
        }

        // move the footer to the bottom
        const footer = document.getElementById("footer");
        content.appendChild(footer);

        // Shrink only for shorter guides. A long scheduled + unscheduled list
        // stays full size and continues on the next page.
        if (shrinkToFitPage && displayedCourseCount <= maxCoursesToShrink) {
            scaleToFit();
        } else {
            flowToPages();
        }

        // animate in
        requestAnimationFrame(() => {
            document.querySelectorAll(".page").forEach((sheet) => {
                sheet.classList.add("fly-in");
            });
        });
    
    } else {
        alert("Degree data is missing");
        window.location.href = "./";
    }

    function createSemesterBlock(name) {
        const newBlock = document.createElement("div");
        newBlock.classList.add("semester-block");
        content.appendChild(newBlock);

        const blockTitle = document.createElement("div");
        blockTitle.classList.add("semester-block-header");
        blockTitle.textContent = name;
        newBlock.appendChild(blockTitle);

        const blockTable = document.createElement("table");
        newBlock.appendChild(blockTable);
        
        return blockTable;
    }

    function createCertContainer() {
        const degrees = document.createElement("div");
        degrees.classList.add("degree-boxes");
        content.appendChild(degrees);

        return degrees;
    }

    function createTableRow(table) {
        const newRow = document.createElement("tr");
        table.appendChild(newRow);

        return newRow;
    }

    function addTableData(tableRow, content, visible=true) {
        const tableData = document.createElement("td");
        tableData.appendChild(content);
        tableData.hidden = !visible;
        tableRow.appendChild(tableData);

        return tableData;
    }

    function buildCheckbox() {
        const checkboxDiv = document.createElement("div");
        checkboxDiv.classList.add("checkbox");

        const checkboxImg = document.createElement("img");
        checkboxImg.src = checkboxPath;
        checkboxImg.alt = "";
        checkboxDiv.appendChild(checkboxImg);

        return checkboxDiv;
    }

    function buildCourseName(classCode, courseName) {
        const courseDiv = document.createElement("div");
        courseDiv.classList.add("course-name");

        const classCodeSpan = document.createElement("span");
        classCodeSpan.classList.add("class-code");
        classCodeSpan.textContent = classCode + ": ";
        courseDiv.appendChild(classCodeSpan);

        const courseNameSpan = document.createElement("span");
        courseNameSpan.textContent = courseName;
        courseDiv.appendChild(courseNameSpan);

        return courseDiv;
    }

    function setDegreeDescription(degreeDescription, creditHours) {
        if (!degreeDescription) {
            return;
        }

        const block = document.createElement("div");
        block.textContent = creditHours == null
            ? degreeDescription
            : degreeDescription + " (" + creditHours + " Credit Hours)";
        block.classList.add("degree-box");
        createCertContainer().appendChild(block);
    }

    function buildLimitedEnrollmentBlock() {
        const block = document.createElement("div");
        block.textContent = "The above courses should be completed/or be currently enrolled in prior to registering for programmatic courses";
        block.classList.add("limited-enrollment-box");
        content.appendChild(block);
    }

    function buildTextSpan(text) {
        const span = document.createElement("span");
        span.textContent = text;

        return span;
    }

    function buildBadges(courseType) {
        const badges = document.createElement("div");
        badges.classList.add("badges");
        
        if (courseType == null) return badges;

        // right now the value of courseType is a comma separated string,
        // but I will change the converter to output an array instead.
        // currently using a sample where I manually swapped the strings to arrays.
        for (const type of courseType) {
            if (Object.hasOwn(badgeMap, type)) {
                const badge = createBadge(badgeMap[type][0]);
                badges.appendChild(badge);

                // show legend badge
                const legend = document.getElementById(badgeMap[type][1])
                legend.style.display = "flex";

                // show legend bar
                const legendBar = document.getElementById("icon-legend-bar")
                legendBar.style.display = "flex";
            }
        }

        return badges;

        function createBadge(imagePath) {
            const badge = document.createElement("img");
            badge.classList.add("badge");
            badge.src = imagePath;
            badge.alt = "";

            return badge;
        }
    }

    function setName(degreeName, degreeType) {
        if (!degreeName) {
            throw new Error("Degree name is missing");
        }
        if (!degreeType) {
            throw new Error("Degree type is missing");
        }
    
        const titleContainer = document.getElementById("title-container");
        const titleFirstWords = document.getElementById("title-first-words");
        const titleLastWord = document.getElementById("title-last-word");
        const titleDegreeType = document.getElementById("degree-type");

        const words = degreeName.split(/\s+/); // split at spaces
        if (words.length > 1) {
            const firstWords = words.slice(0, -1).join(" ").toUpperCase();
            const lastWord = words.at(-1).toUpperCase();

            titleFirstWords.textContent = firstWords;
            titleLastWord.textContent = lastWord;
        }
        else {
            titleFirstWords.textContent = degreeName.toUpperCase();
            titleLastWord.textContent = "";
        }

        titleDegreeType.textContent = degreeType;

        // this is also what the printed file name will default to
        const titleCaseName = degreeName
            .toLowerCase()
            .split(" ")
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");
        document.title = titleCaseName + " - " + degreeType;

        if (titleContainer.offsetHeight > 50) {
            // titleContainer.classList.add("small-name");

            // binary search to shrink the container width so it stays centered
            let min = 0;
            let max = titleContainer.offsetWidth;
            const initialHeight = titleContainer.offsetHeight;
            let bestWidth = max;

            while (min <= max) {
                let mid = Math.floor((min + max) / 2);
                titleContainer.style.width = mid + "px";
                if (titleContainer.offsetHeight > initialHeight) {
                    min = mid + 1; // too narrow, caused another line wrap
                } else {
                    bestWidth = mid; // fits, try even narrower
                    max = mid - 1;
                }
            }
            titleContainer.style.width = bestWidth + "px";
        }
    }

    function setProgramStart(programStart) {
        if (programStart !== null && programStart !== "" && programStart !== undefined) {
            if (programStart in programStartMap) {
                document.getElementById("programStartName").textContent = programStartMap[programStart];
                return;
            }
        }
        document.getElementById("programStart").style.display = "none";
    }

    function setProgramTrack(programTrack) {
        if (programTrack !== null && programTrack !== "" && programTrack !== undefined) {
            document.getElementById("programTrackName").textContent = programTrack;
        } else {
            document.getElementById("programTrack").style.display = "none";
        }
    }

    function setYearsValid(yearsValid) {
        if (yearsValid !== null && yearsValid !== "" && yearsValid !== undefined) {
            document.getElementById("years-valid-disclaimer").textContent = "(" + yearsValid + ")";
        } else {
            document.getElementById("years-valid-disclaimer").style.display = "none";
        }
    }

    function parseDayTime(course_days, course_times) {
        let daysString = ""
        let timesString = ""

        if (course_days) {
            let shortDayNames = []
            for (const day of course_days) {
                if (day in dayMap) {
                    shortDayNames.push(dayMap[day])
                }
            }

            for (const [index, word] of shortDayNames.entries()) {
                daysString += word
                if (index !== shortDayNames.length - 1){
                    daysString += "/"
                }
            }
        }

        if (course_times) {
            timesString = course_times
        }

        return daysString + " " + timesString
    }
}

function scaleToFit() {
    const content = document.querySelector('.page-content');
    const header = document.querySelector('.page-header');

    content.style.zoom = 1;

    // 1056px is 11 inches, then subtract header height and bottom padding
    const availableHeight = 1056 - header.clientHeight - 50;
    const contentHeight = content.scrollHeight;

    if (contentHeight > availableHeight) {
        const scaleRatio = availableHeight / contentHeight;
        content.style.zoom = scaleRatio;
    }
}

// letter page height at 96dpi
const pageHeightPx = 1056;

function contentLimit(page) {
    const header = page.querySelector(".page-header");
    const content = page.querySelector(".page-content");
    const headerBlock = header
        ? header.offsetHeight + parseFloat(getComputedStyle(header).marginBottom)
        : 0;
    const pad = content
        ? parseFloat(getComputedStyle(content).paddingTop) + parseFloat(getComputedStyle(content).paddingBottom)
        : 0;

    return pageHeightPx - headerBlock - pad - 16;
}

function flowToPages() {
    const container = document.querySelector(".container");
    const firstPage = document.querySelector(".page");
    const firstContent = firstPage.querySelector(".page-content");
    const pieces = [];

    for (const child of [...firstContent.children]) {
        if (child.classList.contains("semester-block")) {
            const title = child.querySelector(".semester-block-header").textContent;
            for (const row of child.querySelectorAll("tr")) {
                pieces.push({ kind: "course", title, row });
            }
        } else {
            pieces.push({ kind: "node", node: child });
        }
        child.remove();
    }

    let page = firstPage;
    let content = firstContent;
    let openTitle = null;
    let openTable = null;

    const fits = () => content.scrollHeight <= contentLimit(page);

    const startPage = () => {
        page = document.createElement("div");
        page.classList.add("page", "page-continuation");
        content = document.createElement("div");
        content.classList.add("page-content");
        page.appendChild(content);
        container.appendChild(page);
        openTitle = null;
        openTable = null;
    };

    const openSemester = (title) => {
        if (openTitle === title && openTable?.isConnected) {
            return;
        }

        const block = document.createElement("div");
        block.classList.add("semester-block");

        const header = document.createElement("div");
        header.classList.add("semester-block-header");
        header.textContent = title;
        block.appendChild(header);

        const table = document.createElement("table");
        block.appendChild(table);
        content.appendChild(block);

        openTitle = title;
        openTable = table;
    };

    for (const piece of pieces) {
        if (piece.kind === "node") {
            content.appendChild(piece.node);
            if (!fits() && content.childElementCount > 1) {
                content.removeChild(piece.node);
                startPage();
                content.appendChild(piece.node);
            }
            openTitle = null;
            openTable = null;
            continue;
        }

        openSemester(piece.title);
        openTable.appendChild(piece.row);
        if (!fits()) {
            openTable.removeChild(piece.row);
            const block = openTable.parentElement;
            if (openTable.rows.length === 0) {
                block.remove();
            }
            startPage();
            openSemester(piece.title);
            openTable.appendChild(piece.row);
        }
    }
}

function sendInputErrorAlert(message) {
    alert("Input Error: " + message + ", result will be incomplete.");
}
