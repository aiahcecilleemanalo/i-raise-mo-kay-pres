let posts = [
  {
    id: 1,
    community: "c/Facilities",
    author: "u/username",
    time: 2,
    title: "Aircon in Room 304 stopped working",
    text: "It broke last week. Classes feel very hot now. Please check it.",
    score: 67,
    vote: 0,
    image: false
  },
  {
    id: 2,
    community: "c/Enrollment",
    author: "u/username",
    time: 5,
    title: "When does enrollment open for next semester?",
    text: "No announcement yet on the portal. Many first years ask the same thing.",
    score: 301,
    vote: 0,
    image: false
  },
  {
    id: 3,
    community: "c/Scholarship",
    author: "u/username",
    time: 9,
    title: "Scholarship form has a broken upload link",
    text: "The page shows an error when you attach your grades.",
    score: 97,
    vote: 0,
    image: true
  }
];

let sortMode = "hot";
let searchText = "";

const postList = document.getElementById("postList");
const emptyMsg = document.getElementById("emptyMsg");
const searchInput = document.getElementById("searchInput");

function safe(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function voteBox(p) {
  let upClass = "vote-btn up";
  let downClass = "vote-btn down";
  if (p.vote === 1) upClass += " on";
  if (p.vote === -1) downClass += " on";

  return '<button class="' + upClass + '" data-dir="1" title="Agree">▲</button>' +
         '<span class="score">' + p.score + '</span>' +
         '<button class="' + downClass + '" data-dir="-1" title="Disagree">▼</button>';
}

function makePost(p) {
  let html = '<article class="post" data-id="' + p.id + '">';
  html += '<div class="votes">' + voteBox(p) + '</div>';
  html += '<div class="post-body">';
  html += '<div class="post-meta"><b>' + p.community + '</b> · ' + p.author + ' · ' + p.time + 'h ago</div>';
  html += '<h2 class="post-title">' + safe(p.title) + '</h2>';
  if (p.text) html += '<p class="post-text">' + safe(p.text) + '</p>';
  if (p.image) html += '<div class="post-img">IMAGE</div>';
  html += '<div class="post-actions">';
  html += '<div class="m-votes">' + voteBox(p) + '</div>';
  html += '<span class="act">Share</span>';
  html += '</div></div></article>';
  return html;
}

function sortList(list) {
  const sorted = list.slice();
  if (sortMode === "new") {
    sorted.sort(function (a, b) { return a.time - b.time; });
  } else if (sortMode === "top") {
    sorted.sort(function (a, b) { return b.score - a.score; });
  } else {
    sorted.sort(function (a, b) {
      return b.score / (b.time + 2) - a.score / (a.time + 2);
    });
  }
  return sorted;
}

function showPosts() {
  const found = posts.filter(function (p) {
    const all = (p.title + " " + p.text + " " + p.community).toLowerCase();
    return all.includes(searchText);
  });

  let html = "";
  sortList(found).forEach(function (p) {
    html += makePost(p);
  });

  postList.innerHTML = html;
  emptyMsg.hidden = found.length > 0;
}

postList.addEventListener("click", function (e) {
  const btn = e.target.closest(".vote-btn");
  if (!btn) return;

  const id = Number(btn.closest(".post").dataset.id);
  const dir = Number(btn.dataset.dir);
  const post = posts.find(function (p) { return p.id === id; });

  let newVote = dir;
  if (post.vote === dir) newVote = 0;

  post.score = post.score - post.vote + newVote;
  post.vote = newVote;
  showPosts();
});

document.querySelectorAll(".tab").forEach(function (tab) {
  tab.addEventListener("click", function () {
    document.querySelector(".tab.active").classList.remove("active");
    tab.classList.add("active");
    sortMode = tab.dataset.sort;
    showPosts();
  });
});

searchInput.addEventListener("input", function () {
  searchText = searchInput.value.trim().toLowerCase();
  showPosts();
});

document.getElementById("postBtn").addEventListener("click", function () {
  if (!localStorage.getItem("irisk_user")) {
    document.getElementById("loginPopup").showModal();
    return;
  }

  const input = document.getElementById("newTitle");
  const title = input.value.trim();
  if (title === "") return;

  posts.push({
    id: Date.now(),
    community: "c/Facilities",
    author: "u/username",
    time: 0,
    title: title,
    text: "",
    score: 1,
    vote: 1,
    image: false
  });

  input.value = "";
  showPosts();
});

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");
const navbar = document.getElementById("navbar");

function openMenu(open) {
  sidebar.classList.toggle("open", open);
  overlay.classList.toggle("show", open);
}

document.getElementById("menuBtn").addEventListener("click", function () {
  openMenu(true);
});

overlay.addEventListener("click", function () {
  openMenu(false);
});

document.getElementById("searchBtn").addEventListener("click", function () {
  navbar.classList.toggle("search-open");
  if (navbar.classList.contains("search-open")) searchInput.focus();
});

document.getElementById("createNavBtn").addEventListener("click", function () {
  const box = document.getElementById("createPost");
  box.classList.toggle("show");
  if (box.classList.contains("show")) document.getElementById("newTitle").focus();
});

showPosts();
