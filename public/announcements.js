const listBox = document.getElementById("announceList");
const emptyMsg = document.getElementById("emptyMsg");

function safe(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : text;
  return div.innerHTML;
}

function makeCard(a) {
  return '<article class="card ann">' +
    '<div class="ann-top"><span class="ann-badge">PRESIDENT</span><span>' + safe(a.date) + '</span></div>' +
    '<h2 class="ann-title">' + safe(a.title) + '</h2>' +
    '<p class="ann-text">' + safe(a.text) + '</p>' +
    '</article>';
}

async function loadAnnouncements() {
  localStorage.removeItem("irisk_announcements");
  let list = [];

  try {
    const res = await fetch("/api/announcements");
    if (res.ok) {
      list = await res.json();
    }
  } catch (err) {
    console.error("Failed to load announcements:", err);
  }

  let html = "";
  list.forEach(function (a) {
    html += makeCard(a);
  });

  listBox.innerHTML = html;
  emptyMsg.hidden = list.length > 0;
}

loadAnnouncements();
