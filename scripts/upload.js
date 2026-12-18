import { parseCompletionGuide } from "./convert.js";

const dropzoneContainer = document.getElementById("cv-drop-zone");
const fileInput = document.getElementById("cv-upload");
const messagePanel = document.getElementById("upload-messages");
const messageTitle = document.getElementById("upload-messages-title");
const messageList = document.getElementById("upload-messages-list");

fileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file.name.endsWith(".csv")) {
        convert(file);
    }

    // allows re-uploading the same file after fixing it
    fileInput.value = "";
});

// stop the cursor from showing the plus icon when file is being dragged over blank space
window.addEventListener("dragover", (e) => {
    if (!dropzoneContainer.contains(e.target)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "none";
    }
});

window.addEventListener("drop", (e) => {
    if (!dropzoneContainer.contains(e.target)) {
        e.preventDefault();
    }
});

dropzoneContainer.addEventListener("dragover", (e) => {
    e.preventDefault()

    const isValid = Array.from(e.dataTransfer.items).every(item => {
        return item.kind === "file" && item.type === "text/csv";
    })

    if (isValid) {
        e.dataTransfer.dropEffect = "copy";
        dropzoneContainer.classList.add("dragging");
    } else {
        e.dataTransfer.dropEffect = "none";
        dropzoneContainer.classList.add("dragging-invalid");
    }
});

dropzoneContainer.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzoneContainer.classList.remove("dragging");

    const file = e.dataTransfer.files[0];

    if (file && file.name.endsWith(".csv")) {
        convert(file);
    }
});

dropzoneContainer.addEventListener("dragleave", (e) => {
    dropzoneContainer.classList.remove("dragging");
    dropzoneContainer.classList.remove("dragging-invalid");
});

async function convert(file) {
    hideMessages();

    let parsed;
    try {
        parsed = await parseCompletionGuide(file);
    } catch (e) {
        showMessages("This file couldn't be read. Check that it was made from the template.", [e.message]);
        return;
    }

    const { data, errors } = parsed;

    if (errors.length > 0) {
        const problems = errors.length === 1 ? "1 problem" : `${errors.length} problems`;
        showMessages(`Please fix ${problems} and upload the file again.`, errors);
        return;
    }

    sessionStorage.setItem("csvData", JSON.stringify(data));
    window.location.href = "guide.html";
}

function showMessages(title, messages) {
    messageTitle.textContent = title;
    messageList.replaceChildren(...messages.map((message) => {
        const item = document.createElement("li");
        item.textContent = message;
        return item;
    }));

    messagePanel.hidden = false;
}

function hideMessages() {
    messagePanel.hidden = true;
}
