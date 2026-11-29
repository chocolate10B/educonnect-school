
// EduConnect Student Dashboard

const adminStorageKey = "educonnect_admin_data";
const teacherStorageKey = "educonnect_teacher_data";
const loggedInStudentKey = "educonnect_logged_in_student";

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch (error) {
    return {};
  }
}

const schoolData = readStorage(adminStorageKey);
const teacherData = readStorage(teacherStorageKey);

const students = Array.isArray(schoolData.students)
  ? schoolData.students : [];

const results = Array.isArray(teacherData.results)
  ? teacherData.results : [];

const attendance = Array.isArray(teacherData.attendance)
  ? teacherData.attendance : [];

const announcements = Array.isArray(schoolData.announcements)
  ? schoolData.announcements : [];

const loggedInStudent = sessionStorage.getItem(loggedInStudentKey);

function safe(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(char) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char];
  });
}

function sameText(a, b) {
  return String(a || "").trim().toLowerCase() ===
    String(b || "").trim().toLowerCase();
}

const currentStudent = students.find(function(student) {
  return sameText(student.registrationNumber, loggedInStudent);
});

// Show one dashboard section at a time
function showSection(sectionId) {
  document.querySelectorAll(".details-section").forEach(function(section) {
    section.style.display = "none";
  });

  const selected = document.getElementById(sectionId);

  if (selected) {
    selected.style.display = "block";
    selected.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }
}

// Student profile
function renderProfile() {
  const section = document.getElementById("profile");
  if (!section) return;

  if (!currentStudent) {
    section.innerHTML = `
      <h2>My Profile</h2>
      <p>Student profile not found. Please sign in again.</p>
    `;
    return;
  }

  const hiddenFields = [
    "password",
    "studentPassword",
    "id"
  ];

  let profileHTML = `
    <h2>My Profile</h2>
    <div class="record-card">
  `;

  Object.keys(currentStudent).forEach(function(key) {
    if (hiddenFields.includes(key)) return;

    const label = key
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, function(letter) {
        return letter.toUpperCase();
      });

    profileHTML += `
      <p><strong>${safe(label)}:</strong>
      ${safe(currentStudent[key])}</p>
    `;
  });

  profileHTML += "</div>";
  section.innerHTML = profileHTML;
}

// Student results
function renderResults() {
  const section = document.getElementById("results");
  if (!section) return;

  const studentResults = results.filter(function(item) {
    return currentStudent &&
      sameText(item.registrationNumber, currentStudent.registrationNumber);
  });

  let html = "<h2>My Results</h2>";

  if (studentResults.length === 0) {
    html += "<p>No results available yet.</p>";
  } else {
    html += `
      <div style="overflow-x:auto">
        <table>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Test</th>
              <th>Exam</th>
              <th>Total</th>
              <th>Grade</th>
              <th>Remark</th>
            </tr>
          </thead>
          <tbody>
    `;

    studentResults.forEach(function(item) {
      const total = Number(item.total) || 0;

      html += `
        <tr>
          <td>${safe(item.subject)}</td>
          <td>${safe(item.test)}</td>
          <td>${safe(item.exam)}</td>
          <td>${total}</td>
          <td>${safe(item.grade)}</td>
          <td>${safe(item.remark)}</td>
        </tr>
      `;
    });

    html += "</tbody></table></div>";
  }

  section.innerHTML = html;
}

// Student attendance
function renderAttendance() {
  const section = document.getElementById("attendance");
  if (!section) return;

  const studentAttendance = attendance.filter(function(item) {
    return currentStudent &&
      sameText(item.registrationNumber, currentStudent.registrationNumber);
  });

  let html = "<h2>My Attendance</h2>";

  if (studentAttendance.length === 0) {
    html += "<p>No attendance records available.</p>";
  } else {
    html += `
      <div style="overflow-x:auto">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
    `;

    studentAttendance.forEach(function(item) {
      html += `
        <tr>
          <td>${safe(item.date)}</td>
          <td>${safe(item.status)}</td>
        </tr>
      `;
    });

    html += "</tbody></table></div>";
  }

  section.innerHTML = html;
}

// School announcements
function renderAnnouncements() {
  const section = document.getElementById("announcements");
  if (!section) return;

  let html = "<h2>Announcements</h2>";

  if (announcements.length === 0) {
    html += "<p>No announcements available.</p>";
  } else {
    announcements.forEach(function(item) {
      html += `
        <div class="record-card">
          <h3>${safe(item.title)}</h3>
          <p>${safe(item.message || item.text || "")}</p>
          <small>${safe(item.date)}</small>
        </div>
      `;
    });
  }

  section.innerHTML = html;
}

// Logout
const logoutButton = document.getElementById("logoutBtn");

if (logoutButton) {
  logoutButton.addEventListener("click", function() {
    sessionStorage.removeItem(loggedInStudentKey);
    window.location.href = "index.html";
  });
}

// Load dashboard
function loadStudentDashboard() {
  const welcome = document.querySelector(".welcome-card h1");

  if (welcome && currentStudent) {
    welcome.textContent = "Welcome, " + currentStudent.name + "!";
  }

  renderProfile();
  renderResults();
  renderAttendance();
  renderAnnouncements();
}

loadStudentDashboard();
