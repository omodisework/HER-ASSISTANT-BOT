
import { LiveServerMessage, FunctionCall } from '@google/genai';

/**
 * Represents a single message in the chat history.
 */
export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  audioPlayback?: string; // Base64 audio string for playback
  isFinal?: boolean; // Indicates if this is the final transcription/output for a turn
}

/**
 * Callbacks for the Gemini Live API session.
 */
export interface LiveSessionCallbacks {
  onInputTranscription: (text: string, isFinal: boolean) => void;
  onOutputTranscription: (text: string, isFinal: boolean) => void;
  onAudioOutput: (audioData: string) => Promise<void>;
  onTurnComplete: () => void;
  onFunctionCall: (functionCalls: FunctionCall[]) => void;
  onError: (error: ErrorEvent) => void;
  onClose: (event: CloseEvent) => void;
  onOpen: () => void;
}
