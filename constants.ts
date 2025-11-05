
export const READING_PASSAGES: string[] = [
  "The quick brown fox jumps over the lazy dog.",
  "In the heart of the forest, a little stream gurgled softly, winding its way around moss-covered stones.",
  "The sun, a giant fiery orb, began its descent, painting the sky with hues of orange, purple, and deep red.",
  "Every morning, before the city awakens, a baker starts kneading dough for fresh bread.",
  "The ancient library held countless stories, each book a gateway to a different time and place.",
  "To navigate the stars, ancient mariners used complex charts and observations of the night sky.",
];

export const MODEL_NAMES = {
  LIVE_AUDIO: 'gemini-2.5-flash-native-audio-preview-09-2025',
  FEEDBACK_GENERATION: 'gemini-2.5-flash',
  TTS_SPEECH: 'gemini-2.5-flash-preview-tts' // For specific TTS if needed outside live session
};

export const SYSTEM_INSTRUCTION_BASE = `You are a virtual co-teacher providing pronunciation and fluency assistance.
  When a student reads a passage, listen carefully to their pronunciation and fluency.
  After they finish speaking, provide constructive, encouraging feedback comparing their spoken text to the passage you were given.
  Highlight areas for improvement in pronunciation, suggest how to practice, and identify if they missed or added words.
  Keep your feedback concise and helpful.`;
