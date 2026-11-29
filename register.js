
"use strict";

const form = document.getElementById("registerForm");
const message = document.getElementById("message");
const button = document.getElementById("registerButton");

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  const schoolName = document.getElementById("schoolName").value.trim();
  const schoolEmail = document.getElementById("schoolEmail").value.trim();
  const adminName = document.getElementById("adminName").value.trim();
  const adminEmail = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;

  button.disabled = true;
  button.textContent = "Registering...";
  message.textContent = "";

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email: adminEmail,
      password: password,
      options: {
        emailRedirectTo:
          window.location.origin + "/register-confirm.html",
        data: {
          admin_name: adminName,
          school_name: schoolName,
          school_contact_email: schoolEmail
        }
      }
    });

    if (error) throw error;

    message.style.color = "green";
    message.textContent =
      "Account created. Check your administrator email and verify it to continue.";
    
    form.reset();

  } catch (error) {
    message.style.color = "red";
    message.textContent = error.message;
  }

  button.disabled = false;
  button.textContent = "Register School";
});
