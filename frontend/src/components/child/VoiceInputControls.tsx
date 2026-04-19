import React from 'react';
import { Mic, Square, Send, MessageCircle } from 'lucide-react';

interface VoiceInputControlsProps {
  isRecording: boolean;
  isLoading: boolean;
  isPlaying: boolean;
  hasSession: boolean;
  textInput: string;
  onTextInputChange: (val: string) => void;
  onSendText: () => void;
  onToggleRecording: () => void;
}

export const VoiceInputControls: React.FC<VoiceInputControlsProps> = ({
  isRecording,
  isLoading,
  isPlaying,
  hasSession,
  textInput,
  onTextInputChange,
  onSendText,
  onToggleRecording,
}) => {
  return (
    <div className="bg-white border-t border-slate-200 p-6 shrink-0 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] z-20">
      {/* Audio Recorder Toggle */}
      <div className="flex justify-center mb-6">
        {!isRecording ? (
          <button
            onClick={onToggleRecording}
            disabled={isLoading || isPlaying || !hasSession}
            className="group relative flex flex-col items-center justify-center gap-3 disabled:opacity-50 disabled:pointer-events-none"
          >
            <div className="w-20 h-20 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center group-hover:scale-105 transition-all shadow-sm border-2 border-purple-200">
              <Mic size={36} strokeWidth={2.5} />
            </div>
            <span className="text-sm font-bold text-slate-500 uppercase tracking-widest">
              Nhấn để nói
            </span>
          </button>
        ) : (
          <button
            onClick={onToggleRecording}
            className="group relative flex flex-col items-center justify-center gap-3"
          >
            <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center animate-pulse shadow-md border-2 border-rose-200">
              <Square size={28} className="fill-rose-600" />
            </div>
            <span className="text-sm font-bold text-rose-600 uppercase tracking-widest">
              Đang nghe... Nhấn để dừng
            </span>
          </button>
        )}
      </div>

      {/* Text Input Fallback */}
      <div className="flex items-center gap-3 w-full max-w-2xl mx-auto">
        <div className="flex-1 relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <MessageCircle size={18} className="text-slate-400" />
          </div>
          <input
            type="text"
            value={textInput}
            onChange={(e) => onTextInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onSendText();
              }
            }}
            disabled={isLoading || isRecording || !hasSession}
            placeholder="Hoặc gõ vào đây..."
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-2xl py-3 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all shadow-sm disabled:opacity-60"
          />
        </div>
        <button
          onClick={onSendText}
          disabled={isLoading || isRecording || !textInput.trim() || !hasSession}
          className="bg-purple-600 hover:bg-purple-700 text-white p-3 rounded-2xl transition-all shadow-sm disabled:opacity-50 disabled:pointer-events-none"
        >
          <Send size={20} />
        </button>
      </div>
    </div>
  );
};
