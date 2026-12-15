function showAnnouncements() {
  const sidebar = document.getElementById("sidebar");
  if (!sidebar) return;

  const titles = sidebar.querySelectorAll("h4");
  for (let i = 0; i < titles.length; i++) {
    if (titles[i].textContent === "Announcements") return;
  }

  let list = [];
  try {
    list = JSON.parse(localStorage.getItem("irisk_announcements")) || [];
  } catch (e) {
    list = [];
  }

  const heading = document.createElement("h4");
  heading.textContent = "Announcements";

  const box = document.createElement("nav");

  if (list.length === 0) {
    const empty = document.createElement("span");
    empty.className = "side-link";
    empty.textContent = "No announcements yet";
    empty.style.color = "var(--muted)";
    box.appendChild(empty);
  }

  list.slice(0, 3).forEach(function (a) {
    const link = document.createElement("a");
    link.className = "side-link";
    link.href = "announcements.html";
    link.textContent = a.title.length > 26 ? a.title.slice(0, 26) + "..." : a.title;
    box.appendChild(link);
  });

  if (list.length > 0) {
    const all = document.createElement("a");
    all.className = "side-link";
    all.href = "announcements.html";
    all.textContent = "See all";
    all.style.fontWeight = "700";
    box.appendChild(all);
  }

  const drawer = sidebar.querySelector(".drawer-auth");
  if (drawer) {
    sidebar.insertBefore(heading, drawer);
    sidebar.insertBefore(box, drawer);
  } else {
    sidebar.appendChild(heading);
    sidebar.appendChild(box);
  }
}

showAnnouncements();
