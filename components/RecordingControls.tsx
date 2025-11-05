
import React from 'react';

interface RecordingControlsProps {
  isRecording: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  isLoading: boolean;
}

const RecordingControls: React.FC<RecordingControlsProps> = ({
  isRecording,
  onStartRecording,
  onStopRecording,
  isLoading,
}) => {
  return (
    <div className="p-4 flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-4 sticky bottom-0 bg-white shadow-lg">
      {!isRecording ? (
        <button
          onClick={onStartRecording}
          disabled={isLoading}
          className={`px-8 py-3 w-full sm:w-auto rounded-full font-bold text-white transition-all duration-300
                     ${isLoading ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700 active:bg-green-800'}`}
        >
          {isLoading ? 'Starting...' : 'Start Practice'}
        </button>
      ) : (
        <button
          onClick={onStopRecording}
          className="px-8 py-3 w-full sm:w-auto rounded-full font-bold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-all duration-300"
        >
          Stop Practice
        </button>
      )}
    </div>
  );
};

export default RecordingControls;
