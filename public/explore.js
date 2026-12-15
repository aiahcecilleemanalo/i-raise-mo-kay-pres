const grid = document.getElementById("communityGrid");
const emptyMsg = document.getElementById("emptyMsg");
let searchTerm = "";
let dbCommunities = [];

async function loadCommunities() {
  const userId = localStorage.getItem("irisk_user_id") || 0;
  try {
    const res = await fetch(`/api/communities?user_id=${userId}`);
    if (res.ok) {
      dbCommunities = await res.json();
    }
  } catch (err) {
    console.error("Failed to load communities:", err);
  }
  render();
}

function cardHTML(c) {
  const members = Number(c.member_count) || 0;
  const concerns = Number(c.post_count) || 0;
  const memberLabel = members === 1 ? "1 member" : `${formatCount(members)} members`;
  const concernLabel = concerns === 1 ? "1 concern" : `${concerns} concerns`;
  const joinLabel = c.is_joined ? "Joined" : "Join";
  const joinClass = c.is_joined ? "btn btn-outline" : "btn btn-primary";

  return `
    <article class="card c-card" data-id="${c.id}">
      <div class="c-top">
        <div class="avatar" aria-hidden="true"></div>
        <h2>c/${escapeHTML(c.name)}</h2>
      </div>
      <p>${escapeHTML(c.description)}</p>
      <div class="c-meta">${memberLabel} · ${concernLabel}</div>
      <div style="display:flex; gap:8px; margin-top:auto;">
        <a class="btn btn-outline" href="community.html?c=${encodeURIComponent(c.name)}">Open</a>
        <button type="button" class="${joinClass} join-card-btn">${joinLabel}</button>
      </div>
    </article>`;
}

function render() {
  const list = dbCommunities.filter(c =>
    (c.name + " " + c.description).toLowerCase().includes(searchTerm)
  );
  grid.innerHTML = list.map(cardHTML).join("");
  emptyMsg.hidden = list.length > 0;
}

grid.addEventListener("click", async e => {
  const btn = e.target.closest(".join-card-btn");
  if (!btn) return;

  const userId = localStorage.getItem("irisk_user_id");
  if (!userId) {
    window.location.href = "login.html";
    return;
  }

  const card = btn.closest(".c-card");
  const communityId = Number(card.dataset.id);
  const item = dbCommunities.find(c => c.id === communityId);

  try {
    const res = await fetch(`/api/communities/${communityId}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: Number(userId) })
    });
    const data = await res.json();

    if (res.ok) {
      item.is_joined = data.joined ? 1 : 0;
      item.member_count = Number(item.member_count) + (data.joined ? 1 : -1);
      render();
    } else {
      alert(data.error || "Could not update membership.");
    }
  } catch (err) {
    alert("Cannot connect to server.");
  }
});

if (typeof searchInput !== "undefined" && searchInput) {
  searchInput.addEventListener("input", e => {
    searchTerm = e.target.value.trim().toLowerCase();
    render();
  });
}

loadCommunities();
