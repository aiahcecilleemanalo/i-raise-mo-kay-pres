(function () {
  const f = document.createElement("link");
  f.rel = "stylesheet";
  f.href = "https://" + "https://googleapis.com";
  document.head.appendChild(f);
})();

if (!sessionStorage.getItem("irisk_admin")) window.location.href = "login.html";

const categories = ["Facilities", "Enrollment", "Scholarship", "Academics"];
const statuses = ["Open", "In review", "Resolved"];

let db = {
  concerns: [],
  students: [],
  chats: {},
  announcements: []
};

function mapConcernStatus(dbStatus) {
  if (dbStatus === "in_progress") return "In review";
  if (dbStatus === "completed") return "Resolved";
  return "Open";
}

async function syncAdminDB() {
  try {
    const [ovRes, stRes] = await Promise.all([
      fetch("/api/admin/overview"),
      fetch("/api/admin/students")
    ]);

    if (ovRes.ok) {
      const data = await ovRes.json();
      db.concerns = data.concerns.map(c => ({
        ...c,
        status: mapConcernStatus(c.concern_status),
        hidden: c.visibility_status !== "visible",
        pinned: Boolean(c.pinned)
      }));
      db.announcements = data.announcements;
    }

    if (stRes.ok) {
      const students = await stRes.json();
      db.students = students.map(s => ({
        ...s,
        name: s.email,
        course: "Joined " + s.joined,
        status: s.is_suspended ? "Suspended" : "Active"
      }));
    }
  } catch (err) {
    console.error("Failed to sync admin database:", err);
  }
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : str;
  return div.innerHTML;
}

function timeText(hours) {
  return hours === 0 ? "Just now" : hours + "h ago";
}

function unreadCount() {
  return 0;
}

function logout() {
  sessionStorage.removeItem("irisk_admin");
  localStorage.removeItem("irisk_user");
  localStorage.removeItem("irisk_user_id");
  window.location.href = "login.html";
}

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");

function toggleMenu(open) {
  if (sidebar) sidebar.classList.toggle("open", open);
  if (overlay) overlay.classList.toggle("show", open);
}

const menuBtn = document.getElementById("menuBtn");
if (menuBtn) menuBtn.addEventListener("click", () => toggleMenu(true));
if (overlay) overlay.addEventListener("click", () => toggleMenu(false));

const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) logoutBtn.addEventListener("click", logout);

const logoutLink = document.getElementById("logoutLink");
if (logoutLink) {
  logoutLink.addEventListener("click", e => {
    e.preventDefault();
    logout();
  });
}
