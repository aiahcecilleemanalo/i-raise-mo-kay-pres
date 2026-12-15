(function () {
  const f = document.createElement("link");
  f.rel = "stylesheet";
  f.href = "https://" + "https://googleapis.com" + "css2?family=Montserrat:wght@400;500;600;700&family=Poppins:wght@600;700;800&display=swap";
  document.head.appendChild(f);
})();

const communities = [
  { name: "Facilities", desc: "Rooms, aircon, restrooms, repairs, and campus buildings.", members: 3200, online: 80 },
  { name: "Enrollment", desc: "Schedules, requirements, and enrollment problems.", members: 4100, online: 110 },
  { name: "Scholarship", desc: "Scholarship forms, deadlines, and requirements.", members: 2300, online: 58 },
  { name: "Academics", desc: "Classes, grades, schedules, and school policies.", members: 2800, online: 70 }
];

const posts = [
  { id: 1, community: "c/Facilities", author: "u/username", time: 2, title: "Aircon in Room 304 stopped working", text: "It broke last week. Classes feel very hot now. Please check it.", score: 67, vote: 0, image: false },
  { id: 2, community: "c/Enrollment", author: "u/username", time: 5, title: "When does enrollment open for next semester?", text: "No announcement yet on the portal. Many first years ask the same thing.", score: 301, vote: 0, image: false },
  { id: 3, community: "c/Scholarship", author: "u/username", time: 9, title: "Scholarship form has a broken upload link", text: "The page shows an error when you attach your grades.", score: 97, vote: 0, image: true },
  { id: 4, community: "c/Facilities", author: "u/username", time: 1, title: "Restroom on the 2nd floor has no water", text: "Students line up for the next floor during breaks.", score: 54, vote: 0, image: false },
  { id: 5, community: "c/Academics", author: "u/username", time: 3, title: "Class schedule overlaps for BSCS 1", text: "Two subjects share the same Tuesday slot.", score: 38, vote: 0, image: false },
  { id: 6, community: "c/Academics", author: "u/username", time: 12, title: "Can we get a longer break between classes?", text: "Ten minutes is not enough to cross the campus.", score: 120, vote: 0, image: false }
];

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function timeText(hours) {
  return hours === 0 ? "Just now" : hours + "h ago";
}

function formatCount(n) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + "k" : String(n);
}

function voteButtons(p) {
  return `
    <button class="vote-btn up ${p.vote === 1 ? "on" : ""}" data-dir="1" title="Agree" aria-label="Agree" aria-pressed="${p.vote === 1}">▲</button>
    <span class="score">${p.score}</span>
    <button class="vote-btn down ${p.vote === -1 ? "on" : ""}" data-dir="-1" title="Disagree" aria-label="Disagree" aria-pressed="${p.vote === -1}">▼</button>`;
}
