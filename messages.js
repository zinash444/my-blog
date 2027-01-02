const messagesBox = document.getElementById("messages-box");
const inboxView = document.getElementById("inbox-view");
const inboxList = document.getElementById("inbox-list");
const chatView = document.getElementById("chat-view");
const chatTitle = document.getElementById("chat-title");
const chatLog = document.getElementById("chat-log");
const chatInput = document.getElementById("chat-input");
const chatSend = document.getElementById("chat-send");
const chatBack = document.getElementById("chat-back");
const chatBlock = document.getElementById("chat-block");
const blockedList = document.getElementById("blocked-list");

let me = null;
let chatWith = null;
let channel = null;

function timeText(isoString) {
  return new Date(isoString).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

async function loadInbox() {
  const { data, error } = await db
    .from("messages")
    .select("id, sender_id, receiver_id, body, read, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    inboxList.textContent = "Could not load messages: " + error.message;
    return;
  }

  const convos = {};
  data.forEach(function (m) {
    const otherId = m.sender_id === me.id ? m.receiver_id : m.sender_id;
    if (!convos[otherId]) {
      convos[otherId] = { last: m, unread: 0 };
    }
    if (m.receiver_id === me.id && !m.read) {
      convos[otherId].unread += 1;
    }
  });

  const ids = Object.keys(convos);
  inboxList.innerHTML = "";

  if (ids.length === 0) {
    inboxList.textContent = "No conversations yet. Click Message on someone's post to start one.";
    return;
  }

  const { data: people } = await db
    .from("profiles")
    .select("id, username")
    .in("id", ids);

  const names = {};
  (people || []).forEach(function (p) {
    names[p.id] = p.username;
  });

  ids.forEach(function (id) {
    const convo = convos[id];
    const name = names[id] || "Unknown";

    const row = document.createElement("button");
    row.className = "convo";

    const title = document.createElement("strong");
    title.textContent = name;
    row.appendChild(title);

    if (convo.unread > 0) {
      const badge = document.createElement("span");
      badge.className = "unread-badge";
      badge.textContent = convo.unread + " new";
      row.appendChild(badge);
    }

    const preview = document.createElement("small");
    preview.textContent =
      (convo.last.sender_id === me.id ? "↪ " : "") + convo.last.body.slice(0, 60);
    row.appendChild(preview);

    row.addEventListener("click", function () {
      openChat(id, name);
    });

    inboxList.appendChild(row);
  });
}

async function loadChat() {
  if (!chatWith) return;

  const a = me.id;
  const b = chatWith.id;

  const { data, error } = await db
    .from("messages")
    .select("id, sender_id, receiver_id, body, created_at")
    .or("and(sender_id.eq." + a + ",receiver_id.eq." + b + "),and(sender_id.eq." + b + ",receiver_id.eq." + a + ")")
    .order("created_at", { ascending: true })
    .limit(500);

  if (error) {
    chatLog.textContent = "Could not load chat: " + error.message;
    return;
  }

  chatLog.innerHTML = "";

  if (data.length === 0) {
    chatLog.textContent = "No messages yet. Say hello!";
  }

  data.forEach(function (m) {
    const bubble = document.createElement("div");
    bubble.className = m.sender_id === me.id ? "bubble mine" : "bubble theirs";

    const text = document.createElement("span");
    text.textContent = m.body;
    bubble.appendChild(text);

    const time = document.createElement("small");
    time.textContent = timeText(m.created_at);
    bubble.appendChild(time);

    chatLog.appendChild(bubble);
  });

  chatLog.scrollTop = chatLog.scrollHeight;

  await db
    .from("messages")
    .update({ read: true })
    .eq("receiver_id", a)
    .eq("sender_id", b)
    .eq("read", false);
}

async function sendMessage() {
  const text = chatInput.value.trim();
  if (!chatWith || text === "") return;

  chatSend.disabled = true;
  const { error } = await db.from("messages").insert({
    sender_id: me.id,
    receiver_id: chatWith.id,
    body: text
  });
  chatSend.disabled = false;

  if (error) {
    alert(
      error.message.includes("row-level security")
        ? "You can't send messages to this person."
        : "Could not send: " + error.message
    );
    return;
  }

  chatInput.value = "";
  loadChat();
}

async function loadBlocked() {
  blockedList.innerHTML = "";

  const { data, error } = await db
    .from("blocks")
    .select("blocked_id")
    .order("created_at", { ascending: false });

  if (error || !data || data.length === 0) return;

  const ids = data.map(function (b) {
    return b.blocked_id;
  });

  const { data: people } = await db
    .from("profiles")
    .select("id, username")
    .in("id", ids);

  const heading = document.createElement("h3");
  heading.textContent = "Blocked users";
  blockedList.appendChild(heading);

  (people || []).forEach(function (p) {
    const row = document.createElement("div");
    row.className = "blocked-row";

    const name = document.createElement("span");
    name.textContent = p.username;
    row.appendChild(name);

    const unblock = document.createElement("button");
    unblock.textContent = "Unblock";
    unblock.addEventListener("click", async function () {
      const { error: delError } = await db
        .from("blocks")
        .delete()
        .eq("blocker_id", me.id)
        .eq("blocked_id", p.id);

      if (delError) {
        alert("Could not unblock: " + delError.message);
        return;
      }
      loadBlocked();
      loadInbox();
    });
    row.appendChild(unblock);

    blockedList.appendChild(row);
  });
}

function showInbox() {
  chatWith = null;
  chatView.hidden = true;
  inboxView.hidden = false;
  loadInbox();
  loadBlocked();
}

function openChat(userId, username) {
  if (!me) {
    alert("Please log in to send messages.");
    return;
  }
  if (userId === me.id) return;

  chatWith = { id: userId, name: username };
  chatTitle.textContent = username;
  inboxView.hidden = true;
  chatView.hidden = false;
  chatLog.textContent = "Loading...";
  loadChat();
  messagesBox.scrollIntoView({ behavior: "smooth", block: "start" });
  chatInput.focus();
}

function stopRealtime() {
  if (channel) {
    db.removeChannel(channel);
    channel = null;
  }
}

function startRealtime() {
  stopRealtime();
  channel = db
    .channel("my-messages")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages" },
      function (payload) {
        const m = payload.new;
        if (m.sender_id !== me.id && m.receiver_id !== me.id) return;

        const inThisChat =
          chatWith && (m.sender_id === chatWith.id || m.receiver_id === chatWith.id);

        if (inThisChat) {
          loadChat();
        } else if (!chatWith) {
          loadInbox();
        }
      }
    )
    .subscribe();
}
chatBlock.addEventListener("click", async function () {
  if (!chatWith) return;

  const ok = confirm(
    "Block " + chatWith.name + "? You won't see each other's messages. You can unblock them later."
  );
  if (!ok) return;

  const { error } = await db.from("blocks").insert({
    blocker_id: me.id,
    blocked_id: chatWith.id
  });

  if (error) {
    alert("Could not block: " + error.message);
    return;
  }

  showInbox();
});
chatSend.addEventListener("click", sendMessage);
chatBack.addEventListener("click", showInbox);
chatInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    sendMessage();
  }
});

db.auth.onAuthStateChange(function (event, session) {
  const user = session ? session.user : null;
  const sameUser = (user && me && user.id === me.id) || (!user && !me);

  me = user;
  messagesBox.hidden = !me;
  if (sameUser) return;

  setTimeout(function () {
    if (me) {
      showInbox();
      startRealtime();
    } else {
      stopRealtime();
      chatWith = null;
      inboxList.innerHTML = "";
      chatLog.innerHTML = "";
    }
  }, 0);
});
