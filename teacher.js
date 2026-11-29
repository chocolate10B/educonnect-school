const storageKey = "educonnect_admin_data";
const teacherStorageKey = "educonnect_teacher_data";
const loggedInTeacherKey = "educonnect_logged_in_teacher";

function loadAdminData() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey)) || {};
    return {
      students: Array.isArray(data.students) ? data.students : [],
      teachers: Array.isArray(data.teachers) ? data.teachers : [],
      classes: Array.isArray(data.classes) ? data.classes : [],
      announcements: Array.isArray(data.announcements)
        ? data.announcements
        : []
    };
  } catch (error) {
    return { students: [], teachers: [], classes: [], announcements: [] };
  }
}

function loadTeacherData() {
  try {
    const data = JSON.parse(localStorage.getItem(teacherStorageKey)) || {};
    return {
      results: Array.isArray(data.results) ? data.results : [],
      attendance: Array.isArray(data.attendance) ? data.attendance : []
    };
  } catch (error) {
    return { results: [], attendance: [] };
  }
}

const schoolData = loadAdminData();
const teacherData = loadTeacherData();
const loggedInTeacherId = sessionStorage.getItem(loggedInTeacherKey);

const currentTeacher = schoolData.teachers.find(function(teacher) {
  return String(teacher.id) === String(loggedInTeacherId);
});

const assignedClasses = currentTeacher && Array.isArray(currentTeacher.classes)
  ? currentTeacher.classes.map(String)
  : [];

const assignedSubjects = currentTeacher && Array.isArray(currentTeacher.subjects)
  ? currentTeacher.subjects.map(String)
  : [];

function saveTeacherData() {
  localStorage.setItem(teacherStorageKey, JSON.stringify(teacherData));
}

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

function sameText(first, second) {
  return String(first || "").trim().toLowerCase() ===
    String(second || "").trim().toLowerCase();
}

function teacherHasClass(className) {
  return assignedClasses.some(function(item) {
    return sameText(item, className);
  });
}

function teacherHasSubject(subjectName) {
  return assignedSubjects.some(function(item) {
    return sameText(item, subjectName);
  });
}

function getTeacherStudents() {
  return schoolData.students.filter(function(student) {
    return teacherHasClass(student.className);
  });
}

function findStudent(registrationNumber) {
  return getTeacherStudents().find(function(student) {
    return sameText(student.registrationNumber, registrationNumber);
  });
}

// Navigation
function showPage(pageId) {
  document.querySelectorAll(".page").forEach(function(page) {
    page.classList.remove("active");
  });

  document.querySelectorAll(".nav-btn").forEach(function(button) {
    button.classList.remove("active");
  });

  const page = document.getElementById(pageId);
  if (!page) return;

  page.classList.add("active");

  const button = document.querySelector(
    '.nav-btn[data-page="' + pageId + '"]'
  );

  if (button) button.classList.add("active");

  const titles = {
    overview: "Teacher Overview",
    classes: "My Classes",
    students: "My Students",
    results: "Student Results",
    attendance: "Attendance",
    announcements: "Announcements"
  };

  document.getElementById("pageTitle").textContent =
    titles[pageId] || "Teacher Dashboard";
}

document.querySelectorAll(".nav-btn").forEach(function(button) {
  button.addEventListener("click", function() {
    showPage(button.dataset.page);
  });
});

document.querySelectorAll(".action-btn").forEach(function(button) {
  button.addEventListener("click", function() {
    showPage(button.dataset.go);
  });
});

// Display only this teacher's assigned classes
function renderClasses() {
  const list = document.getElementById("classList");

  if (!currentTeacher) {
    list.innerHTML = "<p>No registered teacher account is signed in.</p>";
    return;
  }

  if (assignedClasses.length === 0) {
    list.innerHTML = "<p>No classes have been assigned to your account yet.</p>";
    return;
  }

  list.innerHTML = assignedClasses.map(function(className) {
    const subjectsForClass = assignedSubjects.length
      ? assignedSubjects.map(safe).join(", ")
      : "No subjects assigned";

    return `
      <div class="record-card">
        <strong>${safe(className)}</strong>
        <p>Assigned Subjects: ${subjectsForClass}</p>
      </div>
    `;
  }).join("");
}

// Display only students in this teacher's assigned classes
function renderStudents() {
  const table = document.getElementById("studentTable");
  const students = getTeacherStudents();

  if (!currentTeacher || students.length === 0) {
    table.innerHTML =
      '<tr><td colspan="3">No students found in your assigned classes.</td></tr>';
    return;
  }

  table.innerHTML = students.map(function(student) {
    return `
      <tr>
        <td>${safe(student.registrationNumber)}</td>
        <td>${safe(student.name)}</td>
        <td>${safe(student.className)}</td>
      </tr>
    `;
  }).join("");
}

// Enter results
document.getElementById("resultForm").addEventListener("submit", function(event) {
  event.preventDefault();

  if (!currentTeacher) {
    alert("Please sign in using a registered teacher account.");
    return;
  }

  const registrationNumber =
    document.getElementById("resultStudent").value.trim();

  const student = findStudent(registrationNumber);

  if (!student) {
    alert("Student not found in your assigned classes.");
    return;
  }

  const subject = document.getElementById("resultSubject").value.trim();

  if (!teacherHasSubject(subject)) {
    alert("You are not assigned to teach this subject.");
    return;
  }

  const test = Number(document.getElementById("testScore").value);
  const exam = Number(document.getElementById("examScore").value);

  if (
    !Number.isFinite(test) ||
    !Number.isFinite(exam) ||
    test < 0 || test > 40 ||
    exam < 0 || exam > 60
  ) {
    alert("Test must be 0–40 and examination must be 0–60.");
    return;
  }

  const existingResult = teacherData.results.find(function(item) {
    return sameText(item.registrationNumber, registrationNumber) &&
      sameText(item.subject, subject) &&
      String(item.teacherId || "") === String(currentTeacher.id);
  });

  const result = {
    registrationNumber: student.registrationNumber,
    studentName: student.name,
    className: student.className,
    subject: subject,
    test: test,
    exam: exam,
    total: test + exam,
    teacherId: currentTeacher.id
  };

  if (existingResult) {
    Object.assign(existingResult, result);
  } else {
    teacherData.results.push(result);
  }

  saveTeacherData();
  this.reset();
  renderAll();

  alert("Student result saved successfully.");
});

// Record attendance
document.getElementById("attendanceForm").addEventListener("submit", function(event) {
  event.preventDefault();

  if (!currentTeacher) {
    alert("Please sign in using a registered teacher account.");
    return;
  }

  const registrationNumber =
    document.getElementById("attendanceStudent").value.trim();

  const student = findStudent(registrationNumber);

  if (!student) {
    alert("Student not found in your assigned classes.");
    return;
  }

  const status = document.getElementById("attendanceStatus").value;
  const today = new Date().toLocaleDateString();

  const existing = teacherData.attendance.find(function(item) {
    return sameText(item.registrationNumber, registrationNumber) &&
      item.date === today &&
      String(item.teacherId || "") === String(currentTeacher.id);
  });

  if (existing) {
    existing.status = status;
  } else {
    teacherData.attendance.push({
      registrationNumber: student.registrationNumber,
      studentName: student.name,
      className: student.className,
      status: status,
      date: today,
      teacherId: currentTeacher.id
    });
  }

  saveTeacherData();
  this.reset();
  renderAll();

  alert("Attendance saved successfully.");
});

// Display this teacher's recorded results
function renderResults() {
  const table = document.getElementById("resultTable");

  const results = currentTeacher
    ? teacherData.results.filter(function(item) {
        return String(item.teacherId || "") === String(currentTeacher.id);
      })
    : [];

  if (results.length === 0) {
    table.innerHTML =
      '<tr><td colspan="5">No results entered.</td></tr>';
    return;
  }

  table.innerHTML = results.map(function(item) {
    return `
      <tr>
        <td>${safe(item.registrationNumber)}</td>
        <td>${safe(item.subject)}</td>
        <td>${safe(item.test)}</td>
        <td>${safe(item.exam)}</td>
        <td>${safe(item.total)}</td>
      </tr>
    `;
  }).join("");
}

// Display this teacher's attendance records
function renderAttendance() {
  const table = document.getElementById("attendanceTable");

  const records = currentTeacher
    ? teacherData.attendance.filter(function(item) {
        return String(item.teacherId || "") === String(currentTeacher.id);
      })
    : [];

  if (records.length === 0) {
    table.innerHTML =
      '<tr><td colspan="3">No attendance records.</td></tr>';
    return;
  }

  table.innerHTML = records.map(function(item) {
    return `
      <tr>
        <td>${safe(item.registrationNumber)}</td>
        <td>${safe(item.status)}</td>
        <td>${safe(item.date)}</td>
      </tr>
    `;
  }).join("");
}

// Display announcements
function renderAnnouncements() {
  const list = document.getElementById("announcementList");

  if (schoolData.announcements.length === 0) {
    list.innerHTML = "<p>No announcements available.</p>";
    return;
  }

  list.innerHTML = schoolData.announcements.map(function(item) {
    return `
      <div class="record-card">
        <h3>${safe(item.title)}</h3>
        <p>${safe(item.message)}</p>
        <small>${safe(item.date)}</small>
      </div>
    `;
  }).join("");
}

// Update dashboard
function renderAll() {
  document.getElementById("classCount").textContent =
    currentTeacher ? assignedClasses.length : 0;

  document.getElementById("studentCount").textContent =
    currentTeacher ? getTeacherStudents().length : 0;

  document.getElementById("resultCount").textContent =
    currentTeacher
      ? teacherData.results.filter(function(item) {
          return String(item.teacherId || "") === String(currentTeacher.id);
        }).length
      : 0;

  const welcome = document.querySelector(".welcome-card h2");

  if (welcome) {
    welcome.textContent = currentTeacher
      ? "Welcome, " + currentTeacher.name + "!"
      : "Welcome, Teacher!";
  }

  renderClasses();
  renderStudents();
  renderResults();
  renderAttendance();
  renderAnnouncements();
}

// Log out
document.getElementById("logoutBtn").addEventListener("click", function() {
  sessionStorage.removeItem(loggedInTeacherKey);
  window.location.href = "index.html";
});

renderAll();    