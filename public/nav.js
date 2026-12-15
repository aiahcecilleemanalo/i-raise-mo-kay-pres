const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");
const navbar = document.getElementById("navbar");
const searchInput = document.getElementById("searchInput");

function toggleMenu(open) {
  sidebar.classList.toggle("open", open);
  overlay.classList.toggle("show", open);
}

document.getElementById("menuBtn").addEventListener("click", () => toggleMenu(true));
overlay.addEventListener("click", () => toggleMenu(false));

document.getElementById("searchBtn").addEventListener("click", () => {
  navbar.classList.toggle("search-open");
  if (navbar.classList.contains("search-open")) searchInput.focus();
});

const createNavBtn = document.getElementById("createNavBtn");
if (createNavBtn) {
  createNavBtn.addEventListener("click", () => {
    const box = document.getElementById("createPost");
    box.classList.toggle("show");
    if (box.classList.contains("show")) document.getElementById("newTitle").focus();
  });
}

const profileScript = document.createElement("script");
profileScript.src = "profile.js";
document.body.appendChild(profileScript);

const postStyle = document.createElement("link");
postStyle.rel = "stylesheet";
postStyle.href = "create-post.css";
document.head.appendChild(postStyle);

const postScript = document.createElement("script");
postScript.src = "create-post.js";
document.body.appendChild(postScript);
