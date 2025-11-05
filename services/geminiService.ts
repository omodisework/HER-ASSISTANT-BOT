import { GoogleGenAI, LiveSession, Modality, Blob, FunctionCall, LiveServerMessage } from '@google/genai';
import { LiveSessionCallbacks } from '../types';
import { MODEL_NAMES, SYSTEM_INSTRUCTION_BASE } from '../constants';

// The `nextStartTime` variable acts as a cursor to track the end of the audio playback queue.
// Scheduling each new audio chunk to start at this time ensures smooth, gapless playback.
let nextStartTime = 0;
// Fix: Use standard AudioContext instead of webkitAudioContext
const outputAudioContext = new (window.AudioContext)({ sampleRate: 24000 });
const outputNode = outputAudioContext.createGain();
outputNode.connect(outputAudioContext.destination);
const audioSources = new Set<AudioBufferSourceNode>();

/**
 * Decodes a base64 string to a Uint8Array.
 * @param base64 The base64 string to decode.
 * @returns The decoded Uint8Array.
 */
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decodes raw PCM audio data into an AudioBuffer.
 * @param data The raw audio data as Uint8Array.
 * @param ctx The AudioContext.
 * @param sampleRate The sample rate of the audio.
 * @param numChannels The number of audio channels.
 * @returns A Promise that resolves with the decoded AudioBuffer.
 */
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

/**
 * Creates a Blob from a Float32Array of audio data.
 * @param data The Float32Array containing audio data.
 * @returns A Blob object with the audio data in PCM format.
 */
function createBlob(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  // Convert Uint8Array to base64 string
  let binary = '';
  const bytes = new Uint8Array(int16.buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return {
    data: btoa(binary), // Base64 encode the binary string
    mimeType: 'audio/pcm;rate=16000', // Supported audio MIME type for Live API
  };
}

class GeminiService {
  private mediaRecorder: MediaRecorder | null = null;
  private inputAudioContext: AudioContext | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private liveSessionPromise: Promise<LiveSession> | null = null;
  private aiInstance: GoogleGenAI | null = null;

  private getGeminiAI(): GoogleGenAI {
    if (!this.aiInstance) {
      if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable is not set.");
      }
      this.aiInstance = new GoogleGenAI({ apiKey: process.env.API_KEY });
    }
    return this.aiInstance;
  }

  /**
   * Connects to the Gemini Live API and starts streaming audio from the microphone.
   * @param callbacks Object containing callback functions for various LiveSession events.
   * @param systemInstruction The system instruction to provide context to the model.
   * @returns A Promise that resolves with the LiveSession object.
   */
  async connectLiveSession(callbacks: LiveSessionCallbacks, systemInstruction: string): Promise<LiveSession> {
    try {
      // Fix: Use standard AudioContext instead of webkitAudioContext
      this.inputAudioContext = new (window.AudioContext)({ sampleRate: 16000 });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      this.liveSessionPromise = this.getGeminiAI().live.connect({
        model: MODEL_NAMES.LIVE_AUDIO,
        callbacks: {
          onopen: () => {
            console.debug('Live session opened.');
            const source = this.inputAudioContext!.createMediaStreamSource(stream);
            this.scriptProcessor = this.inputAudioContext!.createScriptProcessor(4096, 1, 1);
            this.scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              this.liveSessionPromise!.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              }).catch(e => console.error("Error sending audio chunk:", e));
            };
            source.connect(this.scriptProcessor);
            this.scriptProcessor.connect(this.inputAudioContext!.destination);
            callbacks.onOpen();
          },
          onmessage: async (message: LiveServerMessage) => {
            // Process input transcription
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              callbacks.onInputTranscription(text, !!message.serverContent.turnComplete);
            }
            // Process output transcription
            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text;
              callbacks.onOutputTranscription(text, !!message.serverContent.turnComplete);
            }

            // Play audio output from the model
            const base64EncodedAudioString = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64EncodedAudioString) {
              await callbacks.onAudioOutput(base64EncodedAudioString);
            }

            // Handle turn complete
            if (message.serverContent?.turnComplete) {
              callbacks.onTurnComplete();
            }

            // Handle tool calls (function calls)
            if (message.toolCall?.functionCalls) {
              callbacks.onFunctionCall(message.toolCall.functionCalls);
            }

            // Handle interruption (stop current audio playback)
            if (message.serverContent?.interrupted) {
              for (const source of audioSources.values()) {
                source.stop();
                audioSources.delete(source);
              }
              nextStartTime = 0;
            }
          },
          onerror: (e: ErrorEvent) => {
            console.error('Live session error:', e);
            callbacks.onError(e);
            this.closeLiveSession();
          },
          onclose: (e: CloseEvent) => {
            console.debug('Live session closed:', e);
            callbacks.onClose(e);
            this.closeLiveSession();
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: systemInstruction,
          inputAudioTranscription: {}, // Enable transcription for user input audio.
          outputAudioTranscription: {}, // Enable transcription for model output audio.
        },
      });

      return this.liveSessionPromise;
    } catch (error) {
      console.error('Failed to connect to Live session:', error);
      throw error;
    }
  }

  /**
   * Plays a base64 encoded audio string using the Web Audio API.
   * @param base64Audio The base64 encoded audio string.
   */
  async playAudio(base64Audio: string): Promise<void> {
    try {
      nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
      const audioBuffer = await decodeAudioData(
        decode(base64Audio),
        outputAudioContext,
        24000,
        1,
      );
      const source = outputAudioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(outputNode);
      source.addEventListener('ended', () => {
        audioSources.delete(source);
      });

      source.start(nextStartTime);
      nextStartTime = nextStartTime + audioBuffer.duration;
      audioSources.add(source);
    } catch (error) {
      console.error('Error playing audio:', error);
    }
  }

  /**
   * Sends a tool response back to the Live API session.
   * This is typically used after executing a function called by the model.
   * @param functionId The ID of the function call.
   * @param functionName The name of the function.
   * @param result The result of the function execution.
   */
  async sendToolResponse(functionId: string, functionName: string, result: string): Promise<void> {
    if (this.liveSessionPromise) {
      const session = await this.liveSessionPromise;
      session.sendToolResponse({
        functionResponses: {
          id: functionId,
          name: functionName,
          response: { result: result },
        },
      });
    } else {
      console.warn("No active live session to send tool response.");
    }
  }

  /**
   * Closes the active Live API session and cleans up audio resources.
   */
  async closeLiveSession(): Promise<void> {
    if (this.liveSessionPromise) {
      const session = await this.liveSessionPromise;
      session.close();
      this.liveSessionPromise = null;
    }
    if (this.inputAudioContext) {
      this.inputAudioContext.close();
      this.inputAudioContext = null;
    }
    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
      this.scriptProcessor = null;
    }
    // Stop all playing audio sources
    for (const source of audioSources.values()) {
      source.stop();
      audioSources.delete(source);
    }
    nextStartTime = 0;
  }
}

export const geminiService = new GeminiService();