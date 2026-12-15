
const STORAGE_KEY = "coseri_data_v1";
const PROFILE_KEY = "coseri_profile_v1";
const THEME_KEY = "coseri_theme_v1";
const NOTIFICATION_KEY = "coseri_notifications_v1";

let contacts = [];
let selected = null;
let newPhoto = "";
let profilePhoto = "";
let currentTheme = "dark";

let notificationSettings = {
  messages: true,
  sound: true
};

let userProfile = {
  name: "Mon profil",
  status: "Disponible sur COSÉRI",
  photo: null
};

function $(id) {
  return document.getElementById(id);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function getSelectedPersonalities() {
  return Array.from(
    document.querySelectorAll('input[name="personality"]:checked')
  ).map(input => input.value);
}

function updatePersonalityCount() {
  const count = getSelectedPersonalities().length;
  $("personalityCount").textContent =
    count + " personnalité" + (count > 1 ? "s" : "") +
    " sélectionnée" + (count > 1 ? "s" : "");
}

function clearPersonalities() {
  document.querySelectorAll('input[name="personality"]').forEach(input => {
    input.checked = false;
  });
  updatePersonalityCount();
}

function saveData() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ contacts, selected })
    );
    $("saveStatus").textContent = "Données sauvegardées";
  } catch (error) {
    $("saveStatus").textContent = "Stockage plein : image trop volumineuse";
    console.error(error);
  }
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      const data = JSON.parse(saved);
      contacts = Array.isArray(data.contacts) ? data.contacts : [];
      selected = data.selected;
    }
  } catch (error) {
    contacts = [];
    selected = null;
  }

  contacts = contacts.map(c => ({
    ...c,
    photo: c.photo || null,
    role: c.role || "Contact",
    personalities: Array.isArray(c.personalities) ? c.personalities : [],
    messages: Array.isArray(c.messages) ? c.messages : []
  }));

  renderContacts();

  if (contacts.some(c => c.id === selected)) {
    selectContact(selected);
  } else {
    selected = null;
    renderMessages();
  }
}

function openModal() {
  newPhoto = "";
  $("contactPhoto").value = "";
  $("photoPreview").innerHTML = "C";
  $("contactName").value = "";
  $("contactRole").value = "Ami(e)";
  clearPersonalities();
  $("overlay").style.display = "flex";
  $("contactName").focus();
}

function closeModal() {
  $("overlay").style.display = "none";
}

function previewPhoto(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Choisis un fichier image.");
    return;
  }

  const reader = new FileReader();

  reader.onload = function(e) {
    const img = new Image();

    img.onload = function() {
      const canvas = document.createElement("canvas");
      const max = 240;
      const scale = Math.min(1, max / Math.max(img.width, img.height));

      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      canvas.getContext("2d").drawImage(
        img, 0, 0, canvas.width, canvas.height
      );

      newPhoto = canvas.toDataURL("image/jpeg", 0.72);

      $("photoPreview").innerHTML =
        '<img src="' + newPhoto + '" alt="Aperçu de la photo">';
    };

    img.src = e.target.result;
  };

  reader.readAsDataURL(file);
}

function addContact() {
  const name = $("contactName").value.trim();
  const role = $("contactRole").value;
  const personalities = getSelectedPersonalities();

  if (!name) {
    alert("Entre le nom du contact.");
    return;
  }

  const contact = {
    id: Date.now(),
    name,
    role,
    photo: newPhoto || null,
    personalities,
    messages: []
  };

  contacts.push(contact);
  closeModal();
  selected = contact.id;

  saveData();
  renderContacts();
  selectContact(contact.id);
}

function avatarHTML(c) {
  return c.photo
    ? '<img src="' + c.photo + '" alt="Photo de ' +
      escapeHTML(c.name) + '">'
    : escapeHTML(c.name.charAt(0).toUpperCase());
}

function getPersonalityText(c) {
  return c.personalities && c.personalities.length
    ? c.personalities.join(", ")
    : "Personnalité neutre";
}

function renderContacts() {
  const list = $("contactList");
  const query = $("search").value.toLowerCase();

  const filtered = contacts.filter(c =>
    (c.name + " " + c.role + " " + getPersonalityText(c))
      .toLowerCase()
      .includes(query)
  );

  if (!filtered.length) {
    list.innerHTML =
      '<div class="empty">Aucun contact trouvé.<br>' +
      "Ajoutez votre premier contact.</div>";
    return;
  }

  list.innerHTML = filtered.map(c =>
    '<div class="contact ' + (selected === c.id ? "active" : "") +
    '" onclick="selectContact(' + c.id + ')">' +
      '<div class="avatar">' + avatarHTML(c) + '</div>' +
      '<div class="contact-info">' +
        '<strong>' + escapeHTML(c.name) + '</strong>' +
        '<small>' +
          escapeHTML(
            c.messages.length
              ? c.messages[c.messages.length - 1].text
              : c.role + " · " + getPersonalityText(c)
          ) +
        '</small>' +
      '</div>' +
    '</div>'
  ).join("");
}

function selectContact(id) {
  selected = id;
  const c = contacts.find(x => x.id === id);
  if (!c) return;

  document.body.classList.add("chat-open");

  $("chatHead").innerHTML =
    '<button class="header-icon" onclick="backToContacts()">‹</button>' +
    '<div class="avatar">' + avatarHTML(c) + '</div>' +
    '<div style="min-width:0">' +
      '<strong>' + escapeHTML(c.name) + '</strong>' +
      '<small>' +
        escapeHTML(c.role + " · " + getPersonalityText(c)) +
      '</small>' +
    '</div>' +
    '<button class="danger" onclick="deleteContact(' + c.id + ')">' +
      "Supprimer" +
    '</button>';

  renderContacts();
  renderMessages();
  saveData();
}

function renderMessages() {
  const c = contacts.find(x => x.id === selected);
  const area = $("messages");

  if (!c) {
    area.innerHTML =
      '<div class="welcome">' +
        '<div class="big">💬</div>' +
        "<h2>Bienvenue dans COSÉRI</h2>" +
        "<p>Ajoutez un contact pour commencer une conversation.</p>" +
      '</div>';
    return;
  }

  if (!c.messages.length) {
    area.innerHTML =
      '<div class="welcome">' +
        '<div class="big">👋</div>' +
        "<h2>Conversation ouverte</h2>" +
        "<p>Envoyez votre premier message à " +
          escapeHTML(c.name) + ".</p>" +
      '</div>';
    return;
  }

  area.innerHTML = c.messages.map(m =>
    '<div class="bubble ' + (m.mine ? "mine" : "theirs") + '">' +
      escapeHTML(m.text) +
      '<span class="time">' + escapeHTML(m.time) + "</span>" +
    '</div>'
  ).join("");

  area.scrollTop = area.scrollHeight;
}

function sendMessage() {
  const input = $("messageInput");
  const messageText = input.value.trim();
  const c = contacts.find(x => x.id === selected);

  if (!messageText || !c) return;

  c.messages.push({
    text: messageText,
    mine: true,
    time: new Date().toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit"
    })
  });

  input.value = "";
  saveData();
  renderMessages();
  renderContacts();
}

function deleteContact(id) {
  if (!confirm("Supprimer ce contact et toute sa conversation ?")) {
    return;
  }

  contacts = contacts.filter(c => c.id !== id);

  if (selected === id) {
    selected = null;
  }

  saveData();
  renderContacts();
  renderMessages();

  if (!selected) {
    $("chatHead").innerHTML =
      '<div class="avatar">C</div>' +
      '<div><strong>COSÉRI</strong>' +
      "<small>Votre messagerie intelligente</small></div>";

    backToContacts();
  }
}

function backToContacts() {
  document.body.classList.remove("chat-open");
}

/* PROFIL PERSONNEL */

function loadProfile() {
  try {
    const saved = localStorage.getItem(PROFILE_KEY);

    if (saved) {
      const data = JSON.parse(saved);

      userProfile = {
        name: data.name || "Mon profil",
        status: data.status || "Disponible sur COSÉRI",
        photo: data.photo || null
      };
    }
  } catch (error) {
    console.error("Erreur de chargement du profil :", error);
  }
}

function saveProfile() {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(userProfile));

    $("profileSaveStatus").textContent = "Profil sauvegardé !";
    $("profileSaveStatus").style.color = "#12c4ad";

    renderProfileButton();
  } catch (error) {
    alert("Impossible de sauvegarder. La photo est peut-être trop volumineuse.");
  }
}

function profileAvatarHTML() {
  if (userProfile.photo) {
    return '<img src="' + userProfile.photo + '" alt="Ma photo">';
  }

  return escapeHTML(
    (userProfile.name || "M").charAt(0).toUpperCase()
  );
}

function renderProfileButton() {
  const button = $("profileButton");
  if (!button) return;

  button.innerHTML =
    '<span class="profile-button-avatar">' +
      profileAvatarHTML() +
    '</span>' +
    '<span class="profile-button-name">' +
      escapeHTML(userProfile.name) +
    '</span>';
}

function createProfileInterface() {
  const header = document.querySelector("header");

  const profileStyle = document.createElement("style");

  profileStyle.textContent = `
    #profileButton, #appearanceButton, #notificationButton {
      display:flex;
      align-items:center;
      justify-content:center;
      gap:8px;
      background:#19383b;
      border:1px solid #315256;
      color:#edf7f6;
      padding:6px 10px;
      border-radius:25px;
      cursor:pointer;
      max-width:160px;
      flex-shrink:0;
    }

    .profile-button-avatar {
      width:34px;
      height:34px;
      border-radius:50%;
      background:#12b8a6;
      color:#062426;
      display:grid;
      place-items:center;
      overflow:hidden;
      font-weight:bold;
      flex-shrink:0;
    }

    .profile-button-avatar img {
      width:100%;
      height:100%;
      object-fit:cover;
    }

    .profile-button-name {
      font-size:12px;
      overflow:hidden;
      text-overflow:ellipsis;
      white-space:nowrap;
    }

    #profileOverlay, #appearanceOverlay, #notificationOverlay {
      position:fixed;
      inset:0;
      z-index:20;
      background:#000b;
      display:none;
      align-items:center;
      justify-content:center;
      padding:20px;
      overflow-y:auto;
    }

    #profileModal, #appearanceModal, #notificationModal {
      width:100%;
      max-width:420px;
      background:#102a2e;
      border:1px solid #315256;
      border-radius:18px;
      padding:24px;
      margin:auto;
      color:#edf7f6;
    }

    #profileModal h2, #appearanceModal h2,
    #notificationModal h2 {
      margin-bottom:18px;
    }

    .profile-photo-area {
      display:flex;
      align-items:center;
      gap:16px;
      margin-bottom:20px;
    }

    #profilePhotoPreview {
      width:90px;
      height:90px;
      border-radius:50%;
      background:#12b8a6;
      color:#062426;
      display:grid;
      place-items:center;
      overflow:hidden;
      font-size:30px;
      font-weight:bold;
      flex-shrink:0;
    }

    #profilePhotoPreview img {
      width:100%;
      height:100%;
      object-fit:cover;
    }

    .profile-field {
      display:block;
      margin:15px 0 7px;
      color:#a9c3c1;
      font-size:13px;
    }

    .profile-input {
      width:100%;
      padding:13px;
      background:#19363a;
      border:1px solid #315256;
      border-radius:9px;
      color:white;
      outline:none;
    }

    .profile-actions {
      display:flex;
      justify-content:flex-end;
      gap:10px;
      margin-top:22px;
    }

    #profileSaveStatus {
      font-size:12px;
      margin-top:12px;
      min-height:16px;
    }

    .theme-choice {
      width:100%;
      padding:16px;
      margin:10px 0;
      border:1px solid #315256;
      border-radius:12px;
      background:#19363a;
      color:#edf7f6;
      text-align:left;
      cursor:pointer;
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      font-size:15px;
    }

    .theme-choice.active {
      border:2px solid #12b8a6;
      background:#194b49;
    }

    .theme-description {
      color:#a9c3c1;
      font-size:12px;
      margin-top:5px;
    }

    #appearanceModal .cancel,
    #notificationModal .cancel {
      margin-top:14px;
      width:100%;
    }

    .notification-option {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      padding:16px 0;
      border-bottom:1px solid #315256;
    }

    .notification-option strong {
      display:block;
      font-size:14px;
    }

    .notification-option small {
      display:block;
      margin-top:5px;
      color:#a9c3c1;
      font-size:12px;
      line-height:1.5;
    }

    .notification-option input {
      width:22px;
      height:22px;
      accent-color:#12b8a6;
      flex-shrink:0;
    }

    #notificationStatus {
      font-size:12px;
      color:#12c4ad;
      margin-top:14px;
      line-height:1.5;
    }

    body.theme-light {
      background:#f2f6f7;
      color:#172b30;
    }

    body.theme-light header,
    body.theme-light footer {
      background:#ffffff;
      color:#172b30;
      border-color:#d8e2e5;
    }

    body.theme-light .sidebar {
      background:#f8fbfc;
      border-color:#d8e2e5;
    }

    body.theme-light .contact {
      border-color:#e2e9eb;
    }

    body.theme-light .contact:hover,
    body.theme-light .contact.active {
      background:#e5f2f1;
    }

    body.theme-light .contact-info strong,
    body.theme-light .side-title h2,
    body.theme-light .brand h1 {
      color:#172b30;
    }

    body.theme-light .contact-info small,
    body.theme-light .brand p,
    body.theme-light .empty,
    body.theme-light .welcome {
      color:#62777c;
    }

    body.theme-light .chat-head,
    body.theme-light .composer {
      background:#ffffff;
      border-color:#d8e2e5;
      color:#172b30;
    }

    body.theme-light .messages {
      background:#f2f6f7;
    }

    body.theme-light .theirs {
      background:#ffffff;
      color:#172b30;
      border:1px solid #dce6e8;
    }

    body.theme-light .mine {
      background:#c8eee8;
      color:#123c38;
    }

    body.theme-light .time {
      color:#55736f;
    }

    body.theme-light .search,
    body.theme-light .composer input {
      background:#ffffff;
      border-color:#cbd9dc;
      color:#172b30;
    }

    body.theme-light .header-icon {
      color:#172b30;
    }

    body.theme-light .modal,
    body.theme-light #profileModal,
    body.theme-light #appearanceModal,
    body.theme-light #notificationModal {
      background:#ffffff;
      border-color:#d5e1e3;
      color:#172b30;
    }

    body.theme-light .profile-field {
      color:#526a70;
    }

    body.theme-light .profile-input {
      background:#f4f8f9;
      border-color:#cbd9dc;
      color:#172b30;
    }

    body.theme-light .theme-choice {
      background:#f4f8f9;
      border-color:#cbd9dc;
      color:#172b30;
    }

    body.theme-light .theme-choice.active {
      background:#e0f4f0;
      border:2px solid #0b9d8d;
    }

    body.theme-light .theme-description {
      color:#62777c;
    }

    body.theme-light #profileButton,
    body.theme-light #appearanceButton,
    body.theme-light #notificationButton {
      background:#e7f1f2;
      border-color:#cbd9dc;
      color:#172b30;
    }

    body.theme-light .notification-option {
      border-color:#d8e2e5;
    }

    body.theme-light .notification-option small {
      color:#62777c;
    }

    @media(max-width:650px) {
      #profileButton, #appearanceButton, #notificationButton {
        padding:5px;
        max-width:115px;
        font-size:11px;
      }

      .profile-button-name {
        max-width:65px;
      }
    }
  `;

  document.head.appendChild(profileStyle);

  const notificationButton = document.createElement("button");
  notificationButton.id = "notificationButton";
  notificationButton.type = "button";
  notificationButton.textContent = "🔔 Notifications";
  notificationButton.onclick = openNotifications;
  header.appendChild(notificationButton);

  const appearanceButton = document.createElement("button");
  appearanceButton.id = "appearanceButton";
  appearanceButton.type = "button";
  appearanceButton.textContent = "☼ Thème";
  appearanceButton.onclick = openAppearance;
  header.appendChild(appearanceButton);

  const button = document.createElement("button");
  button.id = "profileButton";
  button.type = "button";
  button.onclick = openProfile;
  header.appendChild(button);

  const overlay = document.createElement("div");
  overlay.id = "profileOverlay";

  overlay.innerHTML = `
    <div id="profileModal">
      <h2>Mon profil COSÉRI</h2>

      <div class="profile-photo-area">
        <div id="profilePhotoPreview"></div>
        <div>
          <label class="profile-field" for="profilePhotoInput">
            Photo de profil
          </label>
          <input id="profilePhotoInput" type="file" accept="image/*">
        </div>
      </div>

      <label class="profile-field" for="profileName">
        Nom d'affichage
      </label>
      <input class="profile-input" id="profileName" type="text"
        maxlength="40" placeholder="Ton nom">

      <label class="profile-field" for="profileStatus">
        Mon statut
      </label>
      <input class="profile-input" id="profileStatus" type="text"
        maxlength="100" placeholder="Ex. Disponible, occupé...">

      <p id="profileSaveStatus"></p>

      <div class="profile-actions">
        <button class="cancel" type="button" onclick="closeProfile()">
          Fermer
        </button>
        <button class="add" type="button" onclick="saveProfileForm()">
          Enregistrer
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const appearanceOverlay = document.createElement("div");
  appearanceOverlay.id = "appearanceOverlay";

  appearanceOverlay.innerHTML = `
    <div id="appearanceModal">
      <h2>Apparence de COSÉRI</h2>
      <p>Choisis le thème que tu préfères.</p>

      <button class="theme-choice" id="darkThemeChoice"
        onclick="setTheme('dark')">
        <span>
          <strong>Mode sombre</strong>
          <span class="theme-description">L'interface actuelle.</span>
        </span>
        <span>🌙</span>
      </button>

      <button class="theme-choice" id="lightThemeChoice"
        onclick="setTheme('light')">
        <span>
          <strong>Mode clair</strong>
          <span class="theme-description">Une interface lumineuse.</span>
        </span>
        <span>☀️</span>
      </button>

      <button class="cancel" type="button" onclick="closeAppearance()">
        Fermer
      </button>
    </div>
  `;

  document.body.appendChild(appearanceOverlay);

  const notificationOverlay = document.createElement("div");
  notificationOverlay.id = "notificationOverlay";

  notificationOverlay.innerHTML = `
    <div id="notificationModal">
      <h2>🔔 Notifications</h2>
      <p>Personnalise les alertes de COSÉRI.</p>

      <label class="notification-option">
        <span>
          <strong>Notifications de messages</strong>
          <small>Autoriser les alertes pour les nouveaux messages.</small>
        </span>
        <input type="checkbox" id="messageNotifications">
      </label>

      <label class="notification-option">
        <span>
          <strong>Sons</strong>
          <small>Activer les sons des notifications.</small>
        </span>
        <input type="checkbox" id="soundNotifications">
      </label>

      <p id="notificationStatus"></p>

      <button class="add" type="button"
        style="width:100%;margin-top:18px"
        onclick="saveNotificationSettings()">
        Enregistrer les paramètres
      </button>

      <button class="cancel" type="button" onclick="closeNotifications()">
        Fermer
      </button>
    </div>
  `;

  document.body.appendChild(notificationOverlay);

  $("profilePhotoInput").addEventListener("change", previewProfilePhoto);

  renderProfileButton();
  renderProfilePreview();
}

function renderProfilePreview() {
  $("profilePhotoPreview").innerHTML = profileAvatarHTML();
}

function openProfile() {
  $("profileName").value = userProfile.name;
  $("profileStatus").value = userProfile.status;
  profilePhoto = userProfile.photo || null;
  $("profilePhotoInput").value = "";
  $("profileSaveStatus").textContent = "";
  renderProfilePreview();
  $("profileOverlay").style.display = "flex";
}

function closeProfile() {
  $("profileOverlay").style.display = "none";
}

function previewProfilePhoto(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Choisis un fichier image.");
    return;
  }

  const reader = new FileReader();

  reader.onload = function(e) {
    const img = new Image();

    img.onload = function() {
      const canvas = document.createElement("canvas");
      const max = 300;
      const scale = Math.min(1, max / Math.max(img.width, img.height));

      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      canvas.getContext("2d").drawImage(
        img, 0, 0, canvas.width, canvas.height
      );

      profilePhoto = canvas.toDataURL("image/jpeg", 0.75);
      renderProfilePreview();
    };

    img.src = e.target.result;
  };

  reader.readAsDataURL(file);
}

function saveProfileForm() {
  const name = $("profileName").value.trim();
  const status = $("profileStatus").value.trim();

  if (!name) {
    alert("Entre ton nom d'affichage.");
    return;
  }

  userProfile = {
    name,
    status: status || "Disponible sur COSÉRI",
    photo: profilePhoto || null
  };

  saveProfile();
  renderProfilePreview();
}

/* PARAMÈTRES D'APPARENCE */

function loadTheme() {
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    currentTheme = savedTheme === "light" ? "light" : "dark";
  } catch (error) {
    currentTheme = "dark";
  }

  applyTheme();
}

function applyTheme() {
  document.body.classList.toggle(
    "theme-light",
    currentTheme === "light"
  );

  updateThemeChoices();
}

function setTheme(theme) {
  if (theme !== "dark" && theme !== "light") return;

  currentTheme = theme;

  try {
    localStorage.setItem(THEME_KEY, currentTheme);
  } catch (error) {
    console.error("Impossible de sauvegarder le thème :", error);
  }

  applyTheme();
}

function openAppearance() {
  updateThemeChoices();
  $("appearanceOverlay").style.display = "flex";
}

function closeAppearance() {
  $("appearanceOverlay").style.display = "none";
}

function updateThemeChoices() {
  const dark = $("darkThemeChoice");
  const light = $("lightThemeChoice");

  if (!dark || !light) return;

  dark.classList.toggle("active", currentTheme === "dark");
  light.classList.toggle("active", currentTheme === "light");
}

/* PARAMÈTRES DE NOTIFICATIONS */

function loadNotificationSettings() {
  try {
    const saved = localStorage.getItem(NOTIFICATION_KEY);

    if (saved) {
      const data = JSON.parse(saved);

      notificationSettings = {
        messages: data.messages !== false,
        sound: data.sound !== false
      };
    }
  } catch (error) {
    console.error("Erreur de chargement des notifications :", error);
  }

  updateNotificationChoices();
}

function updateNotificationChoices() {
  const messages = $("messageNotifications");
  const sound = $("soundNotifications");

  if (!messages || !sound) return;

  messages.checked = notificationSettings.messages;
  sound.checked = notificationSettings.sound;
}

function openNotifications() {
  updateNotificationChoices();
  $("notificationStatus").textContent = "";
  $("notificationOverlay").style.display = "flex";
}

function closeNotifications() {
  $("notificationOverlay").style.display = "none";
}

function saveNotificationSettings() {
  notificationSettings.messages = $("messageNotifications").checked;
  notificationSettings.sound = $("soundNotifications").checked;

  try {
    localStorage.setItem(
      NOTIFICATION_KEY,
      JSON.stringify(notificationSettings)
    );

    $("notificationStatus").textContent =
      "Tes préférences de notifications ont été sauvegardées.";

  } catch (error) {
    $("notificationStatus").textContent =
      "Impossible de sauvegarder ces paramètres.";
    console.error(error);
  }
}

document.addEventListener("DOMContentLoaded", function() {
  document.querySelectorAll('input[name="personality"]').forEach(input => {
    input.addEventListener("change", updatePersonalityCount);
  });

  loadData();
  loadProfile();
  createProfileInterface();
  loadTheme();
  loadNotificationSettings();
});
