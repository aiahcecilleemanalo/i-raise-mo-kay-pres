const statsEl = document.getElementById("stats");
const barsEl = document.getElementById("bars");
const attnEl = document.getElementById("attention");
const annList = document.getElementById("annList");
const annForm = document.getElementById("annForm");
const annTitle = document.getElementById("annTitle");
const annText = document.getElementById("annText");
const annError = document.getElementById("annError");

function renderStats() {
  const c = db.concerns;
  const items = [
    ["Total concerns", c.length],
    ["Open", c.filter(x => x.status === "Open").length],
    ["In review", c.filter(x => x.status === "In review").length],
    ["Resolved", c.filter(x => x.status === "Resolved").length]
  ];
  statsEl.innerHTML = items.map(([label, n]) =>
    `<div class="card stat"><strong>${n}</strong><span>${label}</span></div>`).join("");
}

function renderBars() {
  const counts = categories.map(cat => db.concerns.filter(x => x.category === cat).length);
  const max = Math.max(1, ...counts);
  barsEl.innerHTML = categories.map((cat, i) => `
    <div class="bar-row">
      <span>c/${cat}</span>
      <div class="bar"><i style="width:${(counts[i] / max) * 100}%"></i></div>
      <b>${counts[i]}</b>
    </div>`).join("");
}

function renderAttention() {
  const list = db.concerns
    .filter(x => x.status === "Open" && !x.hidden)
    .sort((a, b) => b.agree - a.agree)
    .slice(0, 3);
  attnEl.innerHTML = list.length
    ? list.map(x => `
        <div class="item">
          <div>
            <div class="row-title">${escapeHTML(x.title)}</div>
            <div class="row-meta">c/${escapeHTML(x.category)} · ▲ ${x.agree} agree</div>
          </div>
          <a class="btn btn-outline btn-sm" href="admin-concerns.html?id=${x.id}">Review</a>
        </div>`).join("")
    : '<p class="muted">No open concerns.</p>';
}

function renderAnnouncements() {
  annList.innerHTML = db.announcements.length
    ? db.announcements.map(a => `
        <div class="item">
          <div>
            <div class="row-title">${escapeHTML(a.title)}</div>
            <div class="row-meta">${escapeHTML(a.date)}</div>
            <p class="row-text">${escapeHTML(a.text)}</p>
          </div>
          <button class="btn btn-outline btn-sm" data-id="${a.id}">Delete</button>
        </div>`).join("")
    : '<p class="muted">No announcements yet.</p>';
}

async function refreshDashboard() {
  await syncAdminDB();
  renderStats();
  renderBars();
  renderAttention();
  renderAnnouncements();
}

annForm.addEventListener("submit", async e => {
  e.preventDefault();
  const title = annTitle.value.trim();
  const text = annText.value.trim();
  if (!title || !text) {
    annError.textContent = "Enter a title and a message.";
    return;
  }
  annError.textContent = "";

  const adminId = localStorage.getItem("irisk_user_id") || 1;
  try {
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ admin_id: Number(adminId), title, content: text })
    });
    if (res.ok) {
      annForm.reset();
      await refreshDashboard();
    } else {
      const data = await res.json();
      annError.textContent = data.error || "Failed to post announcement.";
    }
  } catch (err) {
    annError.textContent = "Cannot connect to server.";
  }
});

annList.addEventListener("click", async e => {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  const id = Number(btn.dataset.id);

  try {
    const res = await fetch(`/api/admin/announcements/${id}`, { method: "DELETE" });
    if (res.ok) {
      await refreshDashboard();
    }
  } catch (err) {
    console.error("Delete announcement error:", err);
  }
});

refreshDashboard();
