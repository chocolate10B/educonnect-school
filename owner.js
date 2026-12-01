
"use strict";

// ======================================
// EDUCONNECT PLATFORM OWNER
// ======================================

const loginForm = document.getElementById("ownerLoginForm");
const emailInput = document.getElementById("ownerEmail");
const passwordInput = document.getElementById("ownerPassword");
const loginButton = document.getElementById("ownerLoginButton");
const message = document.getElementById("ownerMessage");
const dashboard = document.getElementById("ownerDashboard");
const logoutButton = document.getElementById("ownerLogoutButton");

// SCHOOL REGISTRATION ELEMENTS
const schoolForm = document.getElementById("schoolRegistrationForm");
const schoolName = document.getElementById("schoolName");
const contactEmail = document.getElementById("schoolContactEmail");
const administratorEmail = document.getElementById("administratorEmail");
const registerButton = document.getElementById("registerSchoolButton");
const schoolMessage = document.getElementById("schoolMessage");

// ======================================
// OWNER LOGIN
// ======================================

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  message.textContent = "Signing in...";
  loginButton.disabled = true;

  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email: emailInput.value.trim(),
      password: passwordInput.value
    });

    if (error) throw error;

    const { data: isOwner, error: ownerError } =
      await supabaseClient.rpc("is_platform_owner");

    if (ownerError) throw ownerError;

    if (isOwner !== true) {
      await supabaseClient.auth.signOut();
      throw new Error(
        "This account is not authorised as Platform Owner."
      );
    }

    loginForm.hidden = true;
    dashboard.hidden = false;
    message.textContent = "";

  } catch(error) {
    message.textContent = error.message;

  } finally {
    loginButton.disabled = false;
  }
});

// ======================================
// REGISTER NEW SCHOOL
// ======================================

schoolForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  schoolMessage.textContent = "Registering school...";
  registerButton.disabled = true;

  try {
    const { data, error } = await supabaseClient.rpc(
      "register_school_by_owner",
      {
        p_school_name: schoolName.value.trim(),
        p_contact_email: contactEmail.value.trim(),
        p_administrator_email: administratorEmail.value.trim()
      }
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    if (!result) {
      throw new Error("No registration response received.");
    }

    if (result.success !== true) {
      throw new Error(
        result.message || "School registration was unsuccessful."
      );
    }

    if (!result.school_code) {
      throw new Error("Registration succeeded but no School ID was returned.");
    }

    schoolMessage.textContent =
      "School registered successfully! School ID: " +
      result.school_code;

    schoolForm.reset();

  } catch(error) {
    schoolMessage.textContent = error.message;

  } finally {
    registerButton.disabled = false;
  }
});

// ======================================
// OWNER LOGOUT
// ======================================

logoutButton.addEventListener("click", async function() {

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    message.textContent = error.message;
    return;
  }

  dashboard.hidden = true;
  loginForm.hidden = false;

  passwordInput.value = "";
  schoolForm.reset();

  message.textContent = "You have signed out.";
  schoolMessage.textContent = "";
});
