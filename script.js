
const STORAGE_KEY = "coseri_data_v1";

let contacts = [];
let selected = null;
let newPhoto = "";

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
    $("saveStatus").textContent =
      "Stockage plein : image trop volumineuse";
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
      'Ajoutez votre premier contact.</div>';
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
      'Supprimer' +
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
        '<h2>Bienvenue dans COSÉRI</h2>' +
        '<p>Ajoutez un contact pour commencer une conversation.</p>' +
      '</div>';
    return;
  }

  if (!c.messages.length) {
    area.innerHTML =
      '<div class="welcome">' +
        '<div class="big">👋</div>' +
        '<h2>Conversation ouverte</h2>' +
        '<p>Envoyez votre premier message à ' +
          escapeHTML(c.name) + '.</p>' +
      '</div>';
    return;
  }

  area.innerHTML = c.messages.map(m =>
    '<div class="bubble ' + (m.mine ? "mine" : "theirs") + '">' +
      escapeHTML(m.text) +
      '<span class="time">' + escapeHTML(m.time) + '</span>' +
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
      '<small>Votre messagerie intelligente</small></div>';

    backToContacts();
  }
}

function backToContacts() {
  document.body.classList.remove("chat-open");
}

document.addEventListener("DOMContentLoaded", function() {
  document.querySelectorAll('input[name="personality"]').forEach(input => {
    input.addEventListener("change", updatePersonalityCount);
  });

  loadData();
});
      
