// Real Google sign-in through Firebase Authentication (free Spark plan).
// The public Firebase web config is served by /api/firebase-config from
// Vercel environment variables. Until the owner adds that config, this
// module says so honestly and never fakes a signed-in state.
const FIREBASE_VERSION = '10.14.1';
const loginButton = document.querySelector('#googleLogin');
const logoutButton = document.querySelector('#googleLogout');
const statusLabel = document.querySelector('#googleStatus');

function setStatus(text) {
  if (statusLabel) statusLabel.textContent = text;
}

function showSignedOut(message) {
  if (loginButton) {
    loginButton.hidden = false;
    loginButton.disabled = false;
  }
  if (logoutButton) logoutButton.hidden = true;
  setStatus(message || 'Not logged in with Google. AI works without login.');
}

function showSignedIn(user) {
  if (loginButton) loginButton.hidden = true;
  if (logoutButton) {
    logoutButton.hidden = false;
    logoutButton.disabled = false;
  }
  // Show the display name only; the email address is not put on screen.
  setStatus('Logged in with Google as ' + (user.displayName || 'Google user') + '.');
}

function friendlyError(error) {
  const code = error && error.code ? String(error.code) : '';
  if (code.includes('unauthorized-domain')) {
    return 'This domain is not authorized in Firebase yet. The owner must add it in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (code.includes('popup-closed') || code.includes('cancelled-popup')) {
    return 'Google sign-in was closed before finishing. Try again.';
  }
  if (code.includes('popup-blocked')) {
    return 'The browser blocked the Google sign-in popup. Allow popups for this site and try again.';
  }
  if (code.includes('network-request-failed')) {
    return 'Network error during Google sign-in. Check the connection and try again.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'Google sign-in is not enabled in Firebase yet. The owner must enable it in Firebase Console → Authentication → Sign-in method.';
  }
  return 'Google sign-in failed' + (code ? ' (' + code + ')' : '') + '. Try again.';
}

async function loadConfig() {
  const response = await fetch('/api/firebase-config', {
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) return null;
  const data = await response.json().catch(() => null);
  if (!data || data.configured !== true || !data.config) return null;
  return data.config;
}

async function initGoogleLogin() {
  if (!loginButton || !logoutButton || !statusLabel) return;
  loginButton.disabled = true;
  setStatus('Checking Google login…');

  let config = null;
  try {
    config = await loadConfig();
  } catch {
    config = null;
  }

  if (!config) {
    loginButton.hidden = false;
    loginButton.disabled = true;
    logoutButton.hidden = true;
    setStatus(
      'Google login setup is pending: the owner must add the free Firebase ' +
      'web config in Vercel (see docs/DEPLOY.md). AI and GitHub login still work.'
    );
    return;
  }

  let auth;
  let provider;
  let signInWithPopup;
  let signOut;
  try {
    const appModule = await import(
      'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-app.js'
    );
    const authModule = await import(
      'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-auth.js'
    );
    const app = appModule.initializeApp(config);
    auth = authModule.getAuth(app);
    provider = new authModule.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    signInWithPopup = authModule.signInWithPopup;
    signOut = authModule.signOut;
    authModule.onAuthStateChanged(auth, user => {
      if (user) showSignedIn(user);
      else showSignedOut();
    });
  } catch {
    loginButton.disabled = true;
    setStatus('Google login could not load. Check the connection and reload.');
    return;
  }

  loginButton.onclick = async () => {
    loginButton.disabled = true;
    setStatus('Opening Google sign-in…');
    try {
      const result = await signInWithPopup(auth, provider);
      showSignedIn(result.user);
    } catch (error) {
      showSignedOut(friendlyError(error));
    }
  };

  logoutButton.onclick = async () => {
    logoutButton.disabled = true;
    try {
      await signOut(auth);
      showSignedOut('Logged out of Google. AI works without login.');
    } catch (error) {
      logoutButton.disabled = false;
      setStatus(friendlyError(error));
    }
  };
}

initGoogleLogin();
