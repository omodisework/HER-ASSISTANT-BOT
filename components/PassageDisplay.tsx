
import React from 'react';

interface PassageDisplayProps {
  passage: string;
}

const PassageDisplay: React.FC<PassageDisplayProps> = ({ passage }) => {
  return (
    <div className="p-4 bg-blue-50 rounded-lg shadow-inner text-blue-800 text-lg sm:text-xl font-medium leading-relaxed">
      <h3 className="text-xl sm:text-2xl font-semibold mb-2 text-blue-900">Your Reading Passage:</h3>
      <p className="whitespace-pre-wrap">{passage}</p>
    </div>
  );
};

export default PassageDisplay;
