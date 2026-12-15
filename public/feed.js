const page = document.body.dataset.page;
const params = new URLSearchParams(window.location.search);

let community = null;
let dbPosts = [];

const pageHead = document.getElementById("pageHead");
const feedArea = document.getElementById("feedArea");
const aboutBox = document.getElementById("aboutBox");
const sortTabs = document.getElementById("sortTabs");
const postList = document.getElementById("postList");
const emptyMsg = document.getElementById("emptyMsg");
const searchEl = document.getElementById("searchInput");

let sortMode = "hot";
if (page === "popular") sortMode = "top";
let searchText = "";

async function initPage() {
  const userId = localStorage.getItem("irisk_user_id") || 0;

  if (page === "community") {
    const cName = params.get("c");
    try {
      const res = await fetch(`/api/communities/${encodeURIComponent(cName)}?user_id=${userId}`);
      if (res.ok) community = await res.json();
    } catch (err) {
      console.error("Failed to load community:", err);
    }
    showHead();
  }

  await loadPosts();
}

async function loadPosts() {
  const userId = localStorage.getItem("irisk_user_id") || 0;
  let url = `/api/posts?user_id=${userId}`;
  if (community) {
    url += `&community=${encodeURIComponent(community.name)}`;
  }

  try {
    const res = await fetch(url);
    if (res.ok) {
      dbPosts = await res.json();
    }
  } catch (err) {
    console.error("Failed to load posts:", err);
  }

  showPosts();
}

function showHead() {
  if (page !== "community" || !pageHead) return;

  if (!community) {
    pageHead.innerHTML = '<div class="card page-head"><h1>Community not found</h1>' +
      '<p>Pick one from the menu or <a href="explore.html"><b>explore communities</b></a>.</p></div>';
    if (feedArea) feedArea.hidden = true;
    if (aboutBox) aboutBox.hidden = true;
    return;
  }

  document.title = "c/" + community.name + " | I-Raise mo Kay Pres";
  const joinLabel = community.is_joined ? "Joined" : "Join";
  const joinClass = community.is_joined ? "btn btn-outline" : "btn btn-primary";

  pageHead.innerHTML =
    '<div class="card banner">' +
      '<div class="banner-top"></div>' +
      '<div class="banner-body" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">' +
        '<div style="display:flex; align-items:center; gap:12px;">' +
          '<div class="avatar big"></div>' +
          '<div><h1>c/' + escapeHTML(community.name) + '</h1><p class="muted">' + escapeHTML(community.description) + '</p></div>' +
        '</div>' +
        '<button id="joinBtn" class="' + joinClass + '">' + joinLabel + '</button>' +
      '</div>' +
    '</div>';

  if (aboutBox) {
    aboutBox.innerHTML =
      '<h3>About community</h3>' +
      '<p>' + escapeHTML(community.description) + '</p>' +
      '<div class="stats">' +
        '<div><strong id="memberCount">' + formatCount(community.member_count || 0) + '</strong><span>Members</span></div>' +
        '<div><strong>1</strong><span>Online</span></div>' +
      '</div>';
  }

  document.querySelectorAll("[data-c]").forEach(function (link) {
    link.classList.toggle("active", link.dataset.c === community.name);
  });

  const joinBtn = document.getElementById("joinBtn");
  if (joinBtn) {
    joinBtn.addEventListener("click", async function () {
      const userId = localStorage.getItem("irisk_user_id");
      if (!userId) {
        if (typeof needLogin === "function") needLogin();
        else window.location.href = "login.html";
        return;
      }

      try {
        const res = await fetch(`/api/communities/${community.id}/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: Number(userId) })
        });
        const data = await res.json();

        if (res.ok) {
          community.is_joined = data.joined ? 1 : 0;
          community.member_count += data.joined ? 1 : -1;
          showHead();
        } else {
          alert(data.error || "Could not update membership.");
        }
      } catch (err) {
        alert("Cannot connect to server.");
      }
    });
  }
}

function sortList(list) {
  const sorted = list.slice();
  if (sortMode === "new") {
    sorted.sort(function (a, b) { return Number(a.time) - Number(b.time); });
  } else if (sortMode === "top") {
    sorted.sort(function (a, b) { return Number(b.score) - Number(a.score); });
  } else {
    sorted.sort(function (a, b) {
      return Number(b.score) / (Number(b.time) + 2) - Number(a.score) / (Number(a.time) + 2);
    });
  }
  return sorted;
}

function makePost(p, rank) {
  let meta = "";
  if (page === "popular") meta = '<span class="rank">#' + rank + '</span> · ';
  meta += '<b>' + escapeHTML(p.community) + '</b> · ' + escapeHTML(p.author) + ' · ' + timeText(Number(p.time));

  let html = '<article class="post" data-id="' + p.id + '">';
  html += '<div class="votes">' + voteButtons(p) + '</div>';
  html += '<div class="post-body">';
  html += '<div class="post-meta">' + meta + '</div>';
  html += '<h2 class="post-title">' + escapeHTML(p.title) + '</h2>';
  if (p.text) html += '<p class="post-text">' + escapeHTML(p.text) + '</p>';
  if (p.image) html += '<img class="post-img" src="' + p.image + '" alt="' + escapeHTML(p.title) + '" style="max-width:100%; border-radius:8px; margin-top:8px;">';

  let replies = [];
  if (p.replies) {
    replies = Array.isArray(p.replies) ? p.replies : (JSON.parse(p.replies) || []);
  } else if (p.reply) {
    replies = [{ content: p.reply, date: "" }];
  }
  replies.forEach(function (r) {
    html += '<div class="reply-note" style="margin-top:10px; padding:10px 12px; border-left:3px solid var(--primary, #0025cc); background:rgba(0,37,204,0.05); border-radius:4px; font-size:0.9rem;">';
    html += '<strong>Official reply' + (r.date ? ' (' + escapeHTML(r.date) + ')' : '') + ':</strong> ' + escapeHTML(r.content);
    html += '</div>';
  });
  html += '<div class="post-actions">';
  html += '<div class="post-actions">';
  html += '<div class="m-votes">' + voteButtons(p) + '</div>';
  html += '<button class="act share-btn" type="button" style="background:none;border:none;cursor:pointer;color:inherit;font:inherit;">Share</button>';
  html += '</div></div></article>';
  return html;
}

function showPosts() {
  if (!postList) return;

  const found = dbPosts.filter(function (p) {
    const all = (p.title + " " + (p.text || "") + " " + p.community).toLowerCase();
    return all.includes(searchText);
  });

  let html = "";
  sortList(found).forEach(function (p, i) {
    html += makePost(p, i + 1);
  });

  postList.innerHTML = html;
  if (emptyMsg) emptyMsg.hidden = found.length > 0;
}

if (postList) {
  postList.addEventListener("click", async function (e) {
    const shareBtn = e.target.closest(".share-btn");
    if (shareBtn) {
      const id = Number(shareBtn.closest(".post").dataset.id);
      const userId = localStorage.getItem("irisk_user_id");
      navigator.clipboard?.writeText(window.location.href);
      shareBtn.textContent = "Copied!";
      setTimeout(() => { shareBtn.textContent = "Share"; }, 1500);

      fetch(`/api/posts/${id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId ? Number(userId) : null })
      });
      return;
    }

    const btn = e.target.closest(".vote-btn");
    if (!btn) return;
    if (typeof needLogin === "function" && needLogin()) return;

    const userId = localStorage.getItem("irisk_user_id");
    if (!userId) return;

    const id = Number(btn.closest(".post").dataset.id);
    const dir = Number(btn.dataset.dir);
    const post = dbPosts.find(function (p) { return p.id === id; });

    let newVote = dir;
    if (Number(post.vote) === dir) newVote = 0;

    const voteType = newVote === 1 ? "up" : (newVote === -1 ? "down" : "none");

    try {
      const res = await fetch(`/api/posts/${id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: Number(userId), vote_type: voteType })
      });
      if (res.ok) {
        post.score = Number(post.score) - Number(post.vote) + newVote;
        post.vote = newVote;
        showPosts();
      }
    } catch (err) {
      console.error("Vote error:", err);
    }
  });
}

if (sortTabs) {
  sortTabs.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      const currentActive = sortTabs.querySelector(".tab.active");
      if (currentActive) currentActive.classList.remove("active");

      tab.classList.add("active");
      sortMode = tab.dataset.sort || "hot";
      showPosts();
    });
  });
}

if (searchEl) {
  searchEl.addEventListener("input", function () {
    searchText = searchEl.value.trim().toLowerCase();
    showPosts();
  });
}

function showToast(text, isError) {
  const existing = document.getElementById("iriskToast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "iriskToast";
  toast.textContent = text;
  Object.assign(toast.style, {
    position: "fixed",
    bottom: "24px",
    right: "24px",
    background: isError ? "#dc2626" : "#0025cc",
    color: "#ffffff",
    padding: "12px 20px",
    borderRadius: "10px",
    fontWeight: "600",
    fontSize: "0.95rem",
    boxShadow: "0 8px 20px rgba(0,0,0,0.18)",
    zIndex: "9999",
    transition: "opacity 0.3s ease, transform 0.3s ease",
    opacity: "0",
    transform: "translateY(10px)"
  });

  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  });

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

const postBtn = document.getElementById("postBtn");
if (postBtn) {
  postBtn.addEventListener("click", async function () {
    if (typeof needLogin === "function" && needLogin()) return;

    const userId = localStorage.getItem("irisk_user_id");
    const input = document.getElementById("newTitle");
    const title = input.value.trim();
    if (title === "") return;

    const communityName = community ? community.name : "Facilities";

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          community_name: communityName,
          created_by: Number(userId),
          title: title,
          content: ""
        })
      });

      if (res.ok) {
        input.value = "";
        await loadPosts();
        showToast("Concern posted successfully!");
      } else {
        const data = await res.json();
        showToast(data.error || "Failed to publish post.", true);
      }
    } catch (err) {
      showToast("Cannot connect to server.", true);
    }
  });
}

initPage();
