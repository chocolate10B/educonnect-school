
"use strict";

const message = document.getElementById("message");

async function completeRegistration() {
  try {
    message.textContent = "Verifying administrator account...";

    let { data: { session }, error } =
      await supabaseClient.auth.getSession();

    if (error) throw error;

    // Exchange the email confirmation code if needed.
    if (!session && window.location.search.includes("code=")) {
      const code = new URLSearchParams(
        window.location.search
      ).get("code");

      const result =
        await supabaseClient.auth.exchangeCodeForSession(code);

      if (result.error) throw result.error;
      session = result.data.session;
    }

    if (!session) {
      throw new Error(
        "No verified session found. Please open your email verification link again."
      );
    }

    const { data: { user }, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const schoolName = user.user_metadata.school_name;
    const schoolEmail =
      user.user_metadata.school_contact_email;

    if (!schoolName || !schoolEmail) {
      throw new Error("School registration details were not found.");
    }

    message.textContent = "Creating your school...";

    const { data, error: registrationError } =
      await supabaseClient.rpc(
        "register_school_for_current_user",
        {
          p_school_name: schoolName,
          p_contact_email: schoolEmail
        }
      );

    if (registrationError) throw registrationError;

    const school = data[0];

    message.textContent =
      "Registration successful! Your School ID is " +
      school.created_school_code +
      ". You can now sign in as administrator.";

    message.style.color = "green";

  } catch (error) {
    message.textContent = error.message;
    message.style.color = "red";
  }
}

completeRegistration();
