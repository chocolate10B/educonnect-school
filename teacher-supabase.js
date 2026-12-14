
"use strict";

(function () {
  const db = window.supabaseClient;

  const form = document.getElementById("teacherForm");
  const table = document.getElementById("teacherTable");
  const nameInput = document.getElementById("teacherName");
  const idInput = document.getElementById("teacherId");
  const emailInput = document.getElementById("teacherEmail");
  const subjectBox = document.getElementById("teacherSubjectOptions");
  const classBox = document.getElementById("teacherClassOptions");

  if (!db || !form || !table || !emailInput) {
    console.error("Teacher system: required elements are missing.");
    return;
  }

  let schoolId = null;
  let teachers = [];
  let subjects = [];
  let classes = [];
  let assignments = [];

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]);
  }

  function showMessage(message, isError = false) {
    let box = document.getElementById("teacherSupabaseMessage");

    if (!box) {
      box = document.createElement("p");
      box.id = "teacherSupabaseMessage";
      form.appendChild(box);
    }

    box.textContent = message;
    box.style.color = isError ? "#dc2626" : "#15803d";
    box.style.fontWeight = "bold";
  }

  async function getAdministrator() {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) {
      throw new Error("Please sign in again.");
    }

    const userId = data.user.id;
    const saved = sessionStorage.getItem("educonnect_logged_in_admin");

    schoolId = null;

    if (saved) {
      try {
        const session = JSON.parse(saved);

        if (session.user_id === userId && session.school_id) {
          schoolId = Number(session.school_id);
        }
      } catch (error) {
        console.warn("Invalid administrator session.");
      }
    }

    if (!schoolId) {
      const { data: membership, error: memberError } = await db
        .from("school_members")
        .select("school_id, role")
        .eq("user_id", userId)
        .maybeSingle();

      if (memberError) throw memberError;

      if (
        !membership ||
        !["administrator", "admin", "school_admin"].includes(
          String(membership.role).toLowerCase()
        )
      ) {
        throw new Error("Administrator school access not found.");
      }

      schoolId = Number(membership.school_id);
    }

    if (!schoolId || !Number.isFinite(schoolId)) {
      throw new Error("Invalid school account.");
    }
  }

  // LOAD SUBJECTS

  async function loadSubjects() {
    const { data, error } = await db
      .from("subjects")
      .select("id, name")
      .eq("school_id", schoolId)
      .order("name");

    if (error) throw error;

    subjects = data || [];

    subjects.sort((a, b) => a.name.localeCompare(b.name));

    renderSubjectOptions();
  }

  function renderSubjectOptions(selectedIds = []) {
    if (!subjects.length) {
      subjectBox.innerHTML =
        "<p>No subjects available. Add subjects first.</p>";
      return;
    }

    subjectBox.innerHTML = subjects.map(subject => `
      <label>
        <input
          type="checkbox"
          name="teacherSubject"
          value="${escapeHTML(subject.id)}"
          ${selectedIds.includes(subject.id) ? "checked" : ""}
        >
        ${escapeHTML(subject.name)}
      </label>
    `).join("");
  }

  // LOAD CLASSES

  async function loadClasses() {
    const { data, error } = await db
      .from("classes")
      .select("id, name")
      .eq("school_id", schoolId)
      .order("name");

    if (error) throw error;

    classes = data || [];

    renderClassOptions();
  }

  function renderClassOptions(selectedIds = []) {
    if (!classes.length) {
      classBox.innerHTML =
        "<p>Create classes before assigning teachers.</p>";
      return;
    }

    classBox.innerHTML = classes.map(item => `
      <label>
        <input
          type="checkbox"
          name="teacherClass"
          value="${escapeHTML(item.id)}"
          ${selectedIds.includes(item.id) ? "checked" : ""}
        >
        ${escapeHTML(item.name)}
      </label>
    `).join("");
  }

  // LOAD TEACHERS AND ASSIGNMENTS

  async function loadTeachers() {
    const { data, error } = await db
      .from("teachers")
      .select("id, teacher_code, name, email, user_id")
      .eq("school_id", schoolId)
      .order("name");

    if (error) throw error;

    teachers = data || [];

    const { data: assignmentData, error: assignmentError } =
      await db.from("teacher_assignments")
        .select("id, teacher_id, subject_id, class_id")
        .eq("school_id", schoolId);

    if (assignmentError) throw assignmentError;

    assignments = assignmentData || [];

    renderTeachers();
  }

  // DISPLAY TEACHERS

  function renderTeachers() {
    if (!teachers.length) {
      table.innerHTML =
        '<tr><td colspan="6">No teachers registered yet.</td></tr>';
      return;
    }

    table.innerHTML = teachers.map(teacher => {
      const teacherAssignments = assignments.filter(
        item => item.teacher_id === teacher.id
      );

      const subjectNames = [
        ...new Set(teacherAssignments.map(item => {
          const subject = subjects.find(
            s => s.id === item.subject_id
          );
          return subject ? subject.name : null;
        }).filter(Boolean))
      ];

      const classNames = [
        ...new Set(teacherAssignments.map(item => {
          const schoolClass = classes.find(
            c => c.id === item.class_id
          );
          return schoolClass ? schoolClass.name : null;
        }).filter(Boolean))
      ];

      const invitationButton = teacher.user_id
        ? `<button type="button" disabled
             style="background:#15803d;color:white;padding:8px;border:0;border-radius:5px;margin:3px;">
             ACCOUNT LINKED
           </button>`
        : `<button
             type="button"
             data-teacher-invite="${escapeHTML(teacher.id)}"
             style="background:#7c3aed;color:white;padding:8px;border:0;border-radius:5px;margin:3px;">
             INVITE
           </button>`;

      return `
        <tr>
          <td>${escapeHTML(teacher.name)}</td>
          <td>${escapeHTML(teacher.teacher_code)}</td>
          <td>${escapeHTML(teacher.email || "Not provided")}</td>
          <td>${escapeHTML(subjectNames.join(", "))}</td>
          <td>${escapeHTML(classNames.join(", "))}</td>
          <td>
            <button
              type="button"
              data-teacher-edit="${escapeHTML(teacher.id)}"
              style="background:#2563eb;color:white;padding:8px;border:0;border-radius:5px;margin:3px;">
              EDIT
            </button>

            <button
              type="button"
              data-teacher-delete="${escapeHTML(teacher.id)}"
              style="background:#dc2626;color:white;padding:8px;border:0;border-radius:5px;margin:3px;">
              DELETE
            </button>

            ${invitationButton}
          </td>
        </tr>
      `;
    }).join("");
  }

  // BUILD MULTIPLE SUBJECT AND CLASS ASSIGNMENTS

  function buildAssignments(teacherId, subjectIds, classIds) {
    const rows = [];

    subjectIds.forEach(subjectId => {
      classIds.forEach(classId => {
        rows.push({
          school_id: schoolId,
          teacher_id: teacherId,
          subject_id: subjectId,
          class_id: classId
        });
      });
    });

    return rows;
  }

  // REGISTER TEACHER

  async function registerTeacher(event) {
    event.preventDefault();
    event.stopImmediatePropagation();

    try {
      await getAdministrator();

      const name = nameInput.value.trim();
      const teacherCode = idInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();

      const subjectIds = Array.from(
        document.querySelectorAll(
          'input[name="teacherSubject"]:checked'
        )
      ).map(input => input.value);

      const classIds = Array.from(
        document.querySelectorAll(
          'input[name="teacherClass"]:checked'
        )
      ).map(input => input.value);

      if (!name || !teacherCode || !email) {
        throw new Error("Complete the teacher name, ID and email.");
      }

      if (!emailInput.validity.valid) {
        throw new Error("Enter a valid email address.");
      }

      if (!subjectIds.length) {
        throw new Error("Select at least one subject.");
      }

      if (!classIds.length) {
        throw new Error("Select at least one class.");
      }

      if (teachers.some(t =>
        t.teacher_code.toLowerCase() === teacherCode.toLowerCase()
      )) {
        throw new Error("This Teacher ID already exists.");
      }

      if (teachers.some(t =>
        (t.email || "").toLowerCase() === email
      )) {
        throw new Error("This email is already registered to a teacher.");
      }

      const { data: teacher, error } = await db
        .from("teachers")
        .insert({
          school_id: schoolId,
          teacher_code: teacherCode,
          name: name,
          email: email
        })
        .select("id, teacher_code, name, email, user_id")
        .single();

      if (error) throw error;

      const rows = buildAssignments(
        teacher.id,
        subjectIds,
        classIds
      );

      const { error: assignmentError } = await db
        .from("teacher_assignments")
        .insert(rows);

      if (assignmentError) {
        await db.from("teachers")
          .delete()
          .eq("id", teacher.id)
          .eq("school_id", schoolId);

        throw assignmentError;
      }

      form.reset();

      await loadTeachers();

      showMessage(
        "Teacher registered successfully. You can now send an invitation."
      );

    } catch (error) {
      console.error("Teacher registration error:", error);
      showMessage(error.message || "Teacher registration failed.", true);
    }
  }

  // INVITE TEACHER

  async function inviteTeacher(teacherId) {
    try {
      await getAdministrator();

      const teacher = teachers.find(item => item.id === teacherId);

      if (!teacher) {
        throw new Error("Teacher record not found.");
      }

      if (!teacher.email) {
        throw new Error("This teacher has no email address.");
      }

      if (teacher.user_id) {
        throw new Error("This teacher already has a linked account.");
      }

      if (!confirm(
        "Send an account invitation to " +
        teacher.name + " at " + teacher.email + "?"
      )) {
        return;
      }

      showMessage("Sending invitation...");

      const { data, error } = await db.functions.invoke(
        "invite-teacher",
        {
          body: {
            teacher_id: teacher.id
          }
        }
      );

      if (error) {
        console.error("Invitation function error:", error);
        throw new Error(
          error.message || "The invitation request failed."
        );
      }

      if (data && data.error) {
        throw new Error(data.error);
      }

      await loadTeachers();

      showMessage(
        "Invitation request completed for " + teacher.email +
        ". Check the email delivery before assuming it was received."
      );

    } catch (error) {
      console.error("Teacher invitation error:", error);

      showMessage(
        error.message || "Could not send teacher invitation.",
        true
      );
    }
  }

  // EDIT TEACHER

  async function editTeacher(teacherId) {
    try {
      await getAdministrator();

      const teacher = teachers.find(item => item.id === teacherId);

      if (!teacher) {
        throw new Error("Teacher record not found.");
      }

      const newName = prompt(
        "Enter teacher's full name:",
        teacher.name
      );

      if (newName === null) return;

      if (!newName.trim()) {
        throw new Error("Teacher name cannot be empty.");
      }

      const newCode = prompt(
        "Enter Teacher ID:",
        teacher.teacher_code
      );

      if (newCode === null) return;

      if (!newCode.trim()) {
        throw new Error("Teacher ID cannot be empty.");
      }

      const newEmail = prompt(
        "Enter teacher's email address:",
        teacher.email || ""
      );

      if (newEmail === null) return;

      const email = newEmail.trim().toLowerCase();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Enter a valid email address.");
      }

      const duplicate = teachers.some(item =>
        item.id !== teacherId &&
        (
          item.teacher_code.toLowerCase() === newCode.trim().toLowerCase() ||
          (item.email || "").toLowerCase() === email
        )
      );

      if (duplicate) {
        throw new Error("Another teacher already uses that ID or email.");
      }

      const currentAssignments = assignments.filter(
        item => item.teacher_id === teacherId
      );

      const currentSubjects = [
        ...new Set(currentAssignments.map(item => {
          const subject = subjects.find(
            s => s.id === item.subject_id
          );
          return subject ? subject.name : null;
        }).filter(Boolean))
      ];

      const currentClasses = [
        ...new Set(currentAssignments.map(item => {
          const schoolClass = classes.find(
            c => c.id === item.class_id
          );
          return schoolClass ? schoolClass.name : null;
        }).filter(Boolean))
      ];

      const subjectText = prompt(
        "Enter subjects separated by commas:",
        currentSubjects.join(", ")
      );

      if (subjectText === null) return;

      const classText = prompt(
        "Enter classes separated by commas:",
        currentClasses.join(", ")
      );

      if (classText === null) return;

      const requestedSubjects = subjectText.split(",")
        .map(value => value.trim().toLowerCase())
        .filter(Boolean);

      const requestedClasses = classText.split(",")
        .map(value => value.trim().toLowerCase())
        .filter(Boolean);

      const subjectIds = requestedSubjects.map(name => {
        const found = subjects.find(
          s => s.name.toLowerCase() === name
        );
        return found ? found.id : null;
      });

      const classIds = requestedClasses.map(name => {
        const found = classes.find(
          c => c.name.toLowerCase() === name
        );
        return found ? found.id : null;
      });

      if (!subjectIds.length || subjectIds.includes(null)) {
        throw new Error("One or more subject names are invalid.");
      }

      if (!classIds.length || classIds.includes(null)) {
        throw new Error("One or more class names are invalid.");
      }

      const { error: updateError } = await db
        .from("teachers")
        .update({
          name: newName.trim(),
          teacher_code: newCode.trim(),
          email: email
        })
        .eq("id", teacherId)
        .eq("school_id", schoolId);

      if (updateError) throw updateError;

      const { error: deleteError } = await db
        .from("teacher_assignments")
        .delete()
        .eq("teacher_id", teacherId)
        .eq("school_id", schoolId);

      if (deleteError) throw deleteError;

      const newAssignments = buildAssignments(
        teacherId,
        [...new Set(subjectIds)],
        [...new Set(classIds)]
      );

      const { error: insertError } = await db
        .from("teacher_assignments")
        .insert(newAssignments);

      if (insertError) {
        throw new Error(
          "Teacher details were updated, but assignments could not be saved. " +
          insertError.message
        );
      }

      await loadTeachers();

      showMessage("Teacher record updated successfully.");

    } catch (error) {
      console.error("Teacher edit error:", error);
      showMessage(error.message || "Could not edit teacher.", true);
    }
  }

  // DELETE TEACHER

  async function deleteTeacher(teacherId) {
    const teacher = teachers.find(item => item.id === teacherId);

    if (!teacher) return;

    if (!confirm(
      "Delete teacher " + teacher.name +
      " and all their subject/class assignments?"
    )) {
      return;
    }

    try {
      await getAdministrator();

      const { error: assignmentError } = await db
        .from("teacher_assignments")
        .delete()
        .eq("teacher_id", teacherId)
        .eq("school_id", schoolId);

      if (assignmentError) throw assignmentError;

      const { error: teacherError } = await db
        .from("teachers")
        .delete()
        .eq("id", teacherId)
        .eq("school_id", schoolId);

      if (teacherError) throw teacherError;

      await loadTeachers();

      showMessage("Teacher deleted successfully.");

    } catch (error) {
      console.error("Teacher delete error:", error);
      showMessage(error.message || "Could not delete teacher.", true);
    }
  }

  // HANDLE FORM SUBMISSION

  document.addEventListener("submit", function(event) {
    if (event.target === form) {
      registerTeacher(event);
    }
  }, true);

  // HANDLE TEACHER BUTTONS

  table.addEventListener("click", function(event) {
    const editButton = event.target.closest("[data-teacher-edit]");
    const deleteButton = event.target.closest("[data-teacher-delete]");
    const inviteButton = event.target.closest("[data-teacher-invite]");

    if (inviteButton) {
      inviteTeacher(inviteButton.dataset.teacherInvite);
      return;
    }

    if (editButton) {
      editTeacher(editButton.dataset.teacherEdit);
      return;
    }

    if (deleteButton) {
      deleteTeacher(deleteButton.dataset.teacherDelete);
    }
  });

  window.renderTeachers = renderTeachers;
  window.renderTeacherClassOptions = renderClassOptions;

  // START

  async function start() {
    try {
      await getAdministrator();
      await loadSubjects();
      await loadClasses();
      await loadTeachers();

      console.log("Teacher management loaded successfully.");

    } catch (error) {
      console.error("Teacher system startup error:", error);

      table.innerHTML =
        '<tr><td colspan="6">' +
        escapeHTML(error.message) +
        '</td></tr>';

      showMessage(error.message || "Teacher system could not start.", true);
    }
  }

  start();

})();
                  
