
"use strict";

// ==========================================
// EDUCONNECT - COMPLETE LOGIN SYSTEM
// ADMIN, TEACHER, STUDENT AND PARENT
// ==========================================

const adminStorageKey = "educonnect_admin_data";

const loginForm = document.getElementById("loginForm");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");
const message = document.getElementById("message");

// ==========================================
// LOAD SCHOOL DATA
// ==========================================

function loadSchoolData() {
  try {
    return JSON.parse(localStorage.getItem(adminStorageKey)) || {};
  } catch (error) {
    console.error("Error loading school data:", error);
    return {};
  }
}

// ==========================================
// SHOW OR HIDE PASSWORD
// ==========================================

if (togglePassword && passwordInput) {
  togglePassword.addEventListener("click", function() {
    if (passwordInput.type === "password") {
      passwordInput.type = "text";
      togglePassword.textContent = "Hide";
    } else {
      passwordInput.type = "password";
      togglePassword.textContent = "Show";
    }
  });
}

// ==========================================
// LOGIN MESSAGE
// ==========================================

function showMessage(text, color) {
  if (message) {
    message.textContent = text;
    message.style.color = color || "red";
  }
}

// ==========================================
// LOGIN SYSTEM
// ==========================================

if (loginForm) {
  loginForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const schoolId = document.getElementById("schoolId").value.trim();
    const role = document.getElementById("role").value.trim();
    const username = document.getElementById("username").value.trim();
    const password = passwordInput.value;

    const schoolData = loadSchoolData();

    const teachers = Array.isArray(schoolData.teachers)
      ? schoolData.teachers : [];

    const students = Array.isArray(schoolData.students)
      ? schoolData.students : [];

    const parents = Array.isArray(schoolData.parents)
      ? schoolData.parents : [];

    if (!schoolId || !role || !username || !password) {
      showMessage("Please complete all login fields.");
      return;
    }

    if (schoolId.toUpperCase() !== "EDU001") {
      showMessage("Incorrect School ID.");
      return;
    }

    // ADMINISTRATOR LOGIN

    if (role === "Administrator") {
      if (
        username.toLowerCase() === "admin@test.com" &&
        password === "123456"
      ) {
        sessionStorage.setItem(
          "educonnect_logged_in_admin",
          "Administrator"
        );

        window.location.href = "admin.html";
        return;
      }

      showMessage("Incorrect administrator login details.");
      return;
    }

    // TEACHER LOGIN

    if (role === "Teacher") {
      const teacher = teachers.find(function(item) {
        return String(item.id || "").trim().toLowerCase() ===
          username.toLowerCase() &&
          String(item.password || "") === password;
      });

      if (teacher) {
        sessionStorage.setItem(
          "educonnect_logged_in_teacher",
          teacher.id
        );

        window.location.href = "teacher.html";
        return;
      }

      if (
        username.toLowerCase() === "teacher@test.com" &&
        password === "123456"
      ) {
        sessionStorage.setItem(
          "educonnect_logged_in_teacher",
          "DEMO_TEACHER"
        );

        window.location.href = "teacher.html";
        return;
      }

      showMessage("Teacher ID or password is incorrect.");
      return;
    }

    // STUDENT LOGIN

    if (role === "Student") {
      const student = students.find(function(item) {
        return String(item.registrationNumber || "")
          .trim().toLowerCase() === username.toLowerCase();
      });

      if (!student) {
        showMessage("Student registration number not found.");
        return;
      }

      const studentPassword =
        student.password ||
        student.studentPassword ||
        student.registrationNumber;

      if (String(studentPassword) !== password) {
        showMessage("Incorrect student password.");
        return;
      }

      sessionStorage.setItem(
        "educonnect_logged_in_student",
        String(student.registrationNumber).trim()
      );

      window.location.href = "student.html";
      return;
    }

    // PARENT LOGIN

    if (role === "Parent") {
      const parent = parents.find(function(item) {
        return String(item.email || "").trim().toLowerCase() ===
          username.toLowerCase() &&
          String(item.password || "") === password;
      });

      if (!parent) {
        const emailExists = parents.some(function(item) {
          return String(item.email || "").trim().toLowerCase() ===
            username.toLowerCase();
        });

        if (parents.length === 0) {
          showMessage("No parent accounts found. Register a parent through the admin dashboard.");
        } else if (!emailExists) {
          showMessage("Parent email not found. Check the registered email address.");
        } else {
          showMessage("Parent password is incorrect.");
        }

        return;
      }

      const linkedStudent = students.find(function(student) {
        return String(student.registrationNumber || "").trim().toLowerCase() ===
          String(parent.studentRegistrationNumber || "").trim().toLowerCase();
      });

      if (!linkedStudent) {
        showMessage("Parent account found, but the linked student could not be found.");
        return;
      }

      sessionStorage.setItem(
        "educonnect_logged_in_parent",
        parent.email
      );

      window.location.href = "parent.html";
      return;
    }

    showMessage("Please select a valid account type.");
  });
}

// ==========================================
// FORGOT PASSWORD
// ==========================================

const forgotPassword = document.getElementById("forgotPassword");

if (forgotPassword) {
  forgotPassword.addEventListener("click", function(event) {
    event.preventDefault();

    showMessage(
      "Please contact your school administrator to reset your password."
    );
  });
}
