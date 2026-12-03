const $ = id => document.getElementById(id);

let currentUser = null;
let isRegister = false;
let weekStart = getMonday(new Date());

function getUsers() {
  return JSON.parse(localStorage.getItem("cleaner_users") || "{}");
}

function saveUsers(users) {
  localStorage.setItem("cleaner_users", JSON.stringify(users));
}

function userKey() {
  return "cleaner_shifts_" + currentUser;
}

function shifts() {
  return JSON.parse(localStorage.getItem(userKey()) || "[]");
}

function saveShifts(data) {
  localStorage.setItem(userKey(), JSON.stringify(data));
}

function dateString(date) {
  const d = new Date(date);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
}

function getMonday(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d;
}

function addDays(date, amount) {
  const d = new Date(date);
  d.setDate(d.getDate() + amount);
  return d;
}

function showAuth() {
  $("auth").classList.remove("hidden");
  $("app").classList.add("hidden");
  $("who").textContent = "";
  $("logout").classList.add("hidden");
}

function enter(username) {
  currentUser = username;

  $("auth").classList.add("hidden");
  $("app").classList.remove("hidden");
  $("who").textContent = "Logged in: " + username;
  $("logout").classList.remove("hidden");

  weekStart = getMonday(new Date());
  render();
}

$("toggleAuth").addEventListener("click", () => {
  isRegister = !isRegister;

  $("authTitle").textContent = isRegister ? "Create account" : "Log in";
  $("authSubmit").textContent = isRegister ? "Register" : "Log in";
  $("toggleAuth").textContent = isRegister
    ? "Käyttäjätunnus on jo olemassa? Kirjaudu sisään"
    : "Luo käyttäjätunnus";

  $("authError").textContent = "";
});

$("authForm").addEventListener("submit", event => {
  event.preventDefault();

  const username = $("username").value.trim();
  const password = $("password").value;
  const users = getUsers();

  if (!username || !password) return;

  if (isRegister) {
    if (users[username]) {
      $("authError").textContent = "Käyttäjätunnus on jo olemassa.";
      return;
    }

    users[username] = password;
    saveUsers(users);

    isRegister = false;
    $("authTitle").textContent = "Log in";
    $("authSubmit").textContent = "Log in";
    $("toggleAuth").textContent = "Luo käyttäjätunnus";
    $("authError").textContent = "Käyttäjätunnus luotu. Voit nyt kirjautua sisään.";
    $("password").value = "";
    return;
  }

  if (!users[username] || users[username] !== password) {
    $("authError").textContent = "Väärä käyttätunnus tai salasana.";
    return;
  }

  $("authError").textContent = "";
  enter(username);
});

$("logout").addEventListener("click", () => {
  currentUser = null;
  showAuth();
});

function openEditor(shift = null) {
  $("editor").classList.remove("hidden");
  $("shiftError").textContent = "";

  $("editorTitle").textContent = shift ? "Edit shift" : "Add shift";
  $("shiftId").value = shift ? shift.id : "";
  $("employee").value = shift ? shift.employee : "";
  $("date").value = shift ? shift.date : dateString(new Date());
  $("start").value = shift ? shift.start : "08:00";
  $("end").value = shift ? shift.end : "16:00";
  $("role").value = shift ? shift.role : "";

  $("editor").scrollIntoView({ behavior: "smooth" });
}

function closeEditor() {
  $("editor").classList.add("hidden");
  $("shiftForm").reset();
  $("shiftId").value = "";
}

$("addShift").addEventListener("click", () => openEditor());

$("cancelEdit").addEventListener("click", closeEditor);

function timeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function overlaps(a, b) {
  return a.date === b.date &&
    timeToMinutes(a.start) < timeToMinutes(b.end) &&
    timeToMinutes(a.end) > timeToMinutes(b.start);
}

function findSuggestedTime(newShift, existingShifts) {
  const duration =
    timeToMinutes(newShift.end) - timeToMinutes(newShift.start);

  if (duration <= 0) return null;

  const originalStart = timeToMinutes(newShift.start);

  // Try later times first, in 15-minute increments.
  for (let start = originalStart + 15; start + duration <= 1440; start += 15) {
    const candidate = {
      ...newShift,
      start: minutesToTime(start),
      end: minutesToTime(start + duration)
    };

    if (!existingShifts.some(s =>
      s.employee !== newShift.employee && overlaps(candidate, s)
    )) {
      return candidate;
    }
  }

  // Then try earlier times.
  for (let start = originalStart - 15; start >= 0; start -= 15) {
    const candidate = {
      ...newShift,
      start: minutesToTime(start),
      end: minutesToTime(start + duration)
    };

    if (!existingShifts.some(s =>
      s.employee !== newShift.employee && overlaps(candidate, s)
    )) {
      return candidate;
    }
  }

  return null;
}

function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  return String(h).padStart(2, "0") + ":" +
    String(m).padStart(2, "0");
}

$("shiftForm").addEventListener("submit", event => {
  event.preventDefault();

  const id = $("shiftId").value;

  const newShift = {
    id: id || String(Date.now()),
    employee: $("employee").value.trim(),
    date: $("date").value,
    start: $("start").value,
    end: $("end").value,
    role: $("role").value.trim()
  };

  if (!newShift.employee || !newShift.date ||
      !newShift.start || !newShift.end) {
    $("shiftError").textContent = "Täytä kaikki tarvittavat kentät.";
    return;
  }

  if (timeToMinutes(newShift.end) <= timeToMinutes(newShift.start)) {
  $("shiftError").textContent = "Lopetusaika pitää olla aloitusajan jälkeen.";
    return;
  }

  // Maximum shift duration: 6 hours
const shiftDuration =
  timeToMinutes(newShift.end) - timeToMinutes(newShift.start);

if (shiftDuration > 6 * 60) {
  $("shiftError").textContent =
    "A shift cannot be longer than 6 hours.";
  return;
}

  // Restrict shifts to 06:00–21:00
const earliestTime = 6 * 60;
const latestTime = 21 * 60;

if (
  timeToMinutes(newShift.start) < earliestTime ||
  timeToMinutes(newShift.end) > latestTime
) {
  $("shiftError").textContent =
    "Shifts can only be scheduled between 06:00 and 21:00.";
  return;
}

  let data = shifts();

  const others = data.filter(s => s.id !== id);

  const conflict = others.find(s =>
    s.employee !== newShift.employee && overlaps(newShift, s)
  );

  if (conflict) {
    const suggested = findSuggestedTime(newShift, others);

    if (!suggested) {
      $("shiftError").textContent =
        "Päällekäisyys toisen työntekijän vuoron kanssa. Vapaata aikaa ei löytynyt.";
      return;
    }

    const accept = confirm(
      "This shift overlaps with " + conflict.employee +
      "'s shift (" + conflict.start + "–" + conflict.end + ").\n\n" +
      "Suggested available time: " + suggested.start +
      "–" + suggested.end + ".\n\n" +
      "Would you like to use this time?"
    );

    if (!accept) return;

    newShift.start = suggested.start;
    newShift.end = suggested.end;
  }

  if (id) {
    data = data.map(s => s.id === id ? newShift : s);
  } else {
    data.push(newShift);
  }

  saveShifts(data);
  closeEditor();
  render();
});

function deleteShift(id) {
  if (!confirm("Poista tämä vuoro?")) return;

  const data = shifts().filter(s => s.id !== id);
  saveShifts(data);
  render();
}

function render() {
  if (!currentUser) return;

  const endOfWeek = addDays(weekStart, 6);

  $("weekLabel").textContent =
    weekStart.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short"
    }) + " – " +
    endOfWeek.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });

  const calendar = $("calendar");
  calendar.innerHTML = "";

  const data = shifts();

  for (let i = 0; i < 7; i++) {
    const day = addDays(weekStart, i);
    const key = dateString(day);

    const dayElement = document.createElement("div");
    dayElement.className = "day";

    const heading = document.createElement("h3");
    heading.textContent =
      day.toLocaleDateString("en-GB", { weekday: "long" }) +
      " " + day.getDate();

    dayElement.appendChild(heading);

    const dayShifts = data
      .filter(s => s.date === key)
      .sort((a, b) => a.start.localeCompare(b.start));

    dayShifts.forEach(shift => {
      const card = document.createElement("div");
      card.className = "shift";

      const name = document.createElement("strong");
      name.textContent = shift.employee;

      const time = document.createElement("div");
      time.textContent = shift.start + " – " + shift.end;

      const role = document.createElement("div");
      role.textContent = shift.role || "No task specified";

      const actions = document.createElement("div");
      actions.className = "shift-actions";

      const edit = document.createElement("button");
      edit.textContent = "Edit";
      edit.type = "button";
      edit.addEventListener("click", () => openEditor(shift));

      const remove = document.createElement("button");
      remove.textContent = "Delete";
      remove.type = "button";
      remove.className = "delete";
      remove.addEventListener("click", () => deleteShift(shift.id));

      actions.append(edit, remove);
      card.append(name, time, role, actions);
      dayElement.appendChild(card);
    });

    calendar.appendChild(dayElement);
  }
}

$("prevWeek").addEventListener("click", () => {
  weekStart = addDays(weekStart, -7);
  render();
});

$("nextWeek").addEventListener("click", () => {
  weekStart = addDays(weekStart, 7);
  render();
});

$("today").addEventListener("click", () => {
  weekStart = getMonday(new Date());
  render();
});

showAuth();