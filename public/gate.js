function getUser() {
  return localStorage.getItem("irisk_user");
}

function logOut() {
  localStorage.removeItem("irisk_user");
  localStorage.removeItem("irisk_user_id");
  window.location.reload();
}

const gateDialog = document.getElementById("gateDialog");

if (gateDialog) {
  let here = window.location.pathname.split("/").pop();
  if (here === "") here = "index.html";
  here = here + window.location.search;

  document.getElementById("gateLogin").href = "login.html?next=" + encodeURIComponent(here);
  document.getElementById("gateClose").addEventListener("click", function () {
    gateDialog.close();
  });
}

function needLogin() {
  if (getUser()) return false;
  gateDialog.showModal();
  return true;
}

if (getUser()) {
  const actions = document.querySelector(".nav-actions");
  if (actions) {
    actions.innerHTML = "";

    const name = document.createElement("span");
    name.className = "who";
    name.textContent = getUser();

    const logoutBtn = document.createElement("button");
    logoutBtn.className = "btn btn-outline";
    logoutBtn.textContent = "Log out";
    logoutBtn.addEventListener("click", logOut);

    actions.appendChild(name);
    actions.appendChild(logoutBtn);
  }

  const drawer = document.querySelector(".drawer-auth");
  if (drawer) {
    drawer.innerHTML = '<a href="#" class="side-link">Log out</a>';
    drawer.querySelector("a").addEventListener("click", function (e) {
      e.preventDefault();
      logOut();
    });
  }
}
