
"use strict";

// =============================================
// EDUCONNECT - SUPABASE STUDENT MANAGEMENT
// Registration, display, editing and deletion
// =============================================

(function () {
  const db = window.supabaseClient;

  const form = document.getElementById("studentForm");
  const table = document.getElementById("studentTable");
  const nameInput = document.getElementById("studentName");
  const admissionInput = document.getElementById("admissionNumber");
  const classInput = document.getElementById("studentClass");

  if (!db || !form || !table) {
    console.error("EduConnect student system could not start.");
    return;
  }

  let schoolId = null;
  let students = [];
  let classNames = {};

  function showMessage(message, isError = false) {
    let box = document.getElementById("studentSupabaseMessage");

    if (!box) {
      box = document.createElement("p");
      box.id = "studentSupabaseMessage";
      form.appendChild(box);
    }

    box.textContent = message;
    box.style.color = isError ? "#dc2626" : "#15803d";
    box.style.fontWeight = "bold";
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

  // GET THE SIGNED-IN ADMINISTRATOR

  async function getAdministrator() {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) {
      throw new Error("Please sign in again.");
    }

    const userId = data.user.id;
    const saved = sessionStorage.getItem(
      "educonnect_logged_in_admin"
    );

    schoolId = null;

    if (saved) {
      try {
        const session = JSON.parse(saved);

        if (
          session.user_id === userId &&
          session.school_id
        ) {
          schoolId = Number(session.school_id);
        }
      } catch (error) {
        console.warn("Invalid saved administrator session.");
      }
    }

    if (!schoolId) {
      const { data: membership, error: memberError } =
        await db.from("school_members")
          .select("school_id, role")
          .eq("user_id", userId)
          .maybeSingle();

      if (memberError) throw memberError;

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

  // GENERATE ADMISSION NUMBER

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

    return "EDU/" + year + "/" +
      String(highest + 1).padStart(4, "0");
  }

  // DISPLAY STUDENTS

  function renderStudents() {
    if (!students.length) {
      table.innerHTML =
        '<tr><td colspan="5">No students registered yet.</td></tr>';
      return;
    }

    table.innerHTML = students.map(student => `
      <tr>
        <td>${escapeHTML(student.name)}</td>

        <td>${escapeHTML(student.registration_number)}</td>

        <td>${escapeHTML(
          classNames[student.class_id] || "Not assigned"
        )}</td>

        <td>Registered</td>

        <td style="min-width:150px; white-space:nowrap;">

          <button
            type="button"
            data-student-edit="${escapeHTML(student.id)}"
            style="
              display:inline-block !important;
              visibility:visible !important;
              opacity:1 !important;
              background:#2563eb !important;
              color:white !important;
              border:0 !important;
              border-radius:6px !important;
              padding:9px 12px !important;
              margin:3px !important;
              cursor:pointer;
              font-weight:bold;
            ">
            EDIT
          </button>

          <button
            type="button"
            data-student-delete="${escapeHTML(student.id)}"
            style="
              display:inline-block !important;
              visibility:visible !important;
              opacity:1 !important;
              background:#dc2626 !important;
              color:white !important;
              border:0 !important;
              border-radius:6px !important;
              padding:9px 12px !important;
              margin:3px !important;
              cursor:pointer;
              font-weight:bold;
            ">
            DELETE
          </button>

        </td>
      </tr>
    `).join("");
  }

  // MAKE SUPABASE THE OFFICIAL STUDENT TABLE RENDERER.
  // This prevents the older admin.js renderer from replacing it.

  window.renderStudents = function () {
    renderStudents();
  };

  // LOAD STUDENTS FROM SUPABASE

  async function loadStudents() {
    const { data, error } = await db
      .from("students")
      .select("id, name, registration_number, class_id, created_at")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    students = data || [];
    classNames = {};

    const classIds = [
      ...new Set(students.map(student => student.class_id).filter(Boolean))
    ];

    if (classIds.length) {
      const { data: classes, error: classError } = await db
        .from("classes")
        .select("id, name")
        .eq("school_id", schoolId)
        .in("id", classIds);

      if (classError) throw classError;

      (classes || []).forEach(item => {
        classNames[item.id] = item.name;
      });
    }

    renderStudents();
  }

  // REGISTER A STUDENT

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
        const { data: classData, error } = await db
          .from("classes")
          .select("id")
          .eq("school_id", schoolId)
          .eq("name", selectedClass)
          .maybeSingle();

        if (error) throw error;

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

  // GET CLASS NAME FOR EDITING

  async function getClassName(classId) {
    if (!classId) return "";

    const { data, error } = await db
      .from("classes")
      .select("name")
      .eq("id", classId)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (error) throw error;

    return data ? data.name : "";
  }

  // EDIT STUDENT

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

      const currentClass = await getClassName(student.class_id);

      const newClass = prompt(
        "Enter the class name, or leave blank for no class:",
        currentClass
      );

      if (newClass === null) return;

      let newClassId = null;

      if (newClass.trim()) {
        const { data: classData, error } = await db
          .from("classes")
          .select("id")
          .eq("school_id", schoolId)
          .eq("name", newClass.trim())
          .maybeSingle();

        if (error) throw error;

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
      showMessage(
        error.message || "Could not update student.",
        true
      );
    }
  }

  // DELETE STUDENT

  async function deleteStudent(studentId) {
    const student = students.find(
      item => String(item.id) === String(studentId)
    );

    if (!student) return;

    if (!confirm(
      "Are you sure you want to delete " + student.name + "?"
    )) {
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
      showMessage(
        error.message || "Could not delete student.",
        true
      );
    }
  }

  // INTERCEPT STUDENT REGISTRATION FORM

  document.addEventListener("submit", function (event) {
    if (event.target === form) {
      registerStudent(event);
    }
  }, true);

  // HANDLE EDIT AND DELETE BUTTONS

  table.addEventListener("click", function (event) {
    const editButton = event.target.closest("[data-student-edit]");
    const deleteButton = event.target.closest("[data-student-delete]");

    if (editButton) {
      editStudent(editButton.dataset.studentEdit);
      return;
    }

    if (deleteButton) {
      deleteStudent(deleteButton.dataset.studentDelete);
    }
  });

  // START STUDENT MANAGEMENT

  async function start() {
    try {
      await getAdministrator();
      await loadStudents();

      console.log("EduConnect Supabase student management is ready.");

    } catch (error) {
      console.error(error);
      showMessage(
        error.message || "Could not load student records.",
        true
      );
    }
  }

  start();

})();
    
