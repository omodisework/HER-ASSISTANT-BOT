
import React, { useEffect, useRef } from 'react';
import { ChatMessage } from '../types';

interface ChatHistoryProps {
  messages: ChatMessage[];
  onPlayAudio: (base64Audio: string) => void;
}

const ChatHistory: React.FC<ChatHistoryProps> = ({ messages, onPlayAudio }) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div
            className={`max-w-[70%] p-3 rounded-lg shadow-md break-words
                       ${msg.sender === 'user'
                         ? 'bg-blue-500 text-white rounded-br-none'
                         : 'bg-gray-200 text-gray-800 rounded-bl-none'}`}
          >
            <p className="text-sm sm:text-base">{msg.text}</p>
            {msg.audioPlayback && (
              <button
                onClick={() => onPlayAudio(msg.audioPlayback!)}
                className="mt-2 text-xs sm:text-sm text-blue-200 hover:text-blue-50 flex items-center"
                title="Play audio feedback"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 mr-1">
                  <path fillRule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clipRule="evenodd" />
                </svg>
                Listen
              </button>
            )}
          </div>
        </div>
      ))}
      <div ref={messagesEndRef} />
    </div>
  );
};

export default ChatHistory;
