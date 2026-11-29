
// EduConnect Parent Portal — Fixed Parent Login and Dashboard

const PARENT_SESSION_KEY = "educonnect_logged_in_parent";
const ADMIN_STORAGE_KEY = "educonnect_admin_data";
const TEACHER_STORAGE_KEY = "educonnect_teacher_data";
const PAYMENT_STORAGE_KEY = "educonnect_payment_records";

let loggedInParent = null;
let selectedStudent = null;
let selectedFee = null;

function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

function getSchoolData() {
  return readJSON(ADMIN_STORAGE_KEY, {});
}

function getTeacherData() {
  return readJSON(TEACHER_STORAGE_KEY, {});
}

function getPayments() {
  const payments = readJSON(PAYMENT_STORAGE_KEY, []);
  return Array.isArray(payments) ? payments : [];
}

function money(amount) {
  return "₦" + Number(amount || 0).toLocaleString("en-NG");
}

function escapeHTML(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(char) {
    return {
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;"
    }[char];
  });
}

function showSection(sectionId) {
  document.querySelectorAll(".details-section").forEach(function(section) {
    section.style.display = "none";
  });

  const selected = document.getElementById(sectionId);

  if (selected) {
    selected.style.display = "block";
    selected.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function showLogin() {
  document.getElementById("parentLogin").style.display = "block";
  document.getElementById("parentPortal").style.display = "none";
}

function showPortal() {
  document.getElementById("parentLogin").style.display = "none";
  document.getElementById("parentPortal").style.display = "block";
}

function findLinkedStudent(parent) {
  const students = Array.isArray(getSchoolData().students)
    ? getSchoolData().students : [];

  const reg = String(parent.studentRegistrationNumber || "")
    .trim().toLowerCase();

  return students.find(function(student) {
    return String(student.registrationNumber || "")
      .trim().toLowerCase() === reg;
  }) || null;
}

// PARENT LOGIN
const parentLoginForm = document.getElementById("parentLoginForm");

if (parentLoginForm) {
  parentLoginForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const email = document.getElementById("parentLoginEmail")
      .value.trim().toLowerCase();

    const password = document.getElementById("parentLoginPassword").value;
    const message = document.getElementById("parentLoginMessage");

    const schoolData = getSchoolData();
    const parents = Array.isArray(schoolData.parents)
      ? schoolData.parents : [];

    if (parents.length === 0) {
      message.textContent =
        "No parent accounts were found. Register a parent through the admin dashboard in this same browser preview.";
      return;
    }

    const parent = parents.find(function(account) {
      return String(account.email || "").trim().toLowerCase() === email;
    });

    if (!parent) {
      message.textContent =
        "This email was not found. Check the email used when registering the parent.";
      return;
    }

    if (String(parent.password || "") !== password) {
      message.textContent =
        "Email found, but the password does not match. Check the password entered.";
      return;
    }

    const child = findLinkedStudent(parent);

    if (!child) {
      message.textContent =
        "Parent account found, but the linked student record is missing. Contact the administrator.";
      return;
    }

    loggedInParent = parent;
    selectedStudent = child;

    sessionStorage.setItem(PARENT_SESSION_KEY, parent.email);

    message.textContent = "";
    parentLoginForm.reset();

    loadParentDashboard();
  });
}

// RESTORE SESSION
function restoreParentSession() {
  const savedEmail = sessionStorage.getItem(PARENT_SESSION_KEY);

  if (!savedEmail) {
    showLogin();
    return;
  }

  const parents = Array.isArray(getSchoolData().parents)
    ? getSchoolData().parents : [];

  loggedInParent = parents.find(function(parent) {
    return String(parent.email || "").trim().toLowerCase() ===
      String(savedEmail).trim().toLowerCase();
  }) || null;

  if (!loggedInParent) {
    sessionStorage.removeItem(PARENT_SESSION_KEY);
    showLogin();
    return;
  }

  selectedStudent = findLinkedStudent(loggedInParent);

  if (!selectedStudent) {
    sessionStorage.removeItem(PARENT_SESSION_KEY);
    loggedInParent = null;
    showLogin();
    return;
  }

  loadParentDashboard();
}

// DASHBOARD
function loadParentDashboard() {
  if (!loggedInParent || !selectedStudent) {
    showLogin();
    return;
  }

  showPortal();

  document.getElementById("loggedParentName").textContent =
    loggedInParent.name || "Parent";

  renderChildProfile();
  renderChildResults();
  renderChildAttendance();
  renderAnnouncements();
  loadStudentFees();
  showSection("profile");
}

// CHILD PROFILE
function renderChildProfile() {
  document.getElementById("childProfile").innerHTML = `
    <p>Student Name: <strong>${escapeHTML(selectedStudent.name)}</strong></p>
    <p>Registration Number: <strong>${escapeHTML(selectedStudent.registrationNumber)}</strong></p>
    <p>Class: <strong>${escapeHTML(selectedStudent.className)}</strong></p>
  `;
}

function recordBelongsToChild(record) {
  if (!record || !selectedStudent) return false;

  const childReg = String(selectedStudent.registrationNumber || "")
    .trim().toLowerCase();

  const recordReg = String(
    record.registrationNumber ||
    record.studentRegistrationNumber ||
    record.admissionNumber || ""
  ).trim().toLowerCase();

  if (recordReg) return recordReg === childReg;

  const childName = String(selectedStudent.name || "").trim().toLowerCase();
  const recordName = String(
    record.studentName || record.name || ""
  ).trim().toLowerCase();

  return Boolean(childName && recordName && childName === recordName);
}

function getRecordArray(source, keys) {
  if (Array.isArray(source)) return source;
  if (!source || typeof source !== "object") return [];

  for (const key of keys) {
    if (Array.isArray(source[key])) return source[key];
  }

  return [];
}

// RESULTS
function renderChildResults() {
  const container = document.getElementById("childResults");
  const results = getRecordArray(getTeacherData(), [
    "results", "studentResults", "academicResults"
  ]).filter(recordBelongsToChild);

  if (!results.length) {
    container.innerHTML = "<p>No examination results are available yet.</p>";
    return;
  }

  container.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>Subject</th><th>Assessment</th><th>Score</th>
          <th>Grade</th><th>Term</th>
        </tr></thead>
        <tbody>
          ${results.map(function(result) {
            return `<tr>
              <td>${escapeHTML(result.subject || result.subjectName || "—")}</td>
              <td>${escapeHTML(result.examType || result.assessment || result.type || "—")}</td>
              <td>${escapeHTML(result.score ?? result.marks ?? "—")}</td>
              <td>${escapeHTML(result.grade || "—")}</td>
              <td>${escapeHTML(result.term || "—")}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
}

// ATTENDANCE
function renderChildAttendance() {
  const container = document.getElementById("childAttendance");
  const attendance = getRecordArray(getTeacherData(), [
    "attendance", "attendanceRecords", "studentAttendance"
  ]).filter(recordBelongsToChild);

  if (!attendance.length) {
    container.innerHTML = "<p>No attendance records are available yet.</p>";
    return;
  }

  container.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Date</th><th>Status</th><th>Class</th></tr></thead>
        <tbody>
          ${attendance.map(function(record) {
            return `<tr>
              <td>${escapeHTML(record.date || record.attendanceDate || "—")}</td>
              <td>${escapeHTML(record.status || record.attendance || "—")}</td>
              <td>${escapeHTML(record.className || selectedStudent.className || "—")}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
}

// ANNOUNCEMENTS
function renderAnnouncements() {
  const announcements = Array.isArray(getSchoolData().announcements)
    ? getSchoolData().announcements : [];

  const container = document.getElementById("parentAnnouncements");

  if (!announcements.length) {
    container.innerHTML = "<p>No school announcements yet.</p>";
    return;
  }

  container.innerHTML = announcements.map(function(item) {
    return `<div class="parent-card">
      <h3>${escapeHTML(item.title || "Announcement")}</h3>
      <p>${escapeHTML(item.message || item.text || "")}</p>
      <small>${escapeHTML(item.date || "")}</small>
    </div>`;
  }).join("");
}

// FEES
function loadStudentFees() {
  if (!selectedStudent) return;

  const schoolData = getSchoolData();
  const configurations = Array.isArray(schoolData.feeConfigurations)
    ? schoolData.feeConfigurations
    : (Array.isArray(schoolData.fees) ? schoolData.fees : []);

  const matchingFees = configurations.filter(function(fee) {
    return String(fee.className || "").trim().toLowerCase() ===
      String(selectedStudent.className || "").trim().toLowerCase();
  });

  selectedFee = matchingFees.length
    ? matchingFees[matchingFees.length - 1] : null;

  document.getElementById("studentFeeDetails").innerHTML = `
    <p>Student Name: <strong>${escapeHTML(selectedStudent.name)}</strong></p>
    <p>Registration Number: <strong>${escapeHTML(selectedStudent.registrationNumber)}</strong></p>
    <p>Class: <strong>${escapeHTML(selectedStudent.className)}</strong></p>
    ${selectedFee
      ? `<p>Session: <strong>${escapeHTML(selectedFee.session || "—")}</strong></p>
         <p>Term: <strong>${escapeHTML(selectedFee.term || "—")}</strong></p>`
      : "<p>No fee has been configured for this class yet.</p>"}
  `;

  document.getElementById("paymentArea").style.display = "block";

  const bank = schoolData.bankDetails || {};

  document.getElementById("schoolBank").textContent = bank.bankName || "Not configured";
  document.getElementById("schoolAccountName").textContent = bank.accountName || "Not configured";
  document.getElementById("schoolAccountNumber").textContent = bank.accountNumber || "Not configured";
  document.getElementById("bankDetails").style.display = "none";
  document.getElementById("paymentMessage").textContent = "";

  updateFeeSummary();
  displayPaymentHistory();
}

function getConfirmedPaidAmount() {
  if (!selectedStudent) return 0;

  return getPayments().filter(function(payment) {
    return recordBelongsToChild(payment) &&
      String(payment.status || "").toLowerCase() === "confirmed";
  }).reduce(function(sum, payment) {
    return sum + Number(payment.amount || 0);
  }, 0);
}

function updateFeeSummary() {
  if (!selectedStudent) return;

  const total = selectedFee ? Number(selectedFee.amount || 0) : 0;
  const paid = getConfirmedPaidAmount();
  const balance = Math.max(0, total - paid);

  document.getElementById("totalFees").textContent = money(total);
  document.getElementById("amountPaid").textContent = money(paid);
  document.getElementById("balance").textContent = money(balance);
  document.getElementById("paymentAmount").max = balance;
}

// PAYMENT OPTIONS
document.getElementById("paymentOption").addEventListener("change", function() {
  if (!selectedStudent) return;

  const total = selectedFee ? Number(selectedFee.amount || 0) : 0;
  const balance = Math.max(0, total - getConfirmedPaidAmount());

  document.getElementById("paymentAmount").value =
    this.value === "full" ? balance : "";
});

document.getElementById("paymentMethod").addEventListener("change", function() {
  document.getElementById("bankDetails").style.display =
    this.value === "bank" ? "block" : "none";

  document.getElementById("paymentMessage").textContent =
    this.value === "card"
      ? "Card payments are not available yet. A secure payment gateway must be connected first."
      : "";
});

// PAYMENT SUBMISSION
document.getElementById("paymentForm").addEventListener("submit", function(event) {
  event.preventDefault();
  if (!selectedStudent) return;

  const option = document.getElementById("paymentOption").value;
  const amount = Number(document.getElementById("paymentAmount").value);
  const method = document.getElementById("paymentMethod").value;

  const total = selectedFee ? Number(selectedFee.amount || 0) : 0;
  const balance = Math.max(0, total - getConfirmedPaidAmount());

  if (!selectedFee || total <= 0) {
    alert("The administrator has not configured fees for this class.");
    return;
  }

  if (!amount || amount <= 0 || amount > balance) {
    alert("Enter a valid amount not exceeding the outstanding balance.");
    return;
  }

  if (option === "full" && amount !== balance) {
    alert("Full payment must equal the outstanding balance.");
    return;
  }

  if (method === "card") {
    alert("Card payments are not available yet.");
    return;
  }

  if (method !== "bank") {
    alert("Please select a payment method.");
    return;
  }

  const bank = getSchoolData().bankDetails || {};

  if (!bank.bankName || !bank.accountName || !bank.accountNumber) {
    alert("The school has not configured its bank details yet.");
    return;
  }

  const payments = getPayments();

  payments.push({
    id: Date.now(),
    registrationNumber: selectedStudent.registrationNumber,
    studentName: selectedStudent.name,
    amount: amount,
    method: "Bank Transfer",
    status: "Pending Verification",
    date: new Date().toLocaleString("en-NG"),
    session: selectedFee.session || "",
    term: selectedFee.term || ""
  });

  localStorage.setItem(PAYMENT_STORAGE_KEY, JSON.stringify(payments));

  document.getElementById("paymentMessage").textContent =
    "Payment notification submitted. The school must verify the bank transfer before it counts as paid.";

  document.getElementById("paymentAmount").value = "";

  updateFeeSummary();
  displayPaymentHistory();

  alert("Payment notification submitted successfully. Your balance will change after the school confirms the payment.");
});

// PAYMENT HISTORY
function displayPaymentHistory() {
  const history = document.getElementById("paymentHistory");
  if (!selectedStudent) return;

  const records = getPayments().filter(recordBelongsToChild);

  if (!records.length) {
    history.innerHTML = '<tr><td colspan="6">No payment records yet.</td></tr>';
    return;
  }

  history.innerHTML = records.map(function(payment) {
    const receiptButton =
      String(payment.status || "").toLowerCase() === "confirmed"
        ? `<button type="button" data-receipt-id="${escapeHTML(payment.id)}">View Receipt</button>`
        : "Not Available";

    return `<tr>
      <td>${escapeHTML(payment.date || "")}</td>
      <td>${escapeHTML(payment.registrationNumber || "")}</td>
      <td>${money(payment.amount)}</td>
      <td>${escapeHTML(payment.method || "")}</td>
      <td>${escapeHTML(payment.status || "")}</td>
      <td>${receiptButton}</td>
    </tr>`;
  }).join("");
}

// RECEIPTS
document.getElementById("paymentHistory").addEventListener("click", function(event) {
  const button = event.target.closest("[data-receipt-id]");
  if (!button) return;

  const paymentId = button.getAttribute("data-receipt-id");

  const payment = getPayments().find(function(record) {
    return String(record.id) === String(paymentId) &&
      recordBelongsToChild(record);
  });

  if (!payment || String(payment.status || "").toLowerCase() !== "confirmed") {
    alert("A receipt is only available for confirmed payments.");
    return;
  }

  const receiptWindow = window.open("", "_blank");

  if (!receiptWindow) {
    alert("Please allow pop-ups in your browser to view the receipt.");
    return;
  }

  receiptWindow.document.write(`
    <!DOCTYPE html>
    <html><head>
      <title>Payment Receipt</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
        body{font-family:Arial,sans-serif;padding:25px;color:#222}
        .receipt{max-width:600px;margin:auto;border:2px solid #333;padding:25px}
        h1,h2,.center{text-align:center}
        .line{border-bottom:1px solid #ccc;padding:12px 0}
        .status{color:green;font-weight:bold}
        button{padding:12px 20px;margin-top:20px}
        @media print{button{display:none}body{padding:0}}
      </style>
    </head><body>
      <div class="receipt">
        <h1>EduConnect</h1><h2>OFFICIAL PAYMENT RECEIPT</h2>
        <p class="center">School Fees Payment Record</p>
        <div class="line">Receipt Number: <strong>EDU-RCPT-${escapeHTML(payment.id)}</strong></div>
        <div class="line">Student Name: <strong>${escapeHTML(payment.studentName)}</strong></div>
        <div class="line">Registration Number: <strong>${escapeHTML(payment.registrationNumber)}</strong></div>
        <div class="line">Session: <strong>${escapeHTML(payment.session)}</strong></div>
        <div class="line">Term: <strong>${escapeHTML(payment.term)}</strong></div>
        <div class="line">Amount Paid: <strong>${money(payment.amount)}</strong></div>
        <div class="line">Payment Method: <strong>${escapeHTML(payment.method)}</strong></div>
        <div class="line">Payment Date: <strong>${escapeHTML(payment.date)}</strong></div>
        <div class="line">Verification Date: <strong>${escapeHTML(payment.verifiedAt || "Confirmed by administrator")}</strong></div>
        <div class="line">Status: <span class="status">CONFIRMED</span></div>
        <p class="center">Thank you. This receipt records a payment confirmed by the school.</p>
        <div class="center"><button onclick="window.print()">Print Receipt</button></div>
      </div>
    </body></html>
  `);

  receiptWindow.document.close();
});

// LOGOUT
document.getElementById("logoutBtn").addEventListener("click", function() {
  sessionStorage.removeItem(PARENT_SESSION_KEY);
  loggedInParent = null;
  selectedStudent = null;
  selectedFee = null;
  showLogin();
});

// START
restoreParentSession();
