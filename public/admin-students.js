const listEl = document.getElementById("studentList");
const emptyEl = document.getElementById("emptyMsg");
const search = document.getElementById("studentSearch");

function rowHTML(s) {
  const count = db.concerns.filter(c => c.studentNo === s.studentNo).length;
  const suspended = s.status === "Suspended";
  return `
    <article class="card row-card" data-id="${s.id}">
      <div class="row-main student-main">
        <div class="avatar" aria-hidden="true"></div>
        <div>
          <div class="row-title">${escapeHTML(s.name)} ${suspended ? '<span class="tag dark">SUSPENDED</span>' : '<span class="tag">ACTIVE</span>'}</div>
          <div class="row-meta">${escapeHTML(s.studentNo || "No Student #")} · ${escapeHTML(s.course)} · ${count} concerns</div>
        </div>
      </div>
      <div class="row-actions">
        <a class="btn btn-outline btn-sm" href="admin-concerns.html?q=${encodeURIComponent(s.studentNo || s.name)}">View concerns</a>
        <button class="btn ${suspended ? "btn-primary" : "btn-outline"} btn-sm" data-act="toggle">${suspended ? "Restore" : "Suspend"}</button>
      </div>
    </article>`;
}

function render() {
  const q = search.value.trim().toLowerCase();
  const list = db.students.filter(s => (s.name + " " + (s.studentNo || "") + " " + s.course).toLowerCase().includes(q));
  listEl.innerHTML = list.map(rowHTML).join("");
  emptyEl.hidden = list.length > 0;
}

async function refreshStudents() {
  await syncAdminDB();
  render();
}

listEl.addEventListener("click", async e => {
  const btn = e.target.closest("button[data-act='toggle']");
  if (!btn) return;
  const s = db.students.find(x => x.id === Number(btn.closest(".row-card").dataset.id));
  const adminId = localStorage.getItem("irisk_user_id") || 1;

  let reason = "";
  if (s.status === "Active") {
    reason = window.prompt("Suspend " + s.name + "? Enter reason (optional):", "Violated community guidelines");
    if (reason === null) return; // User clicked Cancel
  }

  await fetch(`/api/admin/students/${s.id}/suspend`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      is_suspended: s.status === "Active",
      reason: reason,
      admin_id: Number(adminId)
    })
  });

  await refreshStudents();
});

search.addEventListener("input", render);

refreshStudents();
