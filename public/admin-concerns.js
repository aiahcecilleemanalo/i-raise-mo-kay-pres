const listEl = document.getElementById("concernList");
const emptyEl = document.getElementById("emptyMsg");
const search = document.getElementById("fSearch");
const fStatus = document.getElementById("fStatus");
const fCat = document.getElementById("fCat");
const fVis = document.getElementById("fVis");
const fSort = document.getElementById("fSort");

const dialog = document.getElementById("replyDialog");
const replyTitle = document.getElementById("replyTitle");
const replyText = document.getElementById("replyText");
const replySave = document.getElementById("replySave");
const replyCancel = document.getElementById("replyCancel");
let replyId = null;

const params = new URLSearchParams(window.location.search);
if (params.get("q")) search.value = params.get("q");

function toDbStatus(label) {
  if (label === "In review") return "in_progress";
  if (label === "Resolved") return "completed";
  return "open";
}

function parseReplies(c) {
  if (!c.replies) return c.reply ? [{ id: null, content: c.reply, date: "" }] : [];
  if (Array.isArray(c.replies)) return c.replies;
  try { return JSON.parse(c.replies) || []; } catch (e) { return []; }
}

function visible() {
  const q = search.value.trim().toLowerCase();
  return db.concerns
    .filter(c =>
      (!q || (c.title + " " + c.text + " " + c.author + " " + (c.studentNo || "")).toLowerCase().includes(q)) &&
      (!fStatus.value || c.status === fStatus.value) &&
      (!fCat.value || c.category === fCat.value) &&
      (!fVis.value || (fVis.value === "private" ? c.hidden : !c.hidden)))
    .sort((a, b) => (b.pinned - a.pinned) || (fSort.value === "new" ? a.time - b.time : b.agree - a.agree));
}

function rowHTML(c) {
  const replies = parseReplies(c);
  const repliesHTML = replies.map(r => `
    <div class="reply-note" style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-top:8px;">
      <div>
        <b>Official reply${r.date ? ` (${escapeHTML(r.date)})` : ""}:</b> ${escapeHTML(r.content)}
      </div>
      ${r.id ? `<button type="button" data-act="del-reply" data-reply-id="${r.id}" title="Delete this reply" style="background:none; border:none; color:var(--danger, #dc2626); font-weight:700; cursor:pointer; font-size:1rem; line-height:1;">×</button>` : ""}
    </div>
  `).join("");

  return `
    <article class="card row-card" data-id="${c.id}">
      <div class="row-main">
        <div class="row-meta">
          ${c.pinned ? '<span class="tag dark">PINNED</span> ' : ""}
          ${c.hidden ? '<span class="tag">HIDDEN</span> ' : ""}
          c/${escapeHTML(c.category)} · ${escapeHTML(c.author)} (${escapeHTML(c.studentNo || "")}) · ${timeText(Number(c.time))}
        </div>
        <div class="row-title">${escapeHTML(c.title)}</div>
        <p class="row-text">${escapeHTML(c.text)}</p>
        ${repliesHTML}
      </div>
      <div class="row-actions">
        <span class="agree" title="Agree score">▲ ${c.agree}</span>
        <select class="a-select" data-act="status" aria-label="Status">
          ${statuses.map(s => `<option ${s === c.status ? "selected" : ""}>${s}</option>`).join("")}
        </select>
        <button class="btn btn-primary btn-sm" data-act="reply">Add reply</button>
        <button class="btn btn-outline btn-sm" data-act="pin">${c.pinned ? "Unpin" : "Pin"}</button>
        <button class="btn btn-outline btn-sm" data-act="hide">${c.hidden ? "Show" : "Hide"}</button>
        <button class="btn btn-outline btn-sm" data-act="delete">Delete</button>
      </div>
    </article>`;
}

function render() {
  const list = visible();
  listEl.innerHTML = list.map(rowHTML).join("");
  emptyEl.hidden = list.length > 0;
}

async function refreshConcerns() {
  await syncAdminDB();
  render();
}

function openReply(id) {
  const c = db.concerns.find(x => x.id === id);
  if (!c) return;
  replyId = id;
  replyTitle.textContent = c.title;
  replyText.value = "";
  dialog.showModal();
  replyText.focus();
}

listEl.addEventListener("click", async e => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const id = Number(btn.closest(".row-card").dataset.id);
  const c = db.concerns.find(x => x.id === id);
  const act = btn.dataset.act;

  if (act === "reply") return openReply(id);

  if (act === "del-reply") {
    const rId = btn.dataset.replyId;
    if (!window.confirm("Remove this official reply?")) return;
    await fetch(`/api/admin/replies/${rId}`, { method: "DELETE" });
    return await refreshConcerns();
  }

  if (act === "pin") {
    await fetch(`/api/admin/concerns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_pinned: !c.pinned })
    });
  }

  if (act === "hide") {
    await fetch(`/api/admin/concerns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility_status: c.hidden ? "visible" : "hidden_by_admin" })
    });
  }

  if (act === "delete") {
    if (!window.confirm("Delete this concern for good?")) return;
    await fetch(`/api/admin/concerns/${id}`, { method: "DELETE" });
  }

  await refreshConcerns();
});

listEl.addEventListener("change", async e => {
  const sel = e.target.closest("select[data-act='status']");
  if (!sel) return;
  const id = Number(sel.closest(".row-card").dataset.id);

  await fetch(`/api/admin/concerns/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ concern_status: toDbStatus(sel.value) })
  });

  await refreshConcerns();
});

replySave.addEventListener("click", async () => {
  const text = replyText.value.trim();
  if (!text) return;

  const adminId = localStorage.getItem("irisk_user_id") || 1;
  await fetch(`/api/admin/concerns/${replyId}/reply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ admin_id: Number(adminId), content: text })
  });

  dialog.close();
  await refreshConcerns();
});

replyCancel.addEventListener("click", () => dialog.close());

[search, fStatus, fCat, fVis, fSort].forEach(el => el.addEventListener("input", render));

(async function () {
  await refreshConcerns();
  if (params.get("id")) openReply(Number(params.get("id")));
})();
