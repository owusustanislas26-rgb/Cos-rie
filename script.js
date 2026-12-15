
const STORAGE_KEY = "coseri_data_v1";
const PROFILE_KEY = "coseri_profile_v1";

let contacts = [];
let selected = null;
let newPhoto = "";
let profilePhoto = "";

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
      "</div>";
    return;
  }

  if (!c.messages.length) {
    area.innerHTML =
      '<div class="welcome">' +
        '<div class="big">👋</div>' +
        "<h2>Conversation ouverte</h2>" +
        "<p>Envoyez votre premier message à " +
          escapeHTML(c.name) + ".</p>" +
      "</div>";
    return;
  }

  area.innerHTML = c.messages.map(m =>
    '<div class="bubble ' + (m.mine ? "mine" : "theirs") + '">' +
      escapeHTML(m.text) +
      '<span class="time">' + escapeHTML(m.time) + "</span>" +
    "</div>"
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

/* =====================================
   PROFIL PERSONNEL COSÉRI
===================================== */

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
    #profileButton {
      display:flex;
      align-items:center;
      gap:8px;
      background:#19383b;
      border:1px solid #315256;
      color:#edf7f6;
      padding:6px 10px;
      border-radius:25px;
      cursor:pointer;
      max-width:160px;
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

    #profileOverlay {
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

    #profileModal {
      width:100%;
      max-width:420px;
      background:#102a2e;
      border:1px solid #315256;
      border-radius:18px;
      padding:24px;
      margin:auto;
    }

    #profileModal h2 {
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

    @media(max-width:650px) {
      #profileButton {
        padding:5px;
        max-width:115px;
      }

      .profile-button-name {
        max-width:65px;
      }
    }
  `;

  document.head.appendChild(profileStyle);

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
          <input
            id="profilePhotoInput"
            type="file"
            accept="image/*"
          >
        </div>
      </div>

      <label class="profile-field" for="profileName">
        Nom d'affichage
      </label>

      <input
        class="profile-input"
        id="profileName"
        type="text"
        maxlength="40"
        placeholder="Ton nom"
      >

      <label class="profile-field" for="profileStatus">
        Mon statut
      </label>

      <input
        class="profile-input"
        id="profileStatus"
        type="text"
        maxlength="100"
        placeholder="Ex. Disponible, occupé..."
      >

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

      const scale = Math.min(
        1,
        max / Math.max(img.width, img.height)
      );

      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      canvas.getContext("2d").drawImage(
        img,
        0,
        0,
        canvas.width,
        canvas.height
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

document.addEventListener("DOMContentLoaded", function() {
  document.querySelectorAll('input[name="personality"]').forEach(input => {
    input.addEventListener("change", updatePersonalityCount);
  });

  loadData();
  loadProfile();
  createProfileInterface();
});
    
