import { speech } from "./src/speech/engine.js";

const text =
  "Hello! This is playing directly on your Mac without keeping any audio files. so what's up with you today";

await speech.speak(text);

// const path = await speech.save(text);
// console.log("Saved:", path);