// Serves the public Firebase web config for Google sign-in.
// These values identify the Firebase project; they are not secrets, but
// they are kept in Vercel environment variables so the owner can wire a
// free Firebase (Spark) project without a code change. No config in env
// means the UI honestly reports that Google login setup is pending.
const FIELDS = [
  ['apiKey', ['FIREBASE_API_KEY', 'NEXT_PUBLIC_FIREBASE_API_KEY']],
  ['authDomain', ['FIREBASE_AUTH_DOMAIN', 'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN']],
  ['projectId', ['FIREBASE_PROJECT_ID', 'NEXT_PUBLIC_FIREBASE_PROJECT_ID']],
  ['appId', ['FIREBASE_APP_ID', 'NEXT_PUBLIC_FIREBASE_APP_ID']],
  ['messagingSenderId', ['FIREBASE_MESSAGING_SENDER_ID', 'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID']],
  ['storageBucket', ['FIREBASE_STORAGE_BUCKET', 'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET']]
];
const REQUIRED = ['apiKey', 'authDomain', 'projectId', 'appId'];

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.status(405).json({ configured: false, error: 'method-not-allowed' });
    return;
  }

  const config = {};
  for (const [field, envNames] of FIELDS) {
    for (const name of envNames) {
      const value = process.env[name];
      if (value && value.trim()) {
        config[field] = value.trim();
        break;
      }
    }
  }

  const missing = REQUIRED.filter(field => !config[field]);
  if (missing.length) {
    res.status(200).json({ configured: false, missing });
    return;
  }

  res.status(200).json({ configured: true, config });
}
