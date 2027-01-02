const SUPABASE_URL = "https://dsyfzjjteqfbvgjlomcd.supabase.co";
const SUPABASE_KEY = "sb_publishable_ixh2MDE8LJ5g4y9NuxNxlw_fSpRvbje";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const loggedOutBox = document.getElementById("logged-out");
const loggedInBox = document.getElementById("logged-in");
const currentUserName = document.getElementById("current-user");
const authMessage = document.getElementById("auth-message");
const usernameInput = document.getElementById("auth-username");
const emailInput = document.getElementById("auth-email");
const passwordInput = document.getElementById("auth-password");

async function signUp() {
  const username = usernameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (username === "" || email === "" || password.length < 6) {
    authMessage.textContent = "Enter a username, an email, and a password of 6+ characters.";
    return;
  }
  if (!document.getElementById("auth-agree").checked) {
    authMessage.textContent = "Please agree to the rules to sign up.";
    return;
  }
  const { data, error } = await db.auth.signUp({
    email: email,
    password: password,
    options: {
      data: { username: username },
      emailRedirectTo: "https://zinash444.github.io/my-blog/"
    }
  });

  if (error) {
    authMessage.textContent = error.message.includes("Database error")
      ? "That username is taken or invalid (3 to 20 characters). Try another."
      : error.message;
  } else if (data.session) {
    authMessage.textContent = "Account created!";
  } else {
    authMessage.textContent = "Almost done! Check your email (and spam) and click the confirmation link, then log in.";
  }
}

async function logIn() {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  const { error } = await db.auth.signInWithPassword({
    email: email,
    password: password
  });

  authMessage.textContent = error 
    ? (error.message.includes("not confirmed")
        ? "Please confirm your email first. Check your inbox and spam folder."
        : error.message)
    : "";
}

async function logOut() {
  await db.auth.signOut();
}

function updateAuthUI(user) {
  if (user) {
    const name = (user.user_metadata && user.user_metadata.username) || user.email;
    currentUserName.textContent = name;
    loggedOutBox.hidden = true;
    loggedInBox.hidden = false;
    passwordInput.value = "";
  } else {
    loggedOutBox.hidden = false;
    loggedInBox.hidden = true;
  }
}

document.getElementById("signup-btn").addEventListener("click", signUp);
document.getElementById("login-btn").addEventListener("click", logIn);
document.getElementById("logout-btn").addEventListener("click", logOut);

db.auth.onAuthStateChange(function (event, session) {
  updateAuthUI(session ? session.user : null);
});
