(function () {
  if (window.iriskLoaded) return;
  window.iriskLoaded = true;

  var user = localStorage.getItem("irisk_user");
  var userId = localStorage.getItem("irisk_user_id");
  var page = document.body.dataset.page;
  var isPainting = false;

  var GRADS = [
    ["#0025cc", "#feda15"],
    ["#feda15", "#ff9f1c"],
    ["#0025cc", "#5b8def"],
    ["#1b8a5a", "#a5d6a7"],
    ["#c2185b", "#ff8a80"],
    ["#444444", "#b8b8a8"]
  ];

  var css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "profile.css";
  document.head.appendChild(css);

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function key() {
    return "irisk_profile_" + (user || userId || "default");
  }

  function getProfile() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(key())); } catch (e) {}
    var dbAnon = localStorage.getItem("irisk_anon_username");
    if (!p || typeof p !== "object") {
      p = {
        username: dbAnon || ("Anon" + Math.floor(1000 + Math.random() * 9000)),
        bio: "",
        year: "",
        showYear: false,
        avatar: { type: "preset", i: 0 }
      };
      saveProfile(p);
    } else {
      if (!p.avatar) p.avatar = { type: "preset", i: 0 };
      if (dbAnon && p.username !== dbAnon) {
        p.username = dbAnon;
        saveProfile(p);
      }
    }
    return p;
  }

  function saveProfile(p) {
    try {
      localStorage.setItem(key(), JSON.stringify(p));
      return true;
    } catch (e) {
      return false;
    }
  }

  function handle() {
    return "u/" + getProfile().username;
  }

  function applyAvatar(el, p) {
    if (!el) return;
    p = p || getProfile();
    var av = p.avatar || { type: "preset", i: 0 };
    el.textContent = "";
    if (av.type === "image" && av.data) {
      el.style.background = "url(" + av.data + ") center / cover no-repeat";
    } else {
      var g = GRADS[av.i] || GRADS[0];
      el.style.background = "linear-gradient(135deg," + g[0] + "," + g[1] + ")";
    }
  }

  function logOut() {
    localStorage.removeItem("irisk_user");
    localStorage.removeItem("irisk_user_id");
    localStorage.removeItem("irisk_anon_username");
    window.location.href = "index.html";
  }

  window.irisk = {
    getProfile: getProfile,
    saveProfile: saveProfile,
    handle: handle,
    applyAvatar: applyAvatar
  };

  if (!user && !userId) {
    if (page === "profile") window.location.replace("login.html?next=profile.html");
    return;
  }

  var form = document.getElementById("profileForm");
  var draft = page === "profile" ? JSON.parse(JSON.stringify(getProfile())) : null;
  var msg = document.getElementById("saveMsg");
  var myPostsBox = document.getElementById("myPosts");

  var pvAvatar = document.getElementById("pvAvatar");
  var pvName = document.getElementById("pvName");
  var pvBio = document.getElementById("pvBio");
  var pvYear = document.getElementById("pvYear");
  var bioCount = document.getElementById("bioCount");
  var swatchBox = document.getElementById("swatches");

  function fillForm() {
    if (!form || !draft) return;
    if (form.elements.username) form.elements.username.value = draft.username || "";
    if (form.elements.bio) form.elements.bio.value = draft.bio || "";
    if (form.elements.year) form.elements.year.value = draft.year || "";
    if (form.elements.showYear) form.elements.showYear.checked = Boolean(draft.showYear);
  }

  function refresh() {
    if (page !== "profile" || !form || !draft) return;
    applyAvatar(pvAvatar, draft);

    var typedName = form.elements.username ? form.elements.username.value.trim() : "";
    if (pvName) pvName.textContent = "u/" + (typedName || draft.username);

    var typedBio = form.elements.bio ? form.elements.bio.value : "";
    if (pvBio) pvBio.textContent = typedBio.trim() || "No bio yet.";
    if (bioCount) bioCount.textContent = typedBio.length + "/160";

    if (pvYear && form.elements.year && form.elements.showYear) {
      var y = form.elements.year.value;
      pvYear.hidden = !(y && form.elements.showYear.checked);
      pvYear.textContent = y;
    }

    if (swatchBox) {
      swatchBox.querySelectorAll(".swatch").forEach(function (s, i) {
        var pressed = draft.avatar && draft.avatar.type === "preset" && draft.avatar.i === i;
        s.setAttribute("aria-pressed", String(pressed));
      });
    }

    var removePhotoBtn = document.getElementById("removePhoto");
    if (removePhotoBtn) {
      removePhotoBtn.hidden = !(draft.avatar && draft.avatar.type === "image");
    }
  }

  // Sync anonymous username from MySQL on load
  if (userId) {
    fetch("/api/users/" + encodeURIComponent(userId) + "/profile")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.anon_username) {
          localStorage.setItem("irisk_anon_username", data.anon_username);
          var current = getProfile();
          if (current.username !== data.anon_username) {
            current.username = data.anon_username;
            saveProfile(current);
          }
          if (page === "profile" && draft) {
            draft.username = data.anon_username;
            fillForm();
            refresh();
          }
          paintNav(true);
        }
      })
      .catch(function () {});
  }

  function paintNav(force) {
    var actions = document.querySelector(".nav-actions");
    if (!actions) return;

    var p = getProfile();
    var existingChip = actions.querySelector(".who-chip");
    if (!force && existingChip) return;

    actions.innerHTML = "";

    var chip = document.createElement("a");
    chip.href = "profile.html";
    chip.className = "btn btn-outline who-chip";
    chip.innerHTML = '<span class="avatar"></span><span class="handle-text">' + esc("u/" + p.username) + "</span>";
    applyAvatar(chip.querySelector(".avatar"), p);

    var out = document.createElement("button");
    out.className = "btn btn-primary";
    out.type = "button";
    out.textContent = "Log out";
    out.addEventListener("click", logOut);

    actions.appendChild(chip);
    actions.appendChild(out);
  }

  function paintDrawer() {
    var drawer = document.querySelector(".drawer-auth");
    if (!drawer || drawer.querySelector("#drawerOut")) return;
    drawer.innerHTML = '<a href="profile.html" class="side-link">Profile</a><a href="#" class="side-link" id="drawerOut">Log out</a>';
    var outLink = document.getElementById("drawerOut");
    if (outLink) {
      outLink.addEventListener("click", function (e) {
        e.preventDefault();
        logOut();
      });
    }
  }

  function paintCreateBox() {
    var box = document.querySelector("#createPost .avatar");
    if (!box) return;
    applyAvatar(box);
    if (box.dataset.bound) return;
    box.dataset.bound = "1";
    box.title = "Your profile";
    box.style.cursor = "pointer";
    box.addEventListener("click", function () {
      window.location.href = "profile.html";
    });
  }

  function paintBottomNav() {
    var prof = document.querySelector('.bottom-nav a[href="login.html"]');
    if (!prof) return;
    prof.href = "profile.html";
    if (page === "profile") prof.classList.add("active");
  }

  function paintAll() {
    if (isPainting) return;
    isPainting = true;
    try {
      paintNav();
      paintDrawer();
      paintCreateBox();
      paintBottomNav();
    } finally {
      isPainting = false;
    }
  }

  paintAll();
  window.addEventListener("load", paintAll);

  var watcher = new MutationObserver(paintAll);
  [".nav-actions", ".drawer-auth"].forEach(function (sel) {
    var node = document.querySelector(sel);
    if (node) watcher.observe(node, { childList: true });
  });

  if (page !== "profile" || !form) return;

  if (swatchBox) {
    GRADS.forEach(function (g, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "swatch";
      b.setAttribute("aria-label", "Color " + (i + 1));
      b.style.background = "linear-gradient(135deg," + g[0] + "," + g[1] + ")";
      b.addEventListener("click", function () {
        draft.avatar = { type: "preset", i: i };
        refresh();
      });
      swatchBox.appendChild(b);
    });
  }

  async function loadMyPosts() {
    if (!myPostsBox) return;
    var currentUserId = localStorage.getItem("irisk_user_id");
    if (!currentUserId) {
      myPostsBox.innerHTML = '<div class="card" style="padding:16px;"><p class="muted">Log in again to view your posts.</p></div>';
      return;
    }

    myPostsBox.innerHTML = '<p class="muted">Loading your posts...</p>';

    try {
      var res = await fetch(
        "/api/posts?created_by=" + encodeURIComponent(currentUserId) +
        "&user_id=" + encodeURIComponent(currentUserId)
      );
      if (!res.ok) throw new Error("Failed to fetch posts");
      var posts = await res.json();

      if (!Array.isArray(posts) || posts.length === 0) {
        myPostsBox.innerHTML = '<div class="card" style="padding:16px;"><p class="muted">You haven\'t posted any concerns yet.</p></div>';
        return;
      }

      var html = "";
      posts.forEach(function (p) {
        var hrs = Number(p.time) || 0;
        var timeLabel = hrs < 1 ? "Just now" : (hrs < 24 ? hrs + "h ago" : Math.floor(hrs / 24) + "d ago");
        var statusLower = p.concern_status ? p.concern_status.toLowerCase().trim() : "";
        var isResolved = statusLower === "resolved" || statusLower === "resolves" || statusLower === "completed";
        var badgeStyle = isResolved
          ? "margin-left:8px; padding:2px 8px; border-radius:99px; font-size:0.75rem; background:#dcfce7; color:#15803d; font-weight:700;"
          : "margin-left:8px; padding:2px 8px; border-radius:99px; font-size:0.75rem; background:#eef2ff; color:#0025cc;";
        var statusBadge = p.concern_status ? '<span class="badge" style="' + badgeStyle + '">' + esc(p.concern_status) + '</span>' : "";

        html += '<div class="card" style="display:block; padding:16px; margin-bottom:14px;">';
        html += '<div style="font-size:0.85rem; color:var(--muted); margin-bottom:6px;">';
        html += "<b>" + esc(p.community) + "</b> · " + esc(p.author) + " · " + timeLabel + statusBadge;
        html += "</div>";
        html += '<h3 style="margin:0 0 6px 0; font-size:1.1rem;">' + esc(p.title) + "</h3>";
        if (p.text) html += '<p style="margin:0 0 10px 0;">' + esc(p.text) + "</p>";
        if (p.image) {
          html += '<img src="' + esc(p.image) + '" alt="' + esc(p.title) + '" style="max-width:100%; max-height:360px; object-fit:cover; border-radius:8px; display:block; margin-bottom:10px;">';
        }
        html += '<div style="font-size:0.85rem; color:var(--muted);">Score: <b>' + Number(p.score) + "</b></div>";
        var replies = [];
        if (p.replies) {
          try { replies = Array.isArray(p.replies) ? p.replies : (JSON.parse(p.replies) || []); } catch (e) {}
        } else if (p.reply) {
          replies = [{ content: p.reply, date: "" }];
        }
        replies.forEach(function (r) {
          html += '<div style="margin-top:10px; padding:10px 12px; border-left:3px solid var(--primary); background:rgba(0,37,204,0.05); border-radius:4px; font-size:0.9rem;">';
          html += '<strong>Official Reply' + (r.date ? ' (' + esc(r.date) + ')' : '') + ':</strong> ' + esc(r.content);
          html += '</div>';
        });
        html += "</div>";
      });
      myPostsBox.innerHTML = html;
    } catch (err) {
      myPostsBox.innerHTML = '<div class="card" style="padding:16px;"><p style="color:var(--danger);">Could not load your posts.</p></div>';
    }
  }

  fillForm();
  ["input", "change"].forEach(function (ev) {
    form.addEventListener(ev, refresh);
  });

  var photoFileInput = document.getElementById("photoFile");
  if (photoFileInput) {
    photoFileInput.addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.type.indexOf("image/") !== 0) {
        showMsg("Choose an image file.", true);
        return;
      }

      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var s = Math.min(img.width, img.height);
          var c = document.createElement("canvas");
          c.width = c.height = 160;
          c.getContext("2d").drawImage(
            img,
            (img.width - s) / 2,
            (img.height - s) / 2,
            s,
            s,
            0,
            0,
            160,
            160
          );
          draft.avatar = { type: "image", data: c.toDataURL("image/jpeg", 0.85) };
          refresh();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      e.target.value = "";
    });
  }

  var removePhotoBtn = document.getElementById("removePhoto");
  if (removePhotoBtn) {
    removePhotoBtn.addEventListener("click", function () {
      draft.avatar = { type: "preset", i: 0 };
      refresh();
    });
  }

    function showToast(text, isError) {
    var existing = document.getElementById("iriskToast");
    if (existing) existing.remove();

    var toast = document.createElement("div");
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
    requestAnimationFrame(function () {
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    });

    setTimeout(function () {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      setTimeout(function () { toast.remove(); }, 300);
    }, 3000);
  }

  function showMsg(text, bad) {
    msg.hidden = false;
    msg.textContent = text;
    msg.style.background = bad ? "transparent" : "";
    msg.style.color = bad ? "var(--danger)" : "";
    showToast(text, bad);
  }


  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var name = form.elements.username ? form.elements.username.value.trim() : "";
    var err = form.querySelector('[data-for="username"]');

    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) {
      if (err) err.textContent = "Use 3 to 20 letters, numbers or underscores.";
      if (form.elements.username) form.elements.username.classList.add("invalid");
      if (msg) msg.hidden = true;
      return;
    }

    if (err) err.textContent = "";
    if (form.elements.username) form.elements.username.classList.remove("invalid");

    var currentUserId = localStorage.getItem("irisk_user_id");
    if (currentUserId) {
      try {
        var res = await fetch("/api/users/" + encodeURIComponent(currentUserId) + "/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ anon_username: name })
        });
        if (!res.ok) {
          var data = await res.json().catch(function () { return {}; });
          showMsg(data.error || "Failed to update server profile.", true);
          return;
        }
        localStorage.setItem("irisk_anon_username", name);
      } catch (networkErr) {
        showMsg("Cannot connect to server.", true);
        return;
      }
    }

    draft.username = name;
    draft.bio = form.elements.bio ? form.elements.bio.value.trim() : "";
    draft.year = form.elements.year ? form.elements.year.value : "";
    draft.showYear = form.elements.showYear ? form.elements.showYear.checked : false;

    if (!saveProfile(draft)) {
      showMsg("Could not save. Try a smaller photo.", true);
      return;
    }

    paintNav(true);
    paintCreateBox();
    loadMyPosts();
    showMsg("Profile saved.", false);
  });

  var resetBtn = document.getElementById("resetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      draft = JSON.parse(JSON.stringify(getProfile()));
      fillForm();
      if (msg) msg.hidden = true;
      refresh();
    });
  }

  refresh();
  loadMyPosts();
})();