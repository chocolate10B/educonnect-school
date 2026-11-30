"use strict";

const loginForm = document.getElementById("ownerLoginForm");
const emailInput = document.getElementById("ownerEmail");
const passwordInput = document.getElementById("ownerPassword");
const loginButton = document.getElementById("ownerLoginButton");
const message = document.getElementById("ownerMessage");
const dashboard = document.getElementById("ownerDashboard");
const logoutButton = document.getElementById("ownerLogoutButton");

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  message.textContent = "Signing in...";
  loginButton.disabled = true;

  try {
    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email: emailInput.value.trim(),
        password: passwordInput.value
      });

    if (error) throw error;

    const { data: isOwner, error: ownerError } =
      await supabaseClient.rpc("is_platform_owner");

    if (ownerError) throw ownerError;

    if (isOwner !== true) {
      await supabaseClient.auth.signOut();
      throw new Error("This account is not authorised as Platform Owner.");
    }

    loginForm.hidden = true;
    dashboard.hidden = false;
    message.textContent = "";

  } catch (error) {
    message.textContent = error.message;
  } finally {
    loginButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async function () {
  await supabaseClient.auth.signOut();
  dashboard.hidden = true;
  loginForm.hidden = false;
  passwordInput.value = "";
  message.textContent = "You have signed out.";
});