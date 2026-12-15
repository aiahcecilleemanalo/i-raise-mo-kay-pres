const form = document.getElementById("authForm");
const formMsg = document.getElementById("formMsg");

document.getElementById("showPass").addEventListener("change", e => {
  document.getElementById("password").type = e.target.checked ? "text" : "password";
});

function setError(name, message) {
  form.querySelector(`[data-for="${name}"]`).textContent = message;
  document.getElementById(name).classList.toggle("invalid", !!message);
}

form.addEventListener("submit", e => {
  e.preventDefault();
  const id = document.getElementById("id").value.trim();
  const password = document.getElementById("password").value;

  setError("id", id ? "" : "Enter your admin ID or email.");
  setError("password", password.length >= 8 ? "" : "Enter your password. Use at least 8 characters.");
  if (!id || password.length < 8) return;

  sessionStorage.setItem("irisk_admin", "1");
  formMsg.hidden = false;
  formMsg.textContent = "Logged in. Going to the dashboard.";
  setTimeout(() => { window.location.href = "admin.html"; }, 900);
});
