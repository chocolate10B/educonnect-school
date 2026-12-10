
"use strict";

// ==========================================
// EDUCONNECT - SUPABASE ADMIN DASHBOARD
// ==========================================

const storageKey = "educonnect_admin_data";

let schoolId = null;
let currentAdmin = null;
let data = {
  students: [],
  teachers: [],
  classes: [],
  fees: [],
  announcements: [],
  parents: [],
  bankDetails: {},
  subjects: [],
  payments: [],
  attendance: [],
  results: []
};

let loadingDashboard = false;

// ==========================================
// GENERAL HELPERS
// ==========================================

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
  return `<tr><td colspan="${columns}" class="empty">${escapeHTML(message)}</td></tr>`;
}

function showMessage(message) {
  alert(message);
}

function getElement(id) {
  return document.getElementById(id);
}

function getClassByName(name) {
  return data.classes.find(function(item) {
    return String(item.name).toLowerCase() === String(name).toLowerCase();
  });
}

function getTeacherByCode(code) {
  return data.teachers.find(function(item) {
    return String(item.teacher_code).toLowerCase() === String(code).toLowerCase();
  });
}

function getStudentByRegistration(number) {
  return data.students.find(function(item) {
    return item.registration_number === number;
  });
}

function checkSupabase() {
  if (typeof supabaseClient === "undefined") {
    showMessage("Supabase connection is missing. Check supabase-config.js.");
    return false;
  }

  return true;
}

// ==========================================
// ADMINISTRATOR AUTHENTICATION
// ==========================================

async function verifyAdministrator() {
  if (!checkSupabase()) return false;

  const savedSession = sessionStorage.getItem("educonnect_logged_in_admin");

  if (!savedSession) {
    window.location.replace("index.html");
    return false;
  }

  const { data: authData, error: authError } =
    await supabaseClient.auth.getUser();

  if (authError || !authData.user) {
    sessionStorage.removeItem("educonnect_logged_in_admin");
    window.location.replace("index.html");
    return false;
  }

  const user = authData.user;

  const { data: membership, error: membershipError } =
    await supabaseClient
      .from("school_members")
      .select("school_id, user_id, role")
      .eq("user_id", user.id)
      .eq("role", "administrator")
      .maybeSingle();

  if (membershipError || !membership) {
    showMessage("Administrator membership could not be verified. Please sign in again.");
    await supabaseClient.auth.signOut();
    sessionStorage.removeItem("educonnect_logged_in_admin");
    window.location.replace("index.html");
    return false;
  }

  schoolId = membership.school_id;
  currentAdmin = user;

  const { data: school, error: schoolError } =
    await supabaseClient
      .from("schools")
      .select("id, name, school_code")
      .eq("id", schoolId)
      .maybeSingle();

  if (schoolError || !school) {
    showMessage("Your school information could not be loaded.");
    return false;
  }

  const sessionInfo = {
    user_id: user.id,
    school_id: school.id,
    school_code: school.school_code,
    role: "administrator"
  };

  sessionStorage.setItem(
    "educonnect_logged_in_admin",
    JSON.stringify(sessionInfo)
  );

  const title = getElement("pageTitle");
  if (title) title.textContent = school.name + " - Overview";

  return true;
}

// ==========================================
// LOAD SCHOOL RECORDS FROM SUPABASE
// ==========================================

async function loadData() {
  const requests = await Promise.all([
    supabaseClient.from("students")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("teachers")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("classes")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("fee_configurations")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("announcements")
      .select("*").eq("school_id", schoolId)
      .order("created_at", { ascending: false }),

    supabaseClient.from("parents")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("subjects")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("payments")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("attendance")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("results")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("bank_accounts")
      .select("*").eq("school_id", schoolId)
  ]);

  const names = [
    "students",
    "teachers",
    "classes",
    "fees",
    "announcements",
    "parents",
    "subjects",
    "payments",
    "attendance",
    "results",
    "bankAccounts"
  ];

  for (let i = 0; i < requests.length; i++) {
    if (requests[i].error) {
      console.error("Supabase loading error:", names[i], requests[i].error);
      throw new Error(
        "Could not load " + names[i] + ": " + requests[i].error.message
      );
    }
  }

  data.students = requests[0].data || [];
  data.teachers = requests[1].data || [];
  data.classes = requests[2].data || [];
  data.fees = requests[3].data || [];
  data.announcements = requests[4].data || [];
  data.parents = requests[5].data || [];
  data.subjects = requests[6].data || [];
  data.payments = requests[7].data || [];
  data.attendance = requests[8].data || [];
  data.results = requests[9].data || [];

  const bank = (requests[10].data || [])[0];

  data.bankDetails = bank ? {
    id: bank.id,
    bankName: bank.bank_name,
    accountName: bank.account_name,
    accountNumber: bank.account_number
  } : {};
}

// ==========================================
// NAVIGATION
// ==========================================

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(function(page) {
    page.classList.remove("active");
    page.style.display = "none";
  });

  const page = getElement(pageId);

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

  const title = getElement("pageTitle");
  if (title) title.textContent = titles[pageId] || "Dashboard";

  if (pageId === "fees") renderFeeClassOptions();
  if (pageId === "parents") renderParentStudentOptions();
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
// STUDENT REGISTRATION
// ==========================================

function generateAdmissionNumber() {
  const year = new Date().getFullYear();
  let highest = 0;

  data.students.forEach(function(student) {
    const match = String(student.registration_number || "")
      .match(/EDU\/\d{4}\/(\d+)/);

    if (match) highest = Math.max(highest, Number(match[1]));
  });

  return "EDU/" + year + "/" + String(highest + 1).padStart(4, "0");
}

function updateAdmissionNumber() {
  const field = getElement("admissionNumber");

  if (field) {
    field.value = generateAdmissionNumber();
    field.readOnly = true;
  }
}

const studentForm = getElement("studentForm");

if (studentForm) {
  studentForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = getElement("studentName").value.trim();
    const className = getElement("studentClass").value.trim();

    if (!name || !className) {
      showMessage("Enter the student's name and class.");
      return;
    }

    const selectedClass = getClassByName(className);

    if (!selectedClass) {
      showMessage("This class does not exist yet. Create the class first.");
      return;
    }

    const registrationNumber = generateAdmissionNumber();

    const { error } = await supabaseClient
      .from("students")
      .insert({
        school_id: schoolId,
        name: name,
        registration_number: registrationNumber,
        class_id: selectedClass.id
      });

    if (error) {
      showMessage("Student registration failed: " + error.message);
      return;
    }

    studentForm.reset();
    await refreshDashboard();

    showMessage(
      "Student registered successfully.\nAdmission Number: " +
      registrationNumber
    );
  });
}

function renderStudents() {
  const table = getElement("studentTable");
  if (!table) return;

  if (!data.students.length) {
    table.innerHTML = emptyRow(4, "No students registered.");
    return;
  }

  table.innerHTML = data.students.map(function(student) {
    const classItem = data.classes.find(function(item) {
      return item.id === student.class_id;
    });

    return `
      <tr>
        <td>${escapeHTML(student.name)}</td>
        <td>${escapeHTML(student.registration_number)}</td>
        <td>${escapeHTML(classItem ? classItem.name : "Unassigned")}</td>
        <td>
          <button type="button" class="record-btn"
            data-delete-student="${escapeHTML(student.id)}">
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// TEACHER REGISTRATION AND ASSIGNMENTS
// ==========================================

const teacherForm = getElement("teacherForm");

if (teacherForm) {
  teacherForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = getElement("teacherName").value.trim();
    const code = getElement("teacherId").value.trim();

    const subjects = Array.from(
      document.querySelectorAll('input[name="teacherSubject"]:checked')
    ).map(input => input.value);

    const classes = Array.from(
      document.querySelectorAll('input[name="teacherClass"]:checked')
    ).map(input => input.value);

    if (!name || !code) {
      showMessage("Enter the teacher's name and Teacher ID.");
      return;
    }

    if (!subjects.length || !classes.length) {
      showMessage("Select at least one subject and one class.");
      return;
    }

    const duplicate = data.teachers.some(function(teacher) {
      return String(teacher.teacher_code).toLowerCase() === code.toLowerCase();
    });

    if (duplicate) {
      showMessage("This Teacher ID already exists.");
      return;
    }

    const subjectRecords = subjects.map(function(subjectName) {
      return data.subjects.find(function(subject) {
        return subject.name.toLowerCase() === subjectName.toLowerCase();
      });
    });

    if (subjectRecords.some(item => !item)) {
      showMessage(
        "One or more selected subjects do not exist in this school's Subjects table. " +
        "Please add those subjects in Supabase first."
      );
      return;
    }

    const classRecords = classes.map(getClassByName);

    if (classRecords.some(item => !item)) {
      showMessage("One or more selected classes do not exist. Create them first.");
      return;
    }

    const { data: newTeacher, error } = await supabaseClient
      .from("teachers")
      .insert({
        school_id: schoolId,
        teacher_code: code,
        name: name,
        user_id: null
      })
      .select()
      .single();

    if (error) {
      showMessage("Teacher registration failed: " + error.message);
      return;
    }

    const assignments = [];

    classRecords.forEach(function(classItem) {
      subjectRecords.forEach(function(subjectItem) {
        assignments.push({
          school_id: schoolId,
          teacher_id: newTeacher.id,
          class_id: classItem.id,
          subject_id: subjectItem.id
        });
      });
    });

    const { error: assignmentError } = await supabaseClient
      .from("teacher_assignments")
      .insert(assignments);

    if (assignmentError) {
      showMessage(
        "Teacher was saved, but the class/subject assignments failed: " +
        assignmentError.message
      );
      await refreshDashboard();
      return;
    }

    teacherForm.reset();
    await refreshDashboard();

    showMessage(
      "Teacher record and assignments saved successfully.\n\n" +
      "The Teacher ID is " + code +
      ". A separate secure process is still needed to activate the teacher's login account."
    );
  });
}

function renderTeachers() {
  const table = getElement("teacherTable");
  if (!table) return;

  if (!data.teachers.length) {
    table.innerHTML = emptyRow(5, "No teachers registered.");
    return;
  }

  table.innerHTML = data.teachers.map(function(teacher) {
    const assignments = data._assignments
      ? data._assignments.filter(item => item.teacher_id === teacher.id)
      : [];

    const subjectNames = [...new Set(assignments.map(function(item) {
      const subject = data.subjects.find(s => s.id === item.subject_id);
      return subject ? subject.name : "";
    }).filter(Boolean))];

    const classNames = [...new Set(assignments.map(function(item) {
      const classItem = data.classes.find(c => c.id === item.class_id);
      return classItem ? classItem.name : "";
    }).filter(Boolean))];

    return `
      <tr>
        <td>${escapeHTML(teacher.name)}</td>
        <td>${escapeHTML(teacher.teacher_code)}</td>
        <td>${escapeHTML(subjectNames.join(", "))}</td>
        <td>${escapeHTML(classNames.join(", "))}</td>
        <td>
          <button type="button" class="record-btn"
            data-delete-teacher="${escapeHTML(teacher.id)}">
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// CLASS MANAGEMENT
// ==========================================

const classForm = getElement("classForm");

if (classForm) {
  classForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = getElement("className").value.trim();
    const teacherCode = getElement("classTeacher").value.trim();

    if (!name || !teacherCode) {
      showMessage("Enter the class name and class teacher's Teacher ID.");
      return;
    }

    if (data.classes.some(item =>
      item.name.toLowerCase() === name.toLowerCase()
    )) {
      showMessage("This class already exists.");
      return;
    }

    const teacher = getTeacherByCode(teacherCode);

    if (!teacher) {
      showMessage("That Teacher ID was not found. Register the teacher first.");
      return;
    }

    const { error } = await supabaseClient
      .from("classes")
      .insert({
        school_id: schoolId,
        name: name,
        class_teacher_id: teacher.id
      });

    if (error) {
      showMessage("Class creation failed: " + error.message);
      return;
    }

    classForm.reset();
    await refreshDashboard();
    showMessage("Class created successfully.");
  });
}

function renderClasses() {
  const table = getElement("classTable");
  if (!table) return;

  if (!data.classes.length) {
    table.innerHTML = emptyRow(3, "No classes created.");
    return;
  }

  table.innerHTML = data.classes.map(function(item) {
    const teacher = data.teachers.find(t => t.id === item.class_teacher_id);

    return `
      <tr>
        <td>${escapeHTML(item.name)}</td>
        <td>${escapeHTML(teacher ? teacher.name : "Not assigned")}</td>
        <td>
          <button type="button" class="record-btn"
            data-delete-class="${escapeHTML(item.id)}">
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// FEE CONFIGURATION
// ==========================================

function renderFeeClassOptions() {
  const select = getElement("feeClass");
  if (!select) return;

  const previous = select.value;

  select.innerHTML = '<option value="">Select class</option>';

  data.classes.forEach(function(item) {
    const option = document.createElement("option");
    option.value = item.name;
    option.textContent = item.name;
    select.appendChild(option);
  });

  if (data.classes.some(item => item.name === previous)) {
    select.value = previous;
  }
}

const feeConfigForm = getElement("feeConfigForm");

if (feeConfigForm) {
  feeConfigForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const className = getElement("feeClass").value;
    const session = getElement("feeSession").value.trim();
    const term = getElement("feeTerm").value;
    const amount = Number(getElement("classFeeAmount").value);

    const classItem = getClassByName(className);

    if (!classItem || !session || !term || amount <= 0) {
      showMessage("Complete all fee details and select a valid class.");
      return;
    }

    const existing = data.fees.find(function(fee) {
      return fee.class_id === classItem.id &&
        fee.academic_session === session &&
        fee.term === term;
    });

    let result;

    if (existing) {
      result = await supabaseClient
        .from("fee_configurations")
        .update({ amount: amount })
        .eq("id", existing.id)
        .eq("school_id", schoolId);
    } else {
      result = await supabaseClient
        .from("fee_configurations")
        .insert({
          school_id: schoolId,
          class_id: classItem.id,
          academic_session: session,
          term: term,
          amount: amount
        });
    }

    if (result.error) {
      showMessage("Fee configuration failed: " + result.error.message);
      return;
    }

    feeConfigForm.reset();
    await refreshDashboard();
    showMessage("Fee configuration saved.");
  });
}

function renderFees() {
  const table = getElement("feeConfigTable");
  if (!table) return;

  if (!data.fees.length) {
    table.innerHTML = emptyRow(5, "No fee configurations yet.");
    return;
  }

  table.innerHTML = data.fees.map(function(fee) {
    const classItem = data.classes.find(c => c.id === fee.class_id);

    return `
      <tr>
        <td>${escapeHTML(classItem ? classItem.name : "Unknown class")}</td>
        <td>${escapeHTML(fee.academic_session)}</td>
        <td>${escapeHTML(fee.term)}</td>
        <td>${money(fee.amount)}</td>
        <td>
          <button type="button" class="record-btn"
            data-delete-fee="${escapeHTML(fee.id)}">
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// BANK DETAILS
// ==========================================

const bankDetailsForm = getElement("bankDetailsForm");

if (bankDetailsForm) {
  bankDetailsForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const bankName = getElement("bankName").value.trim();
    const accountName = getElement("bankAccountName").value.trim();
    const accountNumber = getElement("bankAccountNumber").value.trim();

    if (!bankName || !accountName || !/^\d{10}$/.test(accountNumber)) {
      showMessage("Enter the bank name, account name and a valid 10-digit account number.");
      return;
    }

    let result;

    if (data.bankDetails.id) {
      result = await supabaseClient
        .from("bank_accounts")
        .update({
          bank_name: bankName,
          account_name: accountName,
          account_number: accountNumber
        })
        .eq("id", data.bankDetails.id)
        .eq("school_id", schoolId);
    } else {
      result = await supabaseClient
        .from("bank_accounts")
        .insert({
          school_id: schoolId,
          bank_name: bankName,
          account_name: accountName,
          account_number: accountNumber
        });
    }

    if (result.error) {
      showMessage("Bank details could not be saved: " + result.error.message);
      return;
    }

    await refreshDashboard();
    showMessage("Bank details saved successfully.");
  });
}

function renderBankDetails() {
  const bank = data.bankDetails || {};

  if (getElement("bankName")) {
    getElement("bankName").value = bank.bankName || "";
  }

  if (getElement("bankAccountName")) {
    getElement("bankAccountName").value = bank.accountName || "";
  }

  if (getElement("bankAccountNumber")) {
    getElement("bankAccountNumber").value = bank.accountNumber || "";
  }
}

// ==========================================
// PAYMENT RECORDS
// ==========================================

function renderPayments() {
  const table = getElement("adminPaymentTable");
  if (!table) return;

  if (!data.payments.length) {
    table.innerHTML = emptyRow(5, "No payment records yet.");
    return;
  }

  table.innerHTML = data.payments.map(function(payment) {
    const student = data.students.find(s => s.id === payment.student_id);

    return `
      <tr>
        <td>${escapeHTML(payment.created_at
          ? new Date(payment.created_at).toLocaleDateString()
          : "-")}</td>
        <td>${escapeHTML(student ? student.registration_number : "-")}</td>
        <td>${money(payment.amount)}</td>
        <td>${escapeHTML(payment.method || "-")}</td>
        <td>${escapeHTML(payment.status || "Pending")}</td>
      </tr>
    `;
  }).join("");
}

// ==========================================
// ANNOUNCEMENTS
// ==========================================

const announcementForm = getElement("announcementForm");

if (announcementForm) {
  announcementForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const title = getElement("announcementTitle").value.trim();
    const message = getElement("announcementText").value.trim();

    if (!title || !message) {
      showMessage("Enter an announcement title and message.");
      return;
    }

    const { error } = await supabaseClient
      .from("announcements")
      .insert({
        school_id: schoolId,
        title: title,
        message: message
      });

    if (error) {
      showMessage("Announcement failed: " + error.message);
      return;
    }

    announcementForm.reset();
    await refreshDashboard();
    showMessage("Announcement published successfully.");
  });
}

function renderAnnouncements() {
  const list = getElement("announcementList");
  const recent = getElement("recentAnnouncements");

  const html = data.announcements.map(function(item) {
    return `
      <div class="announcement-card">
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.message)}</p>
        <small>${escapeHTML(item.created_at
          ? new Date(item.created_at).toLocaleDateString()
          : "")}</small>
        <br>
        <button type="button" class="record-btn"
          data-delete-announcement="${escapeHTML(item.id)}">
          Delete
        </button>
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
          <small>${escapeHTML(item.created_at
            ? new Date(item.created_at).toLocaleDateString()
            : "")}</small>
        </div>
      `;
    }).join("") || '<p class="empty">No announcements yet.</p>';
  }
}

// ==========================================
// PARENT ACCOUNTS AND STUDENT LINKING
// ==========================================
                                   function renderParentStudentOptions() {
  const select = getElement("parentStudent");
  if (!select) return;

  const previous = select.value;

  select.innerHTML = '<option value="">Select student</option>';

  data.students.forEach(function(student) {
    const option = document.createElement("option");
    option.value = student.registration_number;
    option.textContent =
      student.name + " (" + student.registration_number + ")";
    select.appendChild(option);
  });

  select.value = previous;
}

function renderParents() {
  const table = getElement("parentTable");
  if (!table) return;

  if (!data.parents.length) {
    table.innerHTML = emptyRow(5, "No parent accounts registered.");
    return;
  }

  table.innerHTML = data.parents.map(function(parent) {
    const link = data._parentLinks
      ? data._parentLinks.find(item => item.parent_id === parent.id)
      : null;

    const student = link
      ? data.students.find(item => item.id === link.student_id)
      : null;

    return `
      <tr>
        <td>${escapeHTML(parent.name)}</td>
        <td>${escapeHTML(parent.email)}</td>
        <td>${escapeHTML(student ? student.name : "Not linked")}</td>
        <td>${escapeHTML(student ? student.registration_number : "-")}</td>
        <td>
          <button type="button" class="record-btn"
            data-delete-parent="${escapeHTML(parent.id)}">
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

const parentForm = getElement("parentForm");

if (parentForm) {
  parentForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = getElement("parentName").value.trim();
    const email = getElement("parentEmail").value.trim().toLowerCase();
    const studentRegistrationNumber = getElement("parentStudent").value;

    if (!name || !email || !studentRegistrationNumber) {
      showMessage("Complete the parent name, email and student details.");
      return;
    }

    const student = getStudentByRegistration(studentRegistrationNumber);

    if (!student) {
      showMessage("Please select a valid student.");
      return;
    }

    if (data.parents.some(parent =>
      parent.email.toLowerCase() === email
    )) {
      showMessage("A parent with this email already exists.");
      return;
    }

    const { data: newParent, error } = await supabaseClient
      .from("parents")
      .insert({
        school_id: schoolId,
        name: name,
        email: email,
        user_id: null
      })
      .select()
      .single();

    if (error) {
      showMessage("Parent record could not be saved: " + error.message);
      return;
    }

    const { error: linkError } = await supabaseClient
      .from("student_parents")
      .insert({
        school_id: schoolId,
        parent_id: newParent.id,
        student_id: student.id
      });

    if (linkError) {
      showMessage(
        "Parent record was saved, but linking the student failed: " +
        linkError.message
      );
      await refreshDashboard();
      return;
    }

    parentForm.reset();
    await refreshDashboard();

    showMessage(
      "Parent record and student link saved successfully.\n\n" +
      "A separate secure process is still needed to activate the parent's login account."
    );
  });
}

// ==========================================
// DASHBOARD COUNTS
// ==========================================
function renderCounts() {
  const confirmed = data.payments.filter(function(payment) {
    return ["confirmed", "verified", "paid"].includes(
      String(payment.status || "").toLowerCase()
    );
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
    const element = getElement(id);
    if (element) element.textContent = counts[id];
  });
}

// ==========================================
// REPORT GENERATORS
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
          const classItem = data.classes.find(c => c.id === student.class_id);

          return `
            <tr>
              <td>${escapeHTML(student.name)}</td>
              <td>${escapeHTML(student.registration_number)}</td>
              <td>${escapeHTML(classItem ? classItem.name : "-")}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function generatePaymentReport() {
  if (!data.payments.length) return "<p>No payment records available.</p>";

  const total = data.payments.reduce(function(sum, payment) {
    return sum + Number(payment.amount || 0);
  }, 0);

  return `
    <h3>Fee Collection Report</h3>
    <p>Total Payment Records: ${data.payments.length}</p>
    <p>Total Amount Recorded: ${money(total)}</p>
    <table>
      <thead><tr><th>Student</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody>
        ${data.payments.map(function(payment) {
          const student = data.students.find(s => s.id === payment.student_id);

          return `
            <tr>
              <td>${escapeHTML(student ? student.registration_number : "-")}</td>
              <td>${money(payment.amount)}</td>
              <td>${escapeHTML(payment.status || "Pending")}</td>
            </tr>
          `;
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
          const assignments = (data._assignments || [])
            .filter(a => a.teacher_id === teacher.id);

          const subjects = [...new Set(assignments.map(function(a) {
            const item = data.subjects.find(s => s.id === a.subject_id);
            return item ? item.name : "";
          }).filter(Boolean))];

          const classes = [...new Set(assignments.map(function(a) {
            const item = data.classes.find(c => c.id === a.class_id);
            return item ? item.name : "";
          }).filter(Boolean))];

          return `
            <tr>
              <td>${escapeHTML(teacher.name)}</td>
              <td>${escapeHTML(teacher.teacher_code)}</td>
              <td>${escapeHTML(subjects.join(", "))}</td>
              <td>${escapeHTML(classes.join(", "))}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function generateAttendanceReport() {
  if (!data.attendance.length) return "<p>No attendance records available.</p>";

  return `
    <h3>Attendance Report</h3>
    <p>Total Attendance Records: ${data.attendance.length}</p>
    <table>
      <thead><tr><th>Student</th><th>Date</th><th>Status</th></tr></thead>
      <tbody>
        ${data.attendance.map(function(record) {
          const student = data.students.find(s => s.id === record.student_id);

          return `
            <tr>
              <td>${escapeHTML(student ? student.name : "-")}</td>
              <td>${escapeHTML(record.attendance_date || "-")}</td>
              <td>${escapeHTML(record.status || "-")}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function generateAcademicReport() {
  if (!data.results.length) return "<p>No academic results available.</p>";

  return `
    <h3>Academic Performance Report</h3>
    <p>Total Result Records: ${data.results.length}</p>
    <table>
      <thead><tr><th>Student</th><th>Subject</th><th>Score</th><th>Class</th></tr></thead>
      <tbody>
        ${data.results.map(function(result) {
          const student = data.students.find(s => s.id === result.student_id);
          const subject = data.subjects.find(s => s.id === result.subject_id);
          const classItem = data.classes.find(c => c.id === result.class_id);

          return `
            <tr>
              <td>${escapeHTML(student ? student.name : "-")}</td>
              <td>${escapeHTML(subject ? subject.name : "-")}</td>
              <td>${escapeHTML(result.total ?? "-")}</td>
              <td>${escapeHTML(classItem ? classItem.name : "-")}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

// ==========================================
// REPORT BUTTONS AND PRINTING
// ==========================================
document.querySelectorAll("[data-report]").forEach(function(button) {
  button.addEventListener("click", function() {
    const output = getElement("reportOutput");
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

    const printButton = getElement("printReportBtn");

    if (printButton) {
      printButton.addEventListener("click", function() {
        const printWindow = window.open("", "_blank");

        if (!printWindow) {
          showMessage("Please allow pop-ups to print this report.");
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
document.addEventListener("click", async function(event) {
  const target = event.target.closest("button");
  if (!target) return;

  const actions = [
    ["deleteStudent", "students", "student"],
    ["deleteTeacher", "teachers", "teacher"],
    ["deleteClass", "classes", "class"],
    ["deleteFee", "fee_configurations", "fee"],
    ["deleteParent", "parents", "parent"],
    ["deleteAnnouncement", "announcements", "announcement"]
  ];

  for (const action of actions) {
    const key = action[0];

    if (target.dataset[key] === undefined) continue;

    const id = target.dataset[key];

    if (!confirm("Delete this " + action[2] + " record?")) return;

    const { error } = await supabaseClient
      .from(action[1])
      .delete()
      .eq("id", id)
      .eq("school_id", schoolId);

    if (error) {
      showMessage(
        "This record could not be deleted. It may be linked to other records.\n\n" +
        error.message
      );
      return;
    }

    await refreshDashboard();
    return;
  }
});

// ==========================================
// LOG OUT
// ==========================================
const logoutBtn = getElement("logoutBtn");

if (logoutBtn) {
  logoutBtn.addEventListener("click", async function() {
    if (!confirm("Are you sure you want to log out?")) return;

    const { error } = await supabaseClient.auth.signOut();

    sessionStorage.removeItem("educonnect_logged_in_admin");
    sessionStorage.removeItem("educonnect_logged_in_user");

    if (error) {
      showMessage("There was a problem signing out: " + error.message);
    }

    window.location.replace("index.html");
  });
}

// ==========================================
// LOAD ASSIGNMENTS AND PARENT LINKS
// ==========================================

async function loadRelatedRecords() {
  const results = await Promise.all([
    supabaseClient.from("teacher_assignments")
      .select("*").eq("school_id", schoolId),

    supabaseClient.from("student_parents")
      .select("*").eq("school_id", schoolId)
  ]);

  if (results[0].error) {
    throw new Error("Could not load teacher assignments: " + results[0].error.message);
  }

  if (results[1].error) {
    throw new Error("Could not load parent links: " + results[1].error.message);
  }

  data._assignments = results[0].data || [];
  data._parentLinks = results[1].data || [];
}

// ==========================================
// REFRESH DASHBOARD
// ==========================================
async function refreshDashboard() {
  if (loadingDashboard) return;

  loadingDashboard = true;

  try {
    await loadData();
    await loadRelatedRecords();

    renderAll();
    updateAdmissionNumber();
  } catch (error) {
    console.error(error);
    showMessage("Dashboard loading error: " + error.message);
  } finally {
    loadingDashboard = false;
  }
}

// ==========================================
// RENDER ALL DASHBOARD SECTIONS
// ==========================================

function renderAll() {
  renderStudents();
  renderParentStudentOptions();
  renderParents();
  renderTeachers();
  renderClasses();
  renderFeeClassOptions();
  renderFees();
  renderPayments();
  renderAnnouncements();
  renderCounts();
  renderBankDetails();
}

// ==========================================
// START DASHBOARD
// ==========================================

async function startDashboard() {
  try {
    const verified = await verifyAdministrator();
    if (!verified) return;

    await refreshDashboard();
  } catch (error) {
    console.error(error);
    showMessage("EduConnect could not open the dashboard: " + error.message);
  }
}

startDashboard();
