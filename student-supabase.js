
"use strict";

// ==========================================
// EDUCONNECT - SUPABASE STUDENT MANAGEMENT
// STAGE 4 - TASK 1 AND TASK 2
// ==========================================

(function () {
  const form = document.getElementById("studentForm");
  const studentTable = document.getElementById("studentTable");
  const nameInput = document.getElementById("studentName");
  const admissionInput = document.getElementById("admissionNumber");
  const classInput = document.getElementById("studentClass");

  if (!form || !studentTable || !window.supabaseClient) {
    console.error("Student form, table or Supabase client not found.");
    return;
  }

  const db = window.supabaseClient;
  let schoolId = null;
  let students = [];

  function showMessage(message, isError = false) {
    let box = document.getElementById("studentSupabaseMessage");

    if (!box) {
      box = document.createElement("p");
      box.id = "studentSupabaseMessage";
      form.appendChild(box);
    }

    box.textContent = message;
    box.style.color = isError ? "#dc2626" : "#15803d";
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]);
  }

  async function getAdministrator() {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) {
      throw new Error("Please sign in again.");
    }

    const userId = data.user.id;

    const savedSession = sessionStorage.getItem(
      "educonnect_logged_in_admin"
    );

    if (savedSession) {
      try {
        const session = JSON.parse(savedSession);

        if (
          session.user_id === userId &&
          session.school_id
        ) {
          schoolId = Number(session.school_id);
        }
      } catch (error) {
        console.warn("Invalid administrator session.");
      }
    }

    if (!schoolId) {
      const { data: membership, error: membershipError } =
        await db.from("school_members")
          .select("school_id, role")
          .eq("user_id", userId)
          .maybeSingle();

      if (membershipError) throw membershipError;

      if (
        !membership ||
        !["administrator", "admin", "school_admin"]
          .includes(String(membership.role).toLowerCase())
      ) {
        throw new Error("Administrator school access not found.");
      }

      schoolId = Number(membership.school_id);
    }

    if (!schoolId || !Number.isFinite(schoolId)) {
      throw new Error("Invalid school account.");
    }
  }

  async function generateAdmissionNumber() {
    const year = new Date().getFullYear();

    const { data, error } = await db
      .from("students")
      .select("registration_number")
      .eq("school_id", schoolId);

    if (error) throw error;

    let highest = 0;

    (data || []).forEach(student => {
      const match = String(student.registration_number || "")
        .match(new RegExp("^EDU/" + year + "/(\\d+)$"));

      if (match) {
        highest = Math.max(highest, Number(match[1]));
      }
    });

    return `EDU/${year}/${String(highest + 1).padStart(4, "0")}`;
  }

  async function loadStudents() {
    const { data, error } = await db
      .from("students")
      .select("id, name, registration_number, class_id, created_at")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    students = data || [];
    await renderStudents();
  }

  async function renderStudents() {
    const classIds = [...new Set(
      students.map(student => student.class_id).filter(Boolean)
    )];

    const classNames = {};

    if (classIds.length) {
      const { data, error } = await db
        .from("classes")
        .select("id, name")
        .eq("school_id", schoolId)
        .in("id", classIds);

      if (error) throw error;

      (data || []).forEach(item => {
        classNames[item.id] = item.name;
      });
    }

    if (!students.length) {
      studentTable.innerHTML =
        '<tr><td colspan="5">No students registered yet.</td></tr>';
      return;
    }

    studentTable.innerHTML = students.map(student => `
      <tr>
        <td>${escapeHTML(student.name)}</td>
        <td>${escapeHTML(student.registration_number)}</td>
        <td>${escapeHTML(classNames[student.class_id] || "Not assigned")}</td>
        <td>Registered</td>
        <td>
          <button type="button"
            data-student-edit="${escapeHTML(student.id)}">
            Edit
          </button>
          <button type="button"
            data-student-delete="${escapeHTML(student.id)}">
            Delete
          </button>
        </td>
      </tr>
    `).join("");
  }

  async function registerStudent(event) {
    event.preventDefault();
    event.stopImmediatePropagation();

    try {
      await getAdministrator();

      const name = nameInput.value.trim();

      if (!name) {
        throw new Error("Enter the student's name.");
      }

      let registrationNumber = admissionInput.value.trim();

      if (!registrationNumber) {
        registrationNumber = await generateAdmissionNumber();
      }

      let classId = null;
      const selectedClass = classInput.value.trim();

      if (selectedClass) {
        const { data: classData, error: classError } = await db
          .from("classes")
          .select("id")
          .eq("school_id", schoolId)
          .eq("name", selectedClass)
          .maybeSingle();

        if (classError) throw classError;

        if (!classData) {
          throw new Error(
            "This class has not been created in this school yet."
          );
        }

        classId = classData.id;
      }

      const { error } = await db
        .from("students")
        .insert({
          school_id: schoolId,
          name: name,
          registration_number: registrationNumber,
          class_id: classId
        });

      if (error) throw error;

      form.reset();
      admissionInput.value = "";

      await loadStudents();

      showMessage(
        "Student registered successfully: " + registrationNumber
      );

    } catch (error) {
      console.error(error);
      showMessage(
        error.message || "Student registration failed.",
        true
      );
    }
  }

  async function editStudent(studentId) {
    try {
      await getAdministrator();

      const student = students.find(
        item => String(item.id) === String(studentId)
      );

      if (!student) {
        throw new Error("Student record not found.");
      }

      const newName = prompt(
        "Enter the student's full name:",
        student.name
      );

      if (newName === null) return;

      if (!newName.trim()) {
        throw new Error("Student name cannot be empty.");
      }

      const newNumber = prompt(
        "Enter the admission number:",
        student.registration_number
      );

      if (newNumber === null) return;

      if (!newNumber.trim()) {
        throw new Error("Admission number cannot be empty.");
      }

      const currentClass = student.class_id
        ? await getClassName(student.class_id)
        : "";

      const newClass = prompt(
        "Enter the class name, or leave blank for no class:",
        currentClass
      );

      if (newClass === null) return;

      let newClassId = null;

      if (newClass.trim()) {
        const { data: classData, error: classError } = await db
          .from("classes")
          .select("id")
          .eq("school_id", schoolId)
          .eq("name", newClass.trim())
          .maybeSingle();

        if (classError) throw classError;

        if (!classData) {
          throw new Error(
            "This class has not been created in this school yet."
          );
        }

        newClassId = classData.id;
      }

      const { error } = await db
        .from("students")
        .update({
          name: newName.trim(),
          registration_number: newNumber.trim(),
          class_id: newClassId
        })
        .eq("id", studentId)
        .eq("school_id", schoolId);

      if (error) throw error;

      await loadStudents();
      showMessage("Student record updated successfully.");

    } catch (error) {
      console.error(error);
      showMessage(error.message || "Could not update student.", true);
    }
  }

  async function getClassName(classId) {
    const { data, error } = await db
      .from("classes")
      .select("name")
      .eq("id", classId)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw error;

    return data ? data.name : "";
  }

  async function deleteStudent(studentId) {
    if (!confirm("Are you sure you want to delete this student record?")) {
      return;
    }

    try {
      await getAdministrator();

      const { error } = await db
        .from("students")
        .delete()
        .eq("id", studentId)
        .eq("school_id", schoolId);

      if (error) throw error;

      await loadStudents();
      showMessage("Student record deleted successfully.");

    } catch (error) {
      console.error(error);
      showMessage(error.message || "Could not delete student.", true);
    }
  }

  document.addEventListener("submit", event => {
    if (event.target === form) {
      registerStudent(event);
    }
  }, true);

  studentTable.addEventListener("click", event => {
    const editButton = event.target.closest("[data-student-edit]");
    const deleteButton = event.target.closest("[data-student-delete]");

    if (editButton) {
      editStudent(editButton.dataset.studentEdit);
    }

    if (deleteButton) {
      deleteStudent(deleteButton.dataset.studentDelete);
    }
  });

  async function start() {
    try {
      await getAdministrator();
      await loadStudents();
      console.log("EduConnect student management is ready.");
    } catch (error) {
      console.error(error);
      showMessage(error.message || "Could not load students.", true);
    }
  }

  start();
})();
    
