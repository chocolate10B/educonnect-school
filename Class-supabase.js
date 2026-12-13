
"use strict";

// =============================================
// EDUCONNECT - SUPABASE CLASS MANAGEMENT
// Create, display, edit and delete school classes
// =============================================

(function () {
  const db = window.supabaseClient;

  const form = document.getElementById("classForm");
  const table = document.getElementById("classTable");
  const nameInput = document.getElementById("className");

  if (!db || !form || !table || !nameInput) {
    console.error("Class management could not start.");
    return;
  }

  let schoolId = null;
  let classes = [];
  let isRendering = false;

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
    let box = document.getElementById("classSupabaseMessage");

    if (!box) {
      box = document.createElement("p");
      box.id = "classSupabaseMessage";
      form.appendChild(box);
    }

    box.textContent = message;
    box.style.color = isError ? "#dc2626" : "#15803d";
    box.style.fontWeight = "bold";
  }

  // GET SIGNED-IN ADMINISTRATOR

  async function getAdministrator() {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) {
      throw new Error("Please sign in again.");
    }

    const userId = data.user.id;
    schoolId = null;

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

  // DISPLAY CLASSES

  function renderClasses() {
    if (isRendering) return;

    isRendering = true;

    try {
      if (!classes.length) {
        table.innerHTML =
          '<tr><td colspan="3">No classes created yet.</td></tr>';
        return;
      }

      table.innerHTML = classes.map(item => `
        <tr>
          <td>${escapeHTML(item.name)}</td>

          <td>Not assigned</td>

          <td style="min-width:150px; white-space:nowrap;">

            <button
              type="button"
              data-supabase-class-edit="${escapeHTML(item.id)}"
              style="
                display:inline-block !important;
                background:#2563eb !important;
                color:white !important;
                border:0 !important;
                border-radius:6px !important;
                padding:9px 12px !important;
                margin:3px !important;
                font-weight:bold;
              ">
              EDIT
            </button>

            <button
              type="button"
              data-supabase-class-delete="${escapeHTML(item.id)}"
              style="
                display:inline-block !important;
                background:#dc2626 !important;
                color:white !important;
                border:0 !important;
                border-radius:6px !important;
                padding:9px 12px !important;
                margin:3px !important;
                font-weight:bold;
              ">
              DELETE
            </button>

          </td>
        </tr>
      `).join("");

    } finally {
      isRendering = false;
    }
  }

  // LOAD CLASSES FROM SUPABASE

  async function loadClasses() {
    const { data, error } = await db
      .from("classes")
      .select("id, name, created_at")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    classes = data || [];

    renderClasses();

    const count = document.getElementById("classCount");

    if (count) {
      count.textContent = classes.length;
    }
  }

  // CREATE CLASS

  async function createClass(event) {
    event.preventDefault();
    event.stopImmediatePropagation();

    try {
      await getAdministrator();

      const name = nameInput.value.trim();

      if (!name) {
        throw new Error("Please enter a class name.");
      }

      const duplicate = classes.some(item =>
        item.name.trim().toLowerCase() === name.toLowerCase()
      );

      if (duplicate) {
        throw new Error("This class already exists.");
      }

      const { error } = await db
        .from("classes")
        .insert({
          school_id: schoolId,
          name: name
        });

      if (error) throw error;

      form.reset();

      await loadClasses();

      showMessage("Class created successfully.");

    } catch (error) {
      console.error(error);

      showMessage(
        error.message || "Could not create class.",
        true
      );
    }
  }

  // EDIT CLASS

  async function editClass(classId) {
    try {
      await getAdministrator();

      const item = classes.find(
        record => String(record.id) === String(classId)
      );

      if (!item) {
        throw new Error("Class record not found.");
      }

      const newName = prompt(
        "Enter the new class name:",
        item.name
      );

      if (newName === null) return;

      if (!newName.trim()) {
        throw new Error("Class name cannot be empty.");
      }

      const duplicate = classes.some(record =>
        String(record.id) !== String(classId) &&
        record.name.trim().toLowerCase() === newName.trim().toLowerCase()
      );

      if (duplicate) {
        throw new Error("Another class already has that name.");
      }

      const { error } = await db
        .from("classes")
        .update({
          name: newName.trim()
        })
        .eq("id", classId)
        .eq("school_id", schoolId);

      if (error) throw error;

      await loadClasses();

      showMessage("Class updated successfully.");

    } catch (error) {
      console.error(error);

      showMessage(
        error.message || "Could not update class.",
        true
      );
    }
  }

  // DELETE CLASS

  async function deleteClass(classId) {
    const item = classes.find(
      record => String(record.id) === String(classId)
    );

    if (!item) return;

    if (!confirm(
      "Are you sure you want to delete the class " +
      item.name + "?"
    )) {
      return;
    }

    try {
      await getAdministrator();

      const { error } = await db
        .from("classes")
        .delete()
        .eq("id", classId)
        .eq("school_id", schoolId);

      if (error) throw error;

      await loadClasses();

      showMessage("Class deleted successfully.");

    } catch (error) {
      console.error(error);

      showMessage(
        "Could not delete this class. Check whether students are assigned to it. " +
        (error.message || ""),
        true
      );
    }
  }

  // INTERCEPT OLD LOCAL STORAGE CLASS FORM

  document.addEventListener("submit", function (event) {
    if (event.target === form) {
      createClass(event);
    }
  }, true);

  // HANDLE CLASS EDIT AND DELETE BUTTONS

  table.addEventListener("click", function (event) {
    const editButton = event.target.closest(
      "[data-supabase-class-edit]"
    );

    const deleteButton = event.target.closest(
      "[data-supabase-class-delete]"
    );

    if (editButton) {
      editClass(editButton.dataset.supabaseClassEdit);
      return;
    }

    if (deleteButton) {
      deleteClass(deleteButton.dataset.supabaseClassDelete);
    }
  });

  // PREVENT OLD ADMIN.JS FROM REPLACING THE SUPABASE CLASS TABLE

  const oldRenderClasses = window.renderClasses;

  window.renderClasses = function () {
    if (schoolId) {
      loadClasses().catch(error => {
        console.error(error);
        showMessage(error.message, true);
      });
    } else if (typeof oldRenderClasses === "function") {
      oldRenderClasses();
    }
  };

  // START

  async function start() {
    try {
      await getAdministrator();
      await loadClasses();

      console.log(
        "EduConnect Supabase class management is ready."
      );

    } catch (error) {
      console.error(error);

      showMessage(
        error.message || "Could not load classes.",
        true
      );
    }
  }

  start();

})();
      
