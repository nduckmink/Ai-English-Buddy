import React from 'react';

interface MochiCharacterProps {
  isPlaying: boolean;
  isRecording: boolean;
}

export const MochiCharacter: React.FC<MochiCharacterProps> = ({ isPlaying, isRecording }) => {
  return (
    <div 
      className={`w-64 h-48 md:w-80 md:h-60 bg-[#F692B2] shadow-[0_20px_50px_rgba(0,0,0,0.1)] flex flex-col items-center justify-center border-[5px] border-[#3D1A25] transition-transform duration-500 ${isPlaying ? 'scale-105' : ''} ${isRecording ? 'animate-pulse ring-8 ring-purple-500/20' : ''}`}
      style={{ borderRadius: '50% 50% 45% 45% / 55% 55% 45% 45%' }}
    >
        {/* Eyes & Cheeks */}
        <div className="flex gap-16 md:gap-24 mb-2 mt-8 md:mt-10">
          {/* Left Eye & Cheek */}
          <div className="relative">
              <div className="w-6 h-6 md:w-8 md:h-8 bg-[#3D1A25] rounded-full"></div>
              <div className="absolute -bottom-2 -left-2 md:-bottom-3 md:-left-2 w-6 h-2.5 md:w-8 md:h-3.5 bg-[#FBC5D5] rounded-full"></div>
          </div>
          
          {/* Right Eye & Cheek */}
          <div className="relative">
              <div className="w-6 h-6 md:w-8 md:h-8 bg-[#3D1A25] rounded-full"></div>
              <div className="absolute -bottom-2 -right-2 md:-bottom-3 md:-right-2 w-6 h-2.5 md:w-8 md:h-3.5 bg-[#FBC5D5] rounded-full"></div>
          </div>
        </div>
        
        {/* Mouth */}
        <div className="mt-2 md:mt-3 transition-all duration-150">
          {isPlaying ? (
            <div className="w-8 h-10 md:w-10 md:h-12 bg-[#3D1A25] rounded-[50%_50%_40%_40%] animate-pulse"></div>
          ) : (
            <svg width="48" height="20" viewBox="0 0 48 20" fill="none" stroke="#3D1A25" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" className="scale-75 md:scale-100">
              <path d="M 4 4 Q 12 20 24 10 Q 36 20 44 4" />
            </svg>
          )}
        </div>
    </div>
  );
};
