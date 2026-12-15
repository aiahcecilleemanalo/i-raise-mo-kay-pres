const form = document.getElementById("authForm");
const formMsg = document.getElementById("formMsg");
const type = form.dataset.form;

document.getElementById("showPass").addEventListener("change", function (e) {
  const fields = form.querySelectorAll('input[name="password"], input[name="confirm"]');
  fields.forEach(function (field) {
    field.type = e.target.checked ? "text" : "password";
  });
});

function showError(name, message) {
  const span = form.querySelector('[data-for="' + name + '"]');
  if (span) span.textContent = message;

  const field = form.elements[name];
  if (field && field.type !== "checkbox") {
    field.classList.toggle("invalid", message !== "");
  }
}

function checkForm() {
  const errors = {};

  function val(name) {
    return form.elements[name].value.trim();
  }

  if (type === "login") {
    if (val("id") === "") errors.id = "Enter your student number or email.";
    if (val("password") === "") errors.password = "Enter your password.";
  }

  if (type === "signup") {
    if (val("name") === "") errors.name = "Enter your full name.";
    if (val("studentNo") === "") errors.studentNo = "Enter your student number.";
    if (!/^\S+@\S+\.\S+$/.test(val("email"))) errors.email = "Enter a valid email.";
    if (val("course") === "") errors.course = "Enter your course and year.";
    if (val("password").length < 8) errors.password = "Use at least 8 characters.";
    if (val("confirm") !== val("password")) errors.confirm = "Passwords do not match.";
    if (!form.elements.agree.checked) errors.agree = "Check the box to continue.";
  }

  return errors;
}

form.addEventListener("submit", async function (e) {
  e.preventDefault();

  const errors = checkForm();
  const names = ["id", "password", "name", "studentNo", "email", "course", "confirm", "agree"];
  names.forEach(function (name) {
    if (form.elements[name]) showError(name, errors[name] || "");
  });

  if (Object.keys(errors).length > 0) {
    formMsg.hidden = true;
    return;
  }

  if (type === "signup") {
    const email = form.elements.email.value.trim();
    const student_number = form.elements.studentNo.value.trim();
    const password = form.elements.password.value;

    try {
      const response = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, student_number, password })
      });

      const data = await response.json();

      if (!response.ok) {
        formMsg.hidden = false;
        formMsg.textContent = data.error || "Failed to create account.";
        return;
      }

      formMsg.hidden = false;
      formMsg.textContent = "Account created. Going to log in.";
      setTimeout(function () {
        window.location.href = "login.html";
      }, 1200);
    } catch (err) {
      formMsg.hidden = false;
      formMsg.textContent = "Cannot connect to server.";
    }
  }

  if (type === "login") {
    const identifier = form.elements.id.value.trim();
    const password = form.elements.password.value;
    const next = new URLSearchParams(window.location.search).get("next");

    let goTo = "index.html";
    if (next && /^[\w-]+\.html(\?[\w=&-]*)?$/.test(next)) goTo = next;

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password })
      });

      const data = await response.json();

      if (!response.ok) {
        showError("id", data.error || "Account not found.");
        formMsg.hidden = true;
        return;
      }

            if (data.user.role === "admin") {
        sessionStorage.setItem("irisk_admin", "1");
        localStorage.setItem("irisk_user_id", data.user.id);
        goTo = "admin.html";
      } else {
        localStorage.setItem("irisk_user", data.user.email);
        localStorage.setItem("irisk_user_id", data.user.id);
      }

      formMsg.hidden = false;
      formMsg.textContent = "Logged in. One moment.";
      setTimeout(function () {
        window.location.href = goTo;
      }, 1200);
    } catch (err) {
      formMsg.hidden = false;
      formMsg.textContent = "Cannot connect to server.";
    }
  }
});
