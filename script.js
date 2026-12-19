const titleInput = document.getElementById("post-title");
const textInput = document.getElementById("post-text");
const button = document.getElementById("publish-btn");
const postsBox = document.getElementById("posts");

let posts = [];
let editingIndex = null;

function loadPosts() {
  try {
    const saved = localStorage.getItem("myblog-posts");
    posts = saved ? JSON.parse(saved) : [];
  } catch (error) {
    posts = [];
  }
}

function savePosts() {
  localStorage.setItem("myblog-posts", JSON.stringify(posts));
}

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function resetForm() {
  editingIndex = null;
  titleInput.value = "";
  textInput.value = "";
  button.textContent = "Publish";
}

async function sharePost(post) {
  const shareText = post.title + "\n\n" + post.text;

  if (navigator.share) {
    try {
      await navigator.share({
        title: post.title,
        text: shareText,
        url: window.location.href
      });
    } catch (error) {
      // the person closed the share menu, nothing to do
    }
    return;
  }

  const fullText = shareText + "\n\n" + window.location.href;
  try {
    await navigator.clipboard.writeText(fullText);
    alert("Copied! Now paste it anywhere you like.");
  } catch (error) {
    prompt("Copy this text:", fullText);
  }
}

function showComments(post, article) {
  const commentsBox = document.createElement("div");
  commentsBox.className = "comments";

  const label = document.createElement("h3");
  label.textContent = "Comments (" + post.comments.length + ")";
  commentsBox.appendChild(label);

  post.comments.forEach(function (comment) {
    const item = document.createElement("div");
    item.className = "comment";

    const who = document.createElement("strong");
    who.textContent = comment.name;
    item.appendChild(who);

    const when = document.createElement("small");
    when.textContent = " · " + formatDate(comment.date);
    item.appendChild(when);

    const words = document.createElement("p");
    words.textContent = comment.text;
    item.appendChild(words);

    commentsBox.appendChild(item);
  });

  const form = document.createElement("div");
  form.className = "comment-form";

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = "Your name (optional)";

  const commentInput = document.createElement("input");
  commentInput.type = "text";
  commentInput.placeholder = "Write a comment...";

  const sendBtn = document.createElement("button");
  sendBtn.textContent = "Comment";
  sendBtn.addEventListener("click", function () {
    const commentText = commentInput.value.trim();
    if (commentText === "") {
      alert("Please write a comment first.");
      return;
    }
    post.comments.push({
      name: nameInput.value.trim() || "Anonymous",
      text: commentText,
      date: new Date().toISOString()
    });
    savePosts();
    showAllPosts();
  });

  form.appendChild(nameInput);
  form.appendChild(commentInput);
  form.appendChild(sendBtn);
  commentsBox.appendChild(form);

  article.appendChild(commentsBox);
}

function showPost(post, index) {
  if (!post.comments) post.comments = [];
  if (!post.likes) post.likes = 0;

  const article = document.createElement("article");

  const heading = document.createElement("h2");
  heading.textContent = post.title;
  article.appendChild(heading);

  if (post.date) {
    const dateLine = document.createElement("small");
    dateLine.className = "post-date";
    dateLine.textContent = formatDate(post.date);
    article.appendChild(dateLine);
  }

  const paragraph = document.createElement("p");
  paragraph.textContent = post.text;
  article.appendChild(paragraph);

  const actions = document.createElement("div");
  actions.className = "post-actions";

  const likeBtn = document.createElement("button");
  likeBtn.className = post.liked ? "like-btn liked" : "like-btn";
  likeBtn.textContent = (post.liked ? "♥ Liked " : "♡ Like ") + post.likes;
  likeBtn.addEventListener("click", function () {
    if (post.liked) {
      post.liked = false;
      post.likes = post.likes - 1;
    } else {
      post.liked = true;
      post.likes = post.likes + 1;
    }
    savePosts();
    showAllPosts();
  });
  actions.appendChild(likeBtn);

  const shareBtn = document.createElement("button");
  shareBtn.className = "share-btn";
  shareBtn.textContent = "Share";
  shareBtn.addEventListener("click", function () {
    sharePost(post);
  });
  actions.appendChild(shareBtn);

  const editBtn = document.createElement("button");
  editBtn.className = "edit-btn";
  editBtn.textContent = "Edit";
  editBtn.addEventListener("click", function () {
    editingIndex = index;
    titleInput.value = post.title;
    textInput.value = post.text;
    button.textContent = "Save changes";
    titleInput.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  actions.appendChild(editBtn);

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "delete-btn";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", function () {
    if (confirm("Delete this post?")) {
      posts.splice(index, 1);
      savePosts();
      if (editingIndex !== null) {
        resetForm();
      }
      showAllPosts();
    }
  });
  actions.appendChild(deleteBtn);

  article.appendChild(actions);
  showComments(post, article);

  postsBox.appendChild(article);
}

function showAllPosts() {
  postsBox.innerHTML = "";
  posts.forEach(function (post, index) {
    showPost(post, index);
  });
}

button.addEventListener("click", function () {
  const title = titleInput.value.trim();
  const text = textInput.value.trim();

  if (title === "" || text === "") {
    alert("Please write a title and some text.");
    return;
  }

  if (editingIndex !== null) {
    posts[editingIndex].title = title;
    posts[editingIndex].text = text;
  } else {
    posts.unshift({
      title: title,
      text: text,
      date: new Date().toISOString(),
      likes: 0,
      liked: false,
      comments: []
    });
  }

  savePosts();
  showAllPosts();
  resetForm();
});

loadPosts();
showAllPosts();
