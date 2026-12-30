# Image questions, Malayalam/English, voice conversation

Web app (`index.html` + `styles.css` + `i18n.js` + `features.js` + `google-login.js`):

- **Image**: tap **Image** (or paste from clipboard / drag-and-drop onto the window),
  choose a photo, write a question (or leave it empty for a default "what is in this
  image?" question), then Send. The image is resized in the browser (max 1024px) and
  sent only to the AI endpoint already configured in Settings, or the free endpoint,
  as an OpenAI-style `image_url` part. Click any sent image to inspect it in the
  lightbox preview. No new key or paid service is added. If the chosen provider/model
  does not accept images, its real error is shown — try a vision model with your own
  endpoint + key in Settings in that case. The image is kept with the chat in this
  browser only.
- **Language**: full **മലയാളം / English** switching is available in three synchronized
  places: the top header quick-switch pill, the selector next to Send, and the bilingual
  cards inside Settings. Switching translates every UI label, placeholder, model label,
  empty state, Settings section, Google/GitHub login message, voice input/output
  language, and optional AI reply-language instruction. Malayalam is the default and
  the choice is saved in this browser.
- **Voice conversation**: tap **Voice chat**, speak, and the reply is read aloud (using
  an installed `ml-IN` / `en-IN` voice when available), then it listens again. A live
  banner above the composer shows the current state with a quick Stop button. Needs a
  browser with speech recognition (Chrome/Edge on Android works); otherwise a clear
  message is shown and typing still works. The one-shot **Speak** button follows the
  selected language as well.

Phone test: open the site, send a photo with a Malayalam question, switch to English
and back from the header and Settings, inspect Settings for zero horizontal overflow,
then run one full voice conversation round and stop it.
