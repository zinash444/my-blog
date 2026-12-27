const titleInput = document.getElementById("post-title");
const textInput = document.getElementById("post-text");
const button = document.getElementById("publish-btn");
const postsBox = document.getElementById("posts");
const writeBox = document.getElementById("write-box");

let currentUser = null;
let posts = [];
let editingId = null;

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function authorName(row) {
  return row.profiles ? row.profiles.username : "Unknown";
}

function resetForm() {
  editingId = null;
  titleInput.value = "";
  textInput.value = "";
  button.textContent = "Publish";
}

async function loadPosts() {
  const { data, error } = await db
    .from("posts")
       .select("id, title, body, created_at, user_id, profiles!posts_user_id_fkey(username), comments(id, body, created_at, user_id, profiles!comments_user_id_fkey(username)), likes(user_id)")
    .order("created_at", { ascending: false });

  if (error) {
    postsBox.textContent = "Could not load posts: " + error.message;
    return;
  }

  posts = data;
  showAllPosts();
  highlightLinkedPost();
}

async function sharePost(post) {
  const shareText = post.title + "\n\n" + post.body;

  if (navigator.share) {
    try {
      await navigator.share({
        title: post.title,
        text: shareText,
        url: postLink(post)
      });
    } catch (error) {
      // the person closed the share menu
    }
    return;
  }

  const fullText = shareText + "\n\n" + postLink(post);
  try {
    await navigator.clipboard.writeText(fullText);
    alert("Copied! Now paste it anywhere you like.");
  } catch (error) {
    prompt("Copy this text:", fullText);
  }
}

let linkHandled = false;

function postLink(post) {
  return window.location.href.split("#")[0] + "#post-" + post.id;
}

function highlightLinkedPost() {
  if (linkHandled) return;
  const hash = window.location.hash;
  if (!hash.startsWith("#post-")) return;

  const target = document.getElementById(hash.slice(1));
  if (target) {
    linkHandled = true;
    target.classList.add("linked-post");
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

async function toggleLike(post) {
  if (!currentUser) {
    alert("Please log in to like posts.");
    return;
  }

  const alreadyLiked = post.likes.some(function (like) {
    return like.user_id === currentUser.id;
  });

  let result;
  if (alreadyLiked) {
    result = await db.from("likes").delete()
      .eq("post_id", post.id)
      .eq("user_id", currentUser.id);
  } else {
    result = await db.from("likes").insert({
      post_id: post.id,
      user_id: currentUser.id
    });
  }

  if (result.error) {
    alert("Could not update like: " + result.error.message);
    return;
  }
  loadPosts();
}

function showComments(post, article) {
  const commentsBox = document.createElement("div");
  commentsBox.className = "comments";

  const label = document.createElement("h3");
  label.textContent = "Comments (" + post.comments.length + ")";
  commentsBox.appendChild(label);

  const sorted = post.comments.slice().sort(function (a, b) {
    return new Date(a.created_at) - new Date(b.created_at);
  });

  sorted.forEach(function (comment) {
    const item = document.createElement("div");
    item.className = "comment";

    const who = document.createElement("strong");
    who.textContent = authorName(comment);
    item.appendChild(who);

    const when = document.createElement("small");
    when.textContent = " · " + formatDate(comment.created_at);
    item.appendChild(when);

    const words = document.createElement("p");
    words.textContent = comment.body;
    item.appendChild(words);

    if (currentUser && comment.user_id === currentUser.id) {
      const del = document.createElement("button");
      del.className = "delete-btn";
      del.textContent = "Delete";
      del.addEventListener("click", async function () {
        if (confirm("Delete this comment?")) {
          const { error } = await db.from("comments").delete().eq("id", comment.id);
          if (error) {
            alert("Could not delete: " + error.message);
            return;
          }
          loadPosts();
        }
      });
      item.appendChild(del);
    }

    commentsBox.appendChild(item);
  });

  if (currentUser) {
    const form = document.createElement("div");
    form.className = "comment-form";

    const commentInput = document.createElement("input");
    commentInput.type = "text";
    commentInput.placeholder = "Write a comment...";

    const sendBtn = document.createElement("button");
    sendBtn.textContent = "Comment";
    sendBtn.addEventListener("click", async function () {
      const commentText = commentInput.value.trim();
      if (commentText === "") {
        alert("Please write a comment first.");
        return;
      }
      const { error } = await db.from("comments").insert({
        post_id: post.id,
        user_id: currentUser.id,
        body: commentText
      });
      if (error) {
        alert("Could not comment: " + error.message);
        return;
      }
      loadPosts();
    });

    form.appendChild(commentInput);
    form.appendChild(sendBtn);
    commentsBox.appendChild(form);
  } else {
    const note = document.createElement("p");
    note.textContent = "Log in to comment.";
    commentsBox.appendChild(note);
  }

  article.appendChild(commentsBox);
}

function showPost(post) {
  const article = document.createElement("article");
  article.id = "post-" + post.id;

  const heading = document.createElement("h2");
  heading.textContent = post.title;
  article.appendChild(heading);

  const byline = document.createElement("small");
  byline.className = "post-date";
  byline.textContent = "by " + authorName(post) + " · " + formatDate(post.created_at);
  article.appendChild(byline);

  const paragraph = document.createElement("p");
  paragraph.textContent = post.body;
  article.appendChild(paragraph);

  const actions = document.createElement("div");
  actions.className = "post-actions";

  const liked = currentUser && post.likes.some(function (like) {
    return like.user_id === currentUser.id;
  });

  const likeBtn = document.createElement("button");
  likeBtn.className = liked ? "like-btn liked" : "like-btn";
  likeBtn.textContent = (liked ? "♥ Liked " : "♡ Like ") + post.likes.length;
  likeBtn.addEventListener("click", function () {
    toggleLike(post);
  });
  actions.appendChild(likeBtn);

  const shareBtn = document.createElement("button");
  shareBtn.className = "share-btn";
  shareBtn.textContent = "Share";
  shareBtn.addEventListener("click", function () {
    sharePost(post);
  });
  actions.appendChild(shareBtn);

  if (currentUser && post.user_id !== currentUser.id) {
    const msgBtn = document.createElement("button");
    msgBtn.className = "share-btn";
    msgBtn.textContent = "Message";
    msgBtn.addEventListener("click", function () {
      openChat(post.user_id, authorName(post));
    });
    actions.appendChild(msgBtn);
  }
  if (currentUser && post.user_id !== currentUser.id) {
    const reportBtn = document.createElement("button");
    reportBtn.className = "share-btn";
    reportBtn.textContent = "Report";
    reportBtn.addEventListener("click", async function () {
      const reason = prompt("Why are you reporting this post?");
      if (!reason || reason.trim().length < 3) return;

      const { error } = await db.from("reports").insert({
        reporter_id: currentUser.id,
        post_id: post.id,
        reason: reason.trim()
      });

      alert(error ? "Could not send report: " + error.message : "Thanks, your report was sent.");
    });
    actions.appendChild(reportBtn);
  }

  if (currentUser && post.user_id === currentUser.id) {
    const editBtn = document.createElement("button");
    editBtn.className = "edit-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", function () {
      editingId = post.id;
      titleInput.value = post.title;
      textInput.value = post.body;
      button.textContent = "Save changes";
      titleInput.focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    actions.appendChild(editBtn);

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", async function () {
      if (confirm("Delete this post?")) {
        const { error } = await db.from("posts").delete().eq("id", post.id);
        if (error) {
          alert("Could not delete: " + error.message);
          return;
        }
        if (editingId === post.id) {
          resetForm();
        }
        loadPosts();
      }
    });
    actions.appendChild(deleteBtn);
  }

  article.appendChild(actions);
  showComments(post, article);
  postsBox.appendChild(article);
}

function showAllPosts() {
  postsBox.innerHTML = "";
  if (posts.length === 0) {
    postsBox.textContent = "No posts yet. Be the first to write one!";
    return;
  }
  posts.forEach(showPost);
}

button.addEventListener("click", async function () {
  if (!currentUser) {
    alert("Please log in to write a post.");
    return;
  }

  const title = titleInput.value.trim();
  const body = textInput.value.trim();

  if (title === "" || body === "") {
    alert("Please write a title and some text.");
    return;
  }

  let result;
  if (editingId !== null) {
    result = await db.from("posts")
      .update({ title: title, body: body })
      .eq("id", editingId);
  } else {
    result = await db.from("posts").insert({
      title: title,
      body: body,
      user_id: currentUser.id
    });
  }

  if (result.error) {
    alert("Could not save: " + result.error.message);
    return;
  }

  resetForm();
  loadPosts();
});

db.auth.onAuthStateChange(function (event, session) {
  currentUser = session ? session.user : null;
  writeBox.hidden = !currentUser;
  loadPosts();
});
