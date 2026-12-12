
"use strict";

// ==========================================
// EDUCONNECT ADMIN DASHBOARD
// Dashboard interface and browser-side records
// ==========================================

const storageKey = "educonnect_admin_data";
const teacherStorageKey = "educonnect_teacher_data";
const paymentStorageKey = "educonnect_payment_records";

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    return {
      students: Array.isArray(saved.students) ? saved.students : [],
      teachers: Array.isArray(saved.teachers) ? saved.teachers : [],
      classes: Array.isArray(saved.classes) ? saved.classes : [],
      fees: Array.isArray(saved.fees) ? saved.fees : [],
      announcements: Array.isArray(saved.announcements) ? saved.announcements : [],
      parents: Array.isArray(saved.parents) ? saved.parents : [],
      bankDetails: saved.bankDetails || {}
    };
  } catch (error) {
    return {
      students: [],
      teachers: [],
      classes: [],
      fees: [],
      announcements: [],
      parents: [],
      bankDetails: {}
    };
  }
}

let data = loadData();

function saveData() {
  localStorage.setItem(storageKey, JSON.stringify(data));
}

function loadTeacherData() {
  try {
    return JSON.parse(localStorage.getItem(teacherStorageKey)) || {
      results: [],
      attendance: []
    };
  } catch (error) {
    return { results: [], attendance: [] };
  }
}

function loadPayments() {
  try {
    const saved = JSON.parse(localStorage.getItem(paymentStorageKey));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, function(character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[character];
  });
}

function money(value) {
  return "₦" + Number(value || 0).toLocaleString("en-NG");
}

function emptyRow(columns, message) {
  return `<tr><td colspan="${columns}" class="empty">${message}</td></tr>`;
}

// ==========================================
// NAVIGATION
// ==========================================

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(function(page) {
    page.classList.remove("active");
    page.style.display = "none";
  });

  const page = document.getElementById(pageId);

  if (page) {
    page.classList.add("active");
    page.style.display = "block";
  }

  document.querySelectorAll(".nav-btn").forEach(function(button) {
    button.classList.toggle("active", button.dataset.page === pageId);
  });

  const titles = {
    overview: "Overview",
    students: "Students",
    teachers: "Teachers",
    classes: "Classes",
    fees: "School Fees",
    reports: "School Reports",
    announcements: "Announcements",
    parents: "Parent Accounts"
  };

  const title = document.getElementById("pageTitle");
  if (title) title.textContent = titles[pageId] || "Dashboard";

  if (pageId === "fees") renderFeeClassOptions();
  if (pageId === "parents") renderParentStudentOptions();
  if (pageId === "teachers") renderTeacherClassOptions();
}

document.querySelectorAll(".nav-btn").forEach(function(button) {
  button.addEventListener("click", function() {
    showPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-go]").forEach(function(button) {
  button.addEventListener("click", function() {
    showPage(button.dataset.go);
  });
});

// ==========================================
// STUDENTS
// ==========================================

function generateAdmissionNumber() {
  const year = new Date().getFullYear();
  let highest = 0;

  data.students.forEach(function(student) {
    const match = String(student.registrationNumber || "")
      .match(/EDU\/\d{4}\/(\d+)/);

    if (match) highest = Math.max(highest, Number(match[1]));
  });

  return "EDU/" + year + "/" + String(highest + 1).padStart(4, "0");
}

function updateAdmissionNumber() {
  const field = document.getElementById("admissionNumber");

  if (field) {
    field.value = generateAdmissionNumber();
    field.readOnly = true;
  }
}

const studentForm = document.getElementById("studentForm");

if (studentForm) {
  studentForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = document.getElementById("studentName").value.trim();
    const className = document.getElementById("studentClass").value.trim();

    if (!name || !className) {
      alert("Please enter the student's name and class.");
      return;
    }

    const registrationNumber = generateAdmissionNumber();

    data.students.push({
      name: name,
      registrationNumber: registrationNumber,
      className: className
    });

    saveData();
    studentForm.reset();
    updateAdmissionNumber();
    renderAll();

    alert("Student registered successfully.\nAdmission Number: " + registrationNumber);
  });
}

function renderStudents() {
  const table = document.getElementById("studentTable");
  if (!table) return;

  if (!data.students.length) {
    table.innerHTML = emptyRow(4, "No students registered.");
    return;
  }

  table.innerHTML = data.students.map(function(student, index) {
    return `
      <tr>
        <td>${escapeHTML(student.name)}</td>
        <td>${escapeHTML(student.registrationNumber)}</td>
        <td>${escapeHTML(student.className)}</td>
        <td><button type="button" class="record-btn" data-delete-student="${index}">Delete</button></td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// CLASSES
// ==========================================

const classForm = document.getElementById("classForm");

if (classForm) {
  classForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = document.getElementById("className").value.trim();
    const teacher = document.getElementById("classTeacher").value.trim();

    if (!name) {
      alert("Please enter a class name.");
      return;
    }

    const duplicate = data.classes.some(function(item) {
      return item.name.toLowerCase() === name.toLowerCase();
    });

    if (duplicate) {
      alert("This class already exists.");
      return;
    }

    data.classes.push({
      name: name,
      teacher: teacher
    });

    saveData();
    classForm.reset();
    renderAll();

    alert("Class created successfully.");
  });
}

function renderClasses() {
  const table = document.getElementById("classTable");
  if (!table) return;

  if (!data.classes.length) {
    table.innerHTML = emptyRow(3, "No classes created.");
    return;
  }

  table.innerHTML = data.classes.map(function(item, index) {
    return `
      <tr>
        <td>${escapeHTML(item.name)}</td>
        <td>${escapeHTML(item.teacher || item.classTeacher || "Not assigned")}</td>
        <td><button type="button" class="record-btn" data-delete-class="${index}">Delete</button></td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// TEACHERS
// ==========================================

function renderTeacherClassOptions() {
  const container = document.getElementById("teacherClassOptions");
  if (!container) return;

  if (!data.classes.length) {
    container.innerHTML = '<p class="empty">Create classes before assigning teachers.</p>';
    return;
  }

  const selected = Array.from(
    document.querySelectorAll('input[name="teacherClass"]:checked')
  ).map(function(input) {
    return input.value;
  });

  container.innerHTML = data.classes.map(function(item) {
    const checked = selected.includes(item.name) ? "checked" : "";

    return `
      <label>
        <input type="checkbox" name="teacherClass"
          value="${escapeHTML(item.name)}" ${checked}>
        ${escapeHTML(item.name)}
      </label>
    `;
  }).join("");
}

const teacherForm = document.getElementById("teacherForm");

if (teacherForm) {
  teacherForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = document.getElementById("teacherName").value.trim();
    const id = document.getElementById("teacherId").value.trim();
    const password = document.getElementById("teacherPassword").value;

    const subjects = Array.from(
      document.querySelectorAll('input[name="teacherSubject"]:checked')
    ).map(function(input) {
      return input.value;
    });

    const classes = Array.from(
      document.querySelectorAll('input[name="teacherClass"]:checked')
    ).map(function(input) {
      return input.value;
    });

    if (!name || !id || !password) {
      alert("Please complete all teacher details.");
      return;
    }

    if (!data.classes.length) {
      alert("Create at least one class before registering a teacher.");
      return;
    }

    if (!subjects.length || !classes.length) {
      alert("Select at least one subject and one class.");
      return;
    }

    const duplicate = data.teachers.some(function(teacher) {
      return String(teacher.id).toLowerCase() === id.toLowerCase();
    });

    if (duplicate) {
      alert("This Teacher ID already exists.");
      return;
    }

    data.teachers.push({
      name: name,
      id: id,
      password: password,
      subjects: subjects,
      classes: classes
    });

    saveData();
    teacherForm.reset();
    renderAll();

    alert("Teacher record saved.");
  });
}

function renderTeachers() {
  const table = document.getElementById("teacherTable");
  if (!table) return;

  if (!data.teachers.length) {
    table.innerHTML = emptyRow(5, "No teachers registered.");
    return;
  }

  table.innerHTML = data.teachers.map(function(teacher, index) {
    return `
      <tr>
        <td>${escapeHTML(teacher.name)}</td>
        <td>${escapeHTML(teacher.id)}</td>
        <td>${escapeHTML((teacher.subjects || []).join(", "))}</td>
        <td>${escapeHTML((teacher.classes || []).join(", "))}</td>
        <td><button type="button" class="record-btn" data-delete-teacher="${index}">Delete</button></td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// FEES
// ==========================================

function renderFeeClassOptions() {
  const select = document.getElementById("feeClass");
  if (!select) return;

  const previous = select.value;
  const names = data.classes.map(function(item) {
    return item.name;
  });

  select.innerHTML = '<option value="">Select class</option>';

  [...new Set(names)].forEach(function(name) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    select.appendChild(option);
  });

  if (names.includes(previous)) select.value = previous;
}

const feeConfigForm = document.getElementById("feeConfigForm");

if (feeConfigForm) {
  feeConfigForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const className = document.getElementById("feeClass").value;
    const session = document.getElementById("feeSession").value.trim();
    const term = document.getElementById("feeTerm").value;
    const amount = Number(document.getElementById("classFeeAmount").value);

    if (!className || !session || !term || amount <= 0) {
      alert("Please complete all fee details.");
      return;
    }

    const existing = data.fees.find(function(fee) {
      return fee.className === className &&
        fee.session === session &&
        fee.term === term;
    });

    if (existing) {
      existing.amount = amount;
    } else {
      data.fees.push({
        className: className,
        session: session,
        term: term,
        amount: amount
      });
    }

    saveData();
    feeConfigForm.reset();
    renderAll();

    alert("Fee configuration saved.");
  });
}

function renderFees() {
  const table = document.getElementById("feeConfigTable");
  if (!table) return;

  if (!data.fees.length) {
    table.innerHTML = emptyRow(5, "No fee configurations yet.");
    return;
  }

  table.innerHTML = data.fees.map(function(fee, index) {
    return `
      <tr>
        <td>${escapeHTML(fee.className)}</td>
        <td>${escapeHTML(fee.session)}</td>
        <td>${escapeHTML(fee.term)}</td>
        <td>${money(fee.amount)}</td>
        <td><button type="button" class="record-btn" data-delete-fee="${index}">Delete</button></td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// BANK DETAILS
// ==========================================

const bankDetailsForm = document.getElementById("bankDetailsForm");

if (bankDetailsForm) {
  bankDetailsForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const accountNumber = document.getElementById("bankAccountNumber").value.trim();

    if (!/^\d{10}$/.test(accountNumber)) {
      alert("Enter a valid 10-digit account number.");
      return;
    }

    data.bankDetails = {
      bankName: document.getElementById("bankName").value.trim(),
      accountName: document.getElementById("bankAccountName").value.trim(),
      accountNumber: accountNumber
    };

    saveData();

    localStorage.setItem(
      "educonnect_bank_details",
      JSON.stringify(data.bankDetails)
    );

    alert("Bank details saved.");
  });
}

function renderBankDetails() {
  const bank = data.bankDetails || {};

  const bankName = document.getElementById("bankName");
  const accountName = document.getElementById("bankAccountName");
  const accountNumber = document.getElementById("bankAccountNumber");

  if (bankName) bankName.value = bank.bankName || "";
  if (accountName) accountName.value = bank.accountName || "";
  if (accountNumber) accountNumber.value = bank.accountNumber || "";
}

// ==========================================
// PAYMENTS
// ==========================================

function renderPayments() {
  const table = document.getElementById("adminPaymentTable");
  if (!table) return;

  const payments = loadPayments();

  if (!payments.length) {
    table.innerHTML = emptyRow(5, "No payment records yet.");
    return;
  }

  table.innerHTML = payments.map(function(payment) {
    return `
      <tr>
        <td>${escapeHTML(payment.date || payment.paymentDate || "-")}</td>
        <td>${escapeHTML(payment.registrationNumber || payment.studentRegNo || payment.studentId || "-")}</td>
        <td>${money(payment.amount)}</td>
        <td>${escapeHTML(payment.method || payment.paymentMethod || "-")}</td>
        <td>${escapeHTML(payment.status || "Pending")}</td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// ANNOUNCEMENTS
// ==========================================

const announcementForm = document.getElementById("announcementForm");

if (announcementForm) {
  announcementForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const title = document.getElementById("announcementTitle").value.trim();
    const message = document.getElementById("announcementText").value.trim();

    if (!title || !message) {
      alert("Enter an announcement title and message.");
      return;
    }

    data.announcements.unshift({
      title: title,
      message: message,
      date: new Date().toLocaleDateString()
    });

    saveData();
    announcementForm.reset();
    renderAll();

    alert("Announcement published.");
  });
}

function renderAnnouncements() {
  const list = document.getElementById("announcementList");
  const recent = document.getElementById("recentAnnouncements");

  const html = data.announcements.map(function(item, index) {
    return `
      <div class="announcement-card">
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.message)}</p>
        <small>${escapeHTML(item.date || "")}</small>
        <br>
        <button type="button" class="record-btn"
          data-delete-announcement="${index}">Delete</button>
      </div>
    `;
  }).join("");

  if (list) {
    list.innerHTML = html || '<p class="empty">No announcements published.</p>';
  }

  if (recent) {
    recent.innerHTML = data.announcements.slice(0, 3).map(function(item) {
      return `
        <div class="announcement-card">
          <h3>${escapeHTML(item.title)}</h3>
          <p>${escapeHTML(item.message)}</p>
          <small>${escapeHTML(item.date || "")}</small>
        </div>
      `;
    }).join("") || '<p class="empty">No announcements yet.</p>';
  }
}

// ==========================================
// PARENTS
// ==========================================

function renderParentStudentOptions() {
  const select = document.getElementById("parentStudent");
  if (!select) return;

  const previous = select.value;
  select.innerHTML = '<option value="">Select student</option>';

  data.students.forEach(function(student) {
    const option = document.createElement("option");
    option.value = student.registrationNumber;
    option.textContent = student.name + " (" + student.registrationNumber + ")";
    select.appendChild(option);
  });

  select.value = previous;
}

function renderParents() {
  const table = document.getElementById("parentTable");
  if (!table) return;

  if (!data.parents.length) {
    table.innerHTML = emptyRow(5, "No parent accounts registered.");
    return;
  }

  table.innerHTML = data.parents.map(function(parent, index) {
    const student = data.students.find(function(item) {
      return item.registrationNumber === parent.studentRegistrationNumber;
    });

    return `
      <tr>
        <td>${escapeHTML(parent.name)}</td>
        <td>${escapeHTML(parent.email)}</td>
        <td>${escapeHTML(student ? student.name : "Student not found")}</td>
        <td>${escapeHTML(parent.studentRegistrationNumber)}</td>
        <td><button type="button" class="record-btn"
          data-delete-parent="${index}">Delete</button></td>
      </tr>
    `;
  }).join("");
}

const parentForm = document.getElementById("parentForm");

if (parentForm) {
  parentForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = document.getElementById("parentName").value.trim();
    const email = document.getElementById("parentEmail").value.trim().toLowerCase();
    const password = document.getElementById("parentPassword").value;
    const studentRegistrationNumber = document.getElementById("parentStudent").value;

    if (!name || !email || !password || !studentRegistrationNumber) {
      alert("Please complete all parent account details.");
      return;
    }

    const studentExists = data.students.some(function(student) {
      return student.registrationNumber === studentRegistrationNumber;
    });

    if (!studentExists) {
      alert("Please select a valid student.");
      return;
    }

    const duplicate = data.parents.some(function(parent) {
      return parent.email.toLowerCase() === email;
    });

    if (duplicate) {
      alert("A parent account with this email already exists.");
      return;
    }

    data.parents.push({
      name: name,
      email: email,
      password: password,
      studentRegistrationNumber: studentRegistrationNumber
    });

    saveData();
    parentForm.reset();
    renderAll();

    alert("Parent record saved.");
  });
}

// ==========================================
// DASHBOARD COUNTS
// ==========================================

function renderCounts() {
  const payments = loadPayments();

  const confirmed = payments.filter(function(payment) {
    const status = String(payment.status || "").toLowerCase();
    return ["confirmed", "verified", "paid"].includes(status);
  });

  const counts = {
    studentCount: data.students.length,
    teacherCount: data.teachers.length,
    classCount: data.classes.length,
    announcementCount: data.announcements.length,
    reportStudentCount: data.students.length,
    reportTeacherCount: data.teachers.length,
    reportPaymentCount: confirmed.length
  };

  Object.keys(counts).forEach(function(id) {
    const element = document.getElementById(id);
    if  (element) element.textContent = counts[id];
    });
  }
  
  // ==========================================
  // REPORTS
  // ==========================================
  
  function generateStudentReport() {
    if (!data.students.length) return "<p>No student records available.</p>";
  
    return `
      <h3>Student Report</h3>
      <p>Total Students: ${data.students.length}</p>
      <table>
        <thead><tr><th>Name</th><th>Admission Number</th><th>Class</th></tr></thead>
        <tbody>
          ${data.students.map(function(student) {
            return `<tr>
              <td>${escapeHTML(student.name)}</td>
              <td>${escapeHTML(student.registrationNumber)}</td>
              <td>${escapeHTML(student.className)}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    `;
  }
  
  function generatePaymentReport() {
    const payments = loadPayments();
  
    if (!payments.length) return "<p>No payment records available.</p>";
  
    const total = payments.reduce(function(sum, payment) {
      return sum + Number(payment.amount || 0);
    }, 0);
  
    return `
      <h3>Fee Collection Report</h3>
      <p>Total Payment Records: ${payments.length}</p>
      <p>Total Amount Recorded: ${money(total)}</p>
      <table>
        <thead><tr><th>Student</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>
          ${payments.map(function(payment) {
            return `<tr>
              <td>${escapeHTML(payment.registrationNumber || payment.studentRegNo || payment.studentId || "-")}</td>
              <td>${money(payment.amount)}</td>
              <td>${escapeHTML(payment.status || "Pending")}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    `;
  }
  
  function generateTeacherReport() {
    if (!data.teachers.length) return "<p>No teacher records available.</p>";
  
    return `
      <h3>Teacher Report</h3>
      <p>Total Teachers: ${data.teachers.length}</p>
      <table>
        <thead><tr><th>Name</th><th>Teacher ID</th><th>Subjects</th><th>Classes</th></tr></thead>
        <tbody>
          ${data.teachers.map(function(teacher) {
            return `<tr>
              <td>${escapeHTML(teacher.name)}</td>
              <td>${escapeHTML(teacher.id)}</td>
              <td>${escapeHTML((teacher.subjects || []).join(", "))}</td>
              <td>${escapeHTML((teacher.classes || []).join(", "))}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    `;
  }
  
  function generateAttendanceReport() {
    const teacherData = loadTeacherData();
    const records = Array.isArray(teacherData.attendance) ? teacherData.attendance : [];
  
    if (!records.length) return "<p>No attendance records available.</p>";
  
    return `
      <h3>Attendance Report</h3>
      <p>Total Attendance Records: ${records.length}</p>
      <table>
        <thead><tr><th>Student</th><th>Class</th><th>Date</th><th>Status</th></tr></thead>
        <tbody>
          ${records.map(function(record) {
            return `<tr>
              <td>${escapeHTML(record.studentName || record.name || record.registrationNumber || "-")}</td>
              <td>${escapeHTML(record.className || "-")}</td>
              <td>${escapeHTML(record.date || "-")}</td>
              <td>${escapeHTML(record.status || "-")}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    `;
  }
  function generateAcademicReport() {
    const teacherData = loadTeacherData();
    const results = Array.isArray(teacherData.results) ? teacherData.results : [];
  
    if (!results.length) return "<p>No academic results available.</p>";
  
    return `
      <h3>Academic Performance Report</h3>
      <p>Total Result Records: ${results.length}</p>
      <table>
        <thead><tr><th>Student</th><th>Subject</th><th>Score</th><th>Class</th></tr></thead>
        <tbody>
          ${results.map(function(result) {
            return `<tr>
              <td>${escapeHTML(result.studentName || result.name || result.registrationNumber || "-")}</td>
              <td>${escapeHTML(result.subject || "-")}</td>
              <td>${escapeHTML(result.score ?? result.total ?? "-")}</td>
              <td>${escapeHTML(result.className || "-")}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    `;
  }
  
  document.querySelectorAll("[data-report]").forEach(function(button) {
    button.addEventListener("click", function() {
      const output = document.getElementById("reportOutput");
      if (!output) return;
  
      const reports = {
        students: generateStudentReport,
        payments: generatePaymentReport,
        teachers: generateTeacherReport,
        attendance: generateAttendanceReport,
        academic: generateAcademicReport
      };
  
      const reportFunction = reports[button.dataset.report];
      if (!reportFunction) return;
  
      output.innerHTML = reportFunction() +
        '<br><button type="button" class="record-btn" id="printReportBtn">Print Report</button>';
  
      const printButton = document.getElementById("printReportBtn");
  
      if (printButton) {
        printButton.addEventListener("click", function() {
          const printWindow = window.open("", "_blank");
  
          if (!printWindow) {
            alert("Please allow pop-ups to print this report.");
            return;
          }
  
          printWindow.document.write(`
            <html>
            <head>
              <title>EduConnect Report</title>
              <style>
                body { font-family: Arial, sans-serif; padding: 20px; }
                table { width: 100%; border-collapse: collapse; }
                th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }
              </style>
            </head>
            <body>${output.innerHTML}</body>
            </html>
          `);
  
          printWindow.document.close();
          printWindow.focus();
          printWindow.print();
        });
      }
    });
  });
  
  // ==========================================
  // DELETE RECORDS
  // ==========================================
  
  document.addEventListener("click", function(event) {
    const target = event.target.closest("button");
    if (!target) return;
  
    if (target.dataset.deleteStudent !== undefined) {
      const index = Number(target.dataset.deleteStudent);
  
      if (confirm("Delete this student record?")) {
        data.students.splice(index, 1);
        saveData();
        renderAll();
        updateAdmissionNumber();
      }
    }
  
    if (target.dataset.deleteTeacher !== undefined) {
      const index = Number(target.dataset.deleteTeacher);
  
      if (confirm("Delete this teacher record?")) {
        data.teachers.splice(index, 1);
        saveData();
        renderAll();
      }
    }
  
    if (target.dataset.deleteClass !== undefined) {
      const index = Number(target.dataset.deleteClass);
  
      if (confirm("Delete this class record?")) {
        data.classes.splice(index, 1);
        saveData();
        renderAll();
      }
    }
  
    if (target.dataset.deleteFee !== undefined) {
      const index = Number(target.dataset.deleteFee);
  
      if (confirm("Delete this fee configuration?")) {
        data.fees.splice(index, 1);
        saveData();
        renderAll();
      }
    }
  
    if (target.dataset.deleteParent !== undefined) {
      const index = Number(target.dataset.deleteParent);
  
      if (confirm("Delete this parent record?")) {
        data.parents.splice(index, 1);
        saveData();
        renderAll();
      }
    }
  
    if (target.dataset.deleteAnnouncement !== undefined) {
      const index = Number(target.dataset.deleteAnnouncement);
  
      if (confirm("Delete this announcement?")) {
        data.announcements.splice(index, 1);
        saveData();
        renderAll();
      }
    }
  });
  
  // ==========================================
  // LOG OUT
  // ==========================================
  
  const logoutBtn = document.getElementById("logoutBtn");
  
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async function() {
      if (!confirm("Are you sure you want to log out?")) return;
  
      try {
        if (typeof supabaseClient !== "undefined") {
          await supabaseClient.auth.signOut();
        }
      } catch (error) {
        console.error("Logout error:", error);
      }
  
      sessionStorage.removeItem("educonnect_logged_in_admin");
      sessionStorage.removeItem("educonnect_logged_in_user");
  
      window.location.href = "index.html";
    });
  }
  
  // ==========================================
  // REFRESH DASHBOARD
  // ==========================================
  
  function renderAll() {
    data = loadData();
    
    renderStudents();
    renderTeacherClassOptions();
    renderTeachers();
    renderClasses();
    renderFeeClassOptions();
    renderFees();
    renderPayments();
    renderAnnouncements();
    renderParentStudentOptions();
    renderParents();
    renderCounts();
    renderBankDetails();
  }
  
  renderAll();
  updateAdmissionNumber();
