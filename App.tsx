
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { geminiService } from './services/geminiService';
import { ChatMessage, LiveSessionCallbacks } from './types';
import { READING_PASSAGES, SYSTEM_INSTRUCTION_BASE } from './constants';
import PassageDisplay from './components/PassageDisplay';
import RecordingControls from './components/RecordingControls';
import ChatHistory from './components/ChatHistory';
import Spinner from './components/Spinner';
import { FunctionCall } from '@google/genai';

function App() {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [currentPassageIndex, setCurrentPassageIndex] = useState<number>(0);
  const [currentInputTranscription, setCurrentInputTranscription] = useState<string>('');
  const [currentOutputTranscription, setCurrentOutputTranscription] = useState<string>('');
  const [conversationHistory, setConversationHistory] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const currentPassage = READING_PASSAGES[currentPassageIndex];
  const systemInstruction = `${SYSTEM_INSTRUCTION_BASE} The current reading passage for the student is: "${currentPassage}".`;

  // Callback to play audio from GeminiService
  const handleAudioOutput = useCallback(async (base64Audio: string) => {
    await geminiService.playAudio(base64Audio);
  }, []); // Empty dependency array, as geminiService.playAudio is stable

  const handleInputTranscription = useCallback((text: string, isFinal: boolean) => {
    setCurrentInputTranscription(text);
    if (isFinal) {
      console.log("User final transcription:", text);
    }
  }, []);

  const handleOutputTranscription = useCallback((text: string, isFinal: boolean) => {
    setCurrentOutputTranscription(text);
    if (isFinal) {
      console.log("Bot final transcription:", text);
    }
  }, []);

  const handleTurnComplete = useCallback(() => {
    console.log("Turn complete.");
    // Add user's complete input to history
    if (currentInputTranscription) {
      setConversationHistory((prev) => [
        ...prev,
        { id: uuidv4(), sender: 'user', text: currentInputTranscription, isFinal: true },
      ]);
    }
    // Add bot's complete output to history
    if (currentOutputTranscription) {
      setConversationHistory((prev) => [
        ...prev,
        { id: uuidv4(), sender: 'bot', text: currentOutputTranscription, isFinal: true, audioPlayback: '' }, // Audio handled by service
      ]);
    }
    setCurrentInputTranscription('');
    setCurrentOutputTranscription('');
  }, [currentInputTranscription, currentOutputTranscription]);

  const handleError = useCallback((event: ErrorEvent) => {
    console.error("Live session error:", event);
    setError(`Live session error: ${event.message}. Please try again.`);
    setIsLoading(false);
    setIsRecording(false);
  }, []);

  const handleClose = useCallback((event: CloseEvent) => {
    console.log("Live session closed:", event);
    setIsLoading(false);
    setIsRecording(false);
    // Optionally add a message to history if the close was unexpected
    if (event.code !== 1000) { // 1000 is normal closure
        setError("Conversation ended unexpectedly. Please restart.");
    }
  }, []);

  const handleOpen = useCallback(() => {
    console.log("Live session opened and ready.");
    setIsLoading(false);
    setIsRecording(true);
    setError(null);
    setConversationHistory((prev) => [
      ...prev,
      {
        id: uuidv4(),
        sender: 'bot',
        text: "I'm ready! Please read the passage aloud when you see the 'Start Practice' button turn into 'Stop Practice'.",
      },
    ]);
  }, []);

  const handleFunctionCall = useCallback((functionCalls: FunctionCall[]) => {
    console.log("Function call received:", functionCalls);
    // This app doesn't implement specific function calling, but it's here for completeness.
    // For example, if the model asked to control a light:
    // for (const fc of functionCalls) {
    //   if (fc.name === 'controlLight') {
    //     console.log(`Executing controlLight with args: ${JSON.stringify(fc.args)}`);
    //     // Simulate function execution and send a response
    //     geminiService.sendToolResponse(fc.id, fc.name, "Light control executed successfully.");
    //   }
    // }
    setConversationHistory((prev) => [
      ...prev,
      { id: uuidv4(), sender: 'bot', text: `(Model requested a function call: ${JSON.stringify(functionCalls)})` },
    ]);
  }, []);

  const liveSessionCallbacks: LiveSessionCallbacks = {
    onInputTranscription: handleInputTranscription,
    onOutputTranscription: handleOutputTranscription,
    onAudioOutput: handleAudioOutput,
    onTurnComplete: handleTurnComplete,
    onFunctionCall: handleFunctionCall,
    onError: handleError,
    onClose: handleClose,
    onOpen: handleOpen,
  };

  const startRecording = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await geminiService.connectLiveSession(liveSessionCallbacks, systemInstruction);
      // The `onOpen` callback will set isRecording to true.
    } catch (err) {
      console.error("Failed to start recording:", err);
      setError("Failed to start recording. Please check microphone permissions and try again.");
      setIsLoading(false);
      setIsRecording(false);
      geminiService.closeLiveSession(); // Ensure session is closed if connection fails
    }
  };

  const stopRecording = async () => {
    setIsLoading(true);
    setIsRecording(false);
    try {
      await geminiService.closeLiveSession();
      setConversationHistory((prev) => [
        ...prev,
        { id: uuidv4(), sender: 'bot', text: "Practice session ended. Feel free to start a new one or read the next passage!" },
      ]);
    } catch (err) {
      console.error("Failed to stop recording:", err);
      setError("An error occurred while stopping the recording.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (isRecording) {
        geminiService.closeLiveSession();
      }
    };
  }, [isRecording]);

  const goToNextPassage = () => {
    setCurrentPassageIndex((prevIndex) => (prevIndex + 1) % READING_PASSAGES.length);
    setConversationHistory([]); // Clear chat history for new passage
    setError(null);
    if (isRecording) {
      // Restart the session with the new system instruction immediately if already recording
      stopRecording().then(() => startRecording());
    }
  };

  const goToPreviousPassage = () => {
    setCurrentPassageIndex((prevIndex) =>
      prevIndex === 0 ? READING_PASSAGES.length - 1 : prevIndex - 1
    );
    setConversationHistory([]); // Clear chat history for new passage
    setError(null);
    if (isRecording) {
      stopRecording().then(() => startRecording());
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 max-w-2xl mx-auto rounded-lg shadow-xl overflow-hidden">
      <header className="p-4 bg-gradient-to-r from-blue-600 to-indigo-700 text-white shadow-md">
        <h1 className="text-3xl font-extrabold text-center">TeacherBot Assistant</h1>
        <p className="text-center text-blue-200 mt-1">Your AI-powered pronunciation coach</p>
      </header>

      <div className="flex-1 overflow-hidden p-4 flex flex-col space-y-4">
        <PassageDisplay passage={currentPassage} />

        <div className="flex justify-between items-center px-2">
          <button
            onClick={goToPreviousPassage}
            disabled={isRecording || isLoading}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">
            Passage {currentPassageIndex + 1} of {READING_PASSAGES.length}
          </span>
          <button
            onClick={goToNextPassage}
            disabled={isRecording || isLoading}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
          >
            Next
          </button>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-sm" role="alert">
            <strong className="font-bold">Error! </strong>
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        {isLoading && (
          <div className="flex items-center justify-center p-4">
            <Spinner /> <span className="ml-2 text-gray-600">Connecting to AI...</span>
          </div>
        )}

        <ChatHistory messages={conversationHistory} onPlayAudio={handleAudioOutput} />

        {(currentInputTranscription || currentOutputTranscription) && (
          <div className="p-3 bg-gray-100 border-t border-gray-200 text-sm italic text-gray-700">
            {currentInputTranscription && (
              <p>
                <span className="font-semibold">You:</span> {currentInputTranscription}
              </p>
            )}
            {currentOutputTranscription && (
              <p className="mt-1">
                <span className="font-semibold">Bot:</span> {currentOutputTranscription}
              </p>
            )}
          </div>
        )}
      </div>

      <RecordingControls
        isRecording={isRecording}
        onStartRecording={startRecording}
        onStopRecording={stopRecording}
        isLoading={isLoading}
      />
    </div>
  );
}

export default App;
