# Image questions, Malayalam/English, voice conversation

Web app (`index.html` + `features.js`):

- **Image**: tap **🖼️ Image**, choose a photo, write a question (or leave it
  empty for a default "what is in this image?" question), then Send. The image
  is resized in the browser (max 1024px) and sent only to the AI endpoint
  already configured in Settings, or the free endpoint, as an OpenAI-style
  `image_url` part. No new key or paid service is added. If the chosen
  provider/model does not accept images, its real error is shown — try a
  vision model with your own endpoint + key in Settings in that case.
  The image is kept with the chat in this browser only.
- **Language**: the **മലയാളം / English** selector next to Send switches the
  main labels, placeholder, suggestions, voice input language and spoken
  replies. Malayalam is the default. The choice is saved in this browser.
- **Voice conversation**: tap **🎙️ Voice chat**, speak, and the reply is read
  aloud, then it listens again. Tap **⏹ Voice നിർത്തൂ / Stop voice** to stop.
  Needs a browser with speech recognition (Chrome/Edge on Android works);
  otherwise a clear message is shown and typing still works. The one-shot
  **🎤 Speak** button still works as before, in the selected language.

Phone test: open the site, send a photo with a Malayalam question, switch to
English and back, then run one full voice conversation round and stop it.
