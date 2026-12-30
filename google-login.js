// Real Google sign-in through Firebase Authentication (free Spark plan).
// The public Firebase web config is served by /api/firebase-config from
// Vercel environment variables. Until the owner adds that config, this
// module says so honestly and never fakes a signed-in state.
// Status strings dynamically translate via window.FAR_I18N (Malayalam / English).
const FIREBASE_VERSION = '10.14.1';
const loginButton = document.querySelector('#googleLogin');
const logoutButton = document.querySelector('#googleLogout');
const statusLabel = document.querySelector('#googleStatus');

let currentState = { key: 'googleChecking', suffix: '' };

function t() {
  return window.FAR_I18N ? window.FAR_I18N.t() : null;
}

function renderStatus() {
  if (!statusLabel) return;
  const dict = t();
  if (dict && dict[currentState.key]) {
    statusLabel.textContent = dict[currentState.key] + (currentState.suffix || '');
  } else {
    statusLabel.textContent = currentState.suffix || '';
  }
}

function setState(key, suffix = '') {
  currentState = { key, suffix };
  renderStatus();
}

if (window.FAR_I18N) {
  window.FAR_I18N.onChange(renderStatus);
}

function showSignedOut(stateKey = 'googleSignedOut', suffix = '') {
  if (loginButton) {
    loginButton.hidden = false;
    loginButton.disabled = false;
  }
  if (logoutButton) logoutButton.hidden = true;
  setState(stateKey, suffix);
}

function showSignedIn() {
  if (loginButton) loginButton.hidden = true;
  if (logoutButton) {
    logoutButton.hidden = false;
    logoutButton.disabled = false;
  }
  // Personal details (name, email) are never put on screen.
  setState('googleSignedIn');
}

function friendlyErrorState(error) {
  const code = error && error.code ? String(error.code) : '';
  if (code.includes('unauthorized-domain')) return ['googleErrDomain', ''];
  if (code.includes('popup-closed') || code.includes('cancelled-popup')) return ['googleErrClosed', ''];
  if (code.includes('popup-blocked')) return ['googleErrBlocked', ''];
  if (code.includes('network-request-failed')) return ['googleErrNetwork', ''];
  if (code.includes('operation-not-allowed')) return ['googleErrDisabled', ''];
  return ['googleErrGeneric', (code ? ' (' + code + ')' : '') + '.'];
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
  setState('googleChecking');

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
    setState('googlePending');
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
    authModule.onAuthStateChanged(auth, (user) => {
      if (user) showSignedIn();
      else showSignedOut();
    });
  } catch {
    loginButton.disabled = true;
    setState('googleLoadFail');
    return;
  }

  loginButton.onclick = async () => {
    loginButton.disabled = true;
    setState('googleOpening');
    try {
      await signInWithPopup(auth, provider);
      showSignedIn();
    } catch (error) {
      const [key, suffix] = friendlyErrorState(error);
      showSignedOut(key, suffix);
    }
  };

  logoutButton.onclick = async () => {
    logoutButton.disabled = true;
    try {
      await signOut(auth);
      showSignedOut('googleLoggedOut');
    } catch (error) {
      logoutButton.disabled = false;
      const [key, suffix] = friendlyErrorState(error);
      setState(key, suffix);
    }
  };
}

initGoogleLogin();
