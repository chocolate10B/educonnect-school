
"use strict";

// ==========================================
// EDUCONNECT LOGIN SYSTEM
// ADMIN: SUPABASE AUTH
// TEACHER: SUPABASE AUTH
// STUDENT: EXISTING LOGIN
// PARENT: EXISTING LOGIN
// ==========================================

const adminStorageKey = "educonnect_admin_data";

const loginForm = document.getElementById("loginForm");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");
const message = document.getElementById("message");
const roleSelect = document.getElementById("role");
const forgotPassword = document.getElementById("forgotPassword");

// ==========================================
// LOAD EXISTING SCHOOL DATA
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
  togglePassword.addEventListener("click", function () {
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
// CHECK SUPABASE CONNECTION
// ==========================================

function getSupabase() {
  if (!window.supabaseClient) {
    throw new Error(
      "Supabase is not connected. Please check supabase-config.js."
    );
  }

  return window.supabaseClient;
}

// ==========================================
// VERIFY AND ACTIVATE ADMINISTRATOR
// ==========================================

async function activateAdministrator(client, schoolCode) {
  const { data: authData, error: authError } =
    await client.auth.getUser();

  if (authError || !authData.user) {
    throw new Error("Please sign in again.");
  }

  const user = authData.user;

  const { data: activation, error: activationError } =
    await client.rpc("activate_school_administrator", {
      p_school_code: schoolCode
    });

  if (activationError) {
    throw activationError;
  }

  const { data: membership, error: membershipError } =
    await client
      .from("school_members")
      .select("school_id, role")
      .eq("user_id", user.id)
      .eq("role", "administrator")
      .maybeSingle();

  if (membershipError) {
    throw membershipError;
  }

  if (!membership) {
    throw new Error(
      activation?.message ||
      "Administrator membership could not be confirmed."
    );
  }

  const { data: school, error: schoolError } =
    await client
      .from("schools")
      .select("school_code")
      .eq("id", membership.school_id)
      .maybeSingle();

  if (schoolError) {
    throw schoolError;
  }

  if (
    !school ||
    String(school.school_code).toUpperCase() !== schoolCode
  ) {
    throw new Error(
      "This administrator account is not registered for that School ID."
    );
  }

  sessionStorage.setItem(
    "educonnect_logged_in_admin",
    JSON.stringify({
      user_id: user.id,
      school_id: membership.school_id,
      school_code: schoolCode,
      role: "administrator"
    })
  );

  window.location.href = "admin.html";
}

// ==========================================
// TEACHER LOGIN - SUPABASE AUTH
// ==========================================

async function loginTeacher(client, schoolCode, email, password) {
  showMessage("Signing in teacher account...", "blue");

  // Step 1: Authenticate teacher with Supabase Auth.

  const { data: authData, error: authError } =
    await client.auth.signInWithPassword({
      email: email.toLowerCase(),
      password: password
    });

  if (authError) {
    throw new Error(
      "Teacher sign-in failed. Check your email and password, and confirm that you accepted your invitation."
    );
  }

  if (!authData.user) {
    throw new Error("Teacher account could not be verified.");
  }

  const user = authData.user;

  // Step 2: Find the teacher record linked to this Auth account.

  const { data: teacher, error: teacherError } =
    await client
      .from("teachers")
      .select("id, school_id, teacher_code, name, email, user_id")
      .eq("user_id", user.id)
      .maybeSingle();

  if (teacherError) {
    console.error("Teacher record lookup error:", teacherError);

    throw new Error(
      "Your account was authenticated, but EduConnect could not read your teacher record. Please check the teacher table's Supabase access policies."
    );
  }

  if (!teacher) {
    throw new Error(
      "Your login account is not linked to a registered teacher record. Please contact your school administrator."
    );
  }

  // Step 3: Confirm that the teacher record belongs to this Auth user.

  if (teacher.user_id !== user.id) {
    throw new Error(
      "Your teacher account could not be matched to your school record."
    );
  }

  // Step 4: Confirm the teacher's school.

  const { data: school, error: schoolError } =
    await client
      .from("schools")
      .select("id, school_code")
      .eq("id", teacher.school_id)
      .maybeSingle();

  if (schoolError) {
    console.error("Teacher school lookup error:", schoolError);

    throw new Error(
      "Your teacher record was found, but EduConnect could not verify your school. Please check the school access policies."
    );
  }

  if (!school) {
    throw new Error(
      "The school linked to this teacher account could not be found."
    );
  }

  // Step 5: Check the entered School ID.

  const actualSchoolCode =
    String(school.school_code || "").trim().toUpperCase();

  if (actualSchoolCode !== schoolCode.toUpperCase()) {
    throw new Error(
      "Incorrect School ID for this teacher account."
    );
  }

  // Step 6: Save the teacher's login session.

  sessionStorage.setItem(
    "educonnect_logged_in_teacher",
    JSON.stringify({
      user_id: user.id,
      teacher_id: teacher.id,
      teacher_code: teacher.teacher_code,
      teacher_name: teacher.name,
      email: teacher.email,
      school_id: teacher.school_id,
      school_code: actualSchoolCode,
      role: "teacher"
    })
  );

  // Step 7: Open teacher dashboard.

  window.location.href = "teacher.html";
}

// ==========================================
// ADMINISTRATOR ACCOUNT REGISTRATION BUTTON
// ==========================================

let createAdminButton = null;

if (loginForm) {
  const submitButton = loginForm.querySelector(
    'button[type="submit"]'
  );

  if (submitButton) {
    createAdminButton = document.createElement("button");

    createAdminButton.type = "button";
    createAdminButton.textContent =
      "Create Administrator Account";

    createAdminButton.style.display = "none";
    createAdminButton.style.width = "100%";
    createAdminButton.style.marginTop = "12px";

    submitButton.insertAdjacentElement(
      "afterend",
      createAdminButton
    );
  }
}

// ==========================================
// SHOW ADMIN REGISTRATION BUTTON
// ==========================================

function updateAdminButton() {
  if (!createAdminButton || !roleSelect) return;

  createAdminButton.style.display =
    roleSelect.value === "Administrator" ? "block" : "none";
}

if (roleSelect) {
  roleSelect.addEventListener("change", updateAdminButton);
  updateAdminButton();
}

// ==========================================
// CREATE ADMINISTRATOR ACCOUNT
// ==========================================

if (createAdminButton) {
  createAdminButton.addEventListener("click", async function () {
    const schoolCode = document
      .getElementById("schoolId")
      .value.trim()
      .toUpperCase();

    const email = document
      .getElementById("username")
      .value.trim()
      .toLowerCase();

    const password = passwordInput.value;

    if (!schoolCode || !email || !password) {
      showMessage(
        "Enter your School ID, registered administrator email and password."
      );
      return;
    }

    if (password.length < 6) {
      showMessage(
        "Your password must contain at least 6 characters."
      );
      return;
    }

    createAdminButton.disabled = true;
    createAdminButton.textContent = "Creating account...";

    try {
      const client = getSupabase();

      const { data, error } = await client.auth.signUp({
        email: email,
        password: password
      });

      if (error) throw error;

      if (data.session) {
        await activateAdministrator(client, schoolCode);
        return;
      }

      showMessage(
        "Account created. Check your email and confirm your address. Then return here and sign in using your School ID, email and password.",
        "green"
      );

    } catch (error) {
      console.error("Administrator registration error:", error);

      showMessage(
        error.message || "Administrator registration failed."
      );

    } finally {
      createAdminButton.disabled = false;
      createAdminButton.textContent =
        "Create Administrator Account";
    }
  });
}

// ==========================================
// LOGIN FORM
// ==========================================

if (loginForm) {
  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const schoolId = document
      .getElementById("schoolId")
      .value.trim()
      .toUpperCase();

    const role = roleSelect.value.trim();

    const username = document
      .getElementById("username")
      .value.trim();

    const password = passwordInput.value;

    if (!schoolId || !role || !username || !password) {
      showMessage("Please complete all login fields.");
      return;
    }

    // ======================================
    // ADMINISTRATOR LOGIN
    // ======================================

    if (role === "Administrator") {
      try {
        const client = getSupabase();

        showMessage("Signing in...", "blue");

        const { error } = await client.auth.signInWithPassword({
          email: username.toLowerCase(),
          password: password
        });

        if (error) throw error;

        await activateAdministrator(client, schoolId);

      } catch (error) {
        console.error("Administrator login error:", error);

        showMessage(
          error.message ||
          "Administrator login failed. Check your details."
        );
      }

      return;
    }

    // ======================================
    // TEACHER LOGIN - SUPABASE
    // ======================================

    if (role === "Teacher") {
      try {
        const client = getSupabase();

        await loginTeacher(
          client,
          schoolId,
          username,
          password
        );

      } catch (error) {
        console.error("Teacher login error:", error);

        showMessage(
          error.message || "Teacher login failed."
        );
      }

      return;
    }

    // ======================================
    // STUDENT AND PARENT EXISTING LOGIN
    // ======================================

    const schoolData = loadSchoolData();

    const students = Array.isArray(schoolData.students)
      ? schoolData.students
      : [];

    const parents = Array.isArray(schoolData.parents)
      ? schoolData.parents
      : [];

    // ======================================
    // STUDENT LOGIN
    // ======================================

    if (role === "Student") {
      const student = students.find(function (item) {
        return String(item.registrationNumber || "")
          .trim()
          .toLowerCase() === username.toLowerCase();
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

    // ======================================
    // PARENT LOGIN
    // ======================================

    if (role === "Parent") {
      const parent = parents.find(function (item) {
        return String(item.email || "")
          .trim()
          .toLowerCase() === username.toLowerCase() &&
          String(item.password || "") === password;
      });

      if (!parent) {
        const emailExists = parents.some(function (item) {
          return String(item.email || "")
            .trim()
            .toLowerCase() === username.toLowerCase();
        });

        if (parents.length === 0) {
          showMessage(
            "No parent accounts found. Register a parent through the admin dashboard."
          );
        } else if (!emailExists) {
          showMessage(
            "Parent email not found. Check the registered email address."
          );
        } else {
          showMessage("Parent password is incorrect.");
        }

        return;
      }

      const linkedStudent = students.find(function (student) {
        return String(student.registrationNumber || "")
          .trim()
          .toLowerCase() ===
          String(parent.studentRegistrationNumber || "")
            .trim()
            .toLowerCase();
      });

      if (!linkedStudent) {
        showMessage(
          "Parent account found, but the linked student could not be found."
        );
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

if (forgotPassword) {
  forgotPassword.addEventListener("click", function (event) {
    event.preventDefault();

    showMessage(
      "Please contact your school administrator to reset your password."
    );
  });
}
