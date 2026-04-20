/**
 * MochiSession — Voice session via BE WebSocket proxy
 * FE only handles: audio I/O + display. No tool knowledge.
 */
'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Bot, Star, PartyPopper } from 'lucide-react';
import { useAudioPlayer, useAudioRecorder } from '@/hooks/useVoice';
import { MochiCharacter } from './MochiCharacter';
import { VoiceInputControls } from './VoiceInputControls';

interface MochiSessionProps {
  userId: string;
  curriculumId: string;
  curriculumTitle: string;
  onSessionEnd: () => void;
}

export function MochiSession({ userId, curriculumId, curriculumTitle, onSessionEnd }: MochiSessionProps) {
  const [nodeTitle, setNodeTitle] = useState(curriculumTitle);
  const [progress, setProgress] = useState({ mastered: 0, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [wsError, setWsError] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [aiText, setAiText] = useState('');
  const [childText, setChildText] = useState('');
  const [textInput, setTextInput] = useState('');
  const isNewTurnRef = useRef(true);
  const wsRef = useRef<WebSocket | null>(null);
  const recognitionRef = useRef<any>(null);

  const { playPCM, stopAudio, isPlaying } = useAudioPlayer();
  const { startRecording, stopRecording, isRecording } = useAudioRecorder();

  // Init Speech Recognition (for caption display)
  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'vi-VN';
      
      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        if (interimTranscript || finalTranscript) {
           setChildText(finalTranscript + interimTranscript);
        }
      };
      recognitionRef.current = recognition;
    }
  }, []);

  // Connect to BE WebSocket proxy
  useEffect(() => {
    let mounted = true;
    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/^http/, 'ws');
    const ws = new WebSocket(`${apiUrl}/api/live-session?curriculumId=${curriculumId}&userId=${userId}`);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mounted) return;
      console.log('Connected to Mochi BE proxy');
      setIsLoading(false);
      setWsError(null);
    };

    ws.onmessage = (evt) => {
      if (!mounted) return;
      try {
        const msg = JSON.parse(evt.data);

        switch (msg.type) {
          case 'audio':
            playPCM(msg.data);
            break;

          case 'transcript':
            if (isNewTurnRef.current) {
              isNewTurnRef.current = false;
              setAiText(msg.text);
            } else {
              setAiText(prev => prev + msg.text);
            }
            break;

          case 'turn_complete':
            isNewTurnRef.current = true;
            break;

          case 'interrupted':
            stopAudio();
            isNewTurnRef.current = true;
            break;

          case 'lesson_update':
            if (msg.nodeId) {
              setNodeTitle(msg.moduleName ? `${msg.moduleName} - ${msg.title}` : msg.title);
            }
            if (msg.progress) {
              setProgress(msg.progress);
            }
            break;

          case 'celebration':
            setShowCelebration(true);
            setTimeout(() => setShowCelebration(false), 2500);
            break;

          case 'progress_update':
            if (msg.progress) setProgress(msg.progress);
            break;

          case 'error':
            console.error('Session error:', msg.message);
            break;
        }
      } catch {}
    };

    ws.onerror = () => {
      if (!mounted) return;
      console.error('WS connection failed');
      setWsError('Không thể kết nối tới server.');
      setIsLoading(false);
    };
    ws.onclose = (evt) => {
      if (!mounted) return;
      // 1000=normal, 1005=no status, 1006=abnormal (StrictMode cleanup)
      if (evt.code !== 1000 && evt.code !== 1005 && evt.code !== 1006) {
        setWsError('Mất kết nối. Thử lại sau.');
      }
    };

    return () => {
      mounted = false;
      ws.close();
      wsRef.current = null;
    };
  }, [userId, curriculumId, playPCM, stopAudio]);

  // Toggle recording — send audio to BE
  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording();
      recognitionRef.current?.stop();
    } else {
      setChildText('');
      recognitionRef.current?.start();
      startRecording((base64PCM) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'audio', data: base64PCM }));
        }
      });
    }
  }, [isRecording, startRecording, stopRecording]);

  // Send text message
  const sendTextMessage = useCallback((text: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !text) return;
    setChildText(text);
    setTextInput('');
    wsRef.current.send(JSON.stringify({ type: 'text', text }));
  }, []);

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden relative">
      {/* Celebration overlay */}
      {showCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm transition-all">
          <div className="bg-white p-10 rounded-3xl shadow-2xl animate-bounce-in text-center max-w-sm mx-4 border-4 border-yellow-100">
            <div className="flex justify-center mb-6">
              <div className="w-24 h-24 bg-yellow-100 text-yellow-500 rounded-full flex items-center justify-center">
                <Star size={56} className="fill-yellow-500" />
              </div>
            </div>
            <h2 className="text-3xl font-extrabold text-purple-600 mb-2">TUYỆT VỜI!</h2>
            <p className="text-slate-500 font-medium text-lg">Bé làm rất tốt!</p>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="px-6 py-4 flex items-center justify-between z-10 shrink-0 bg-white border-b border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 text-purple-600 rounded-lg">
            <Bot size={24} />
          </div>
          <span className="font-bold text-slate-800 text-lg tracking-wide">{nodeTitle || 'Mochi'}</span>
        </div>
        <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
          {Array.from({ length: progress.total || 0 }, (_, i) => (
            <Star
              key={i}
              size={18}
              className={`${
                i < progress.mastered 
                  ? 'text-yellow-400 fill-yellow-400 drop-shadow-sm' 
                  : i === progress.mastered 
                    ? 'text-purple-400 fill-purple-100 animate-pulse' 
                    : 'text-slate-200'
              }`}
            />
          ))}
        </div>
      </header>

      {/* Main Character Area */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
         <div className="relative flex flex-col md:flex-row items-center justify-center w-full max-w-5xl gap-6 md:gap-12">
            {/* Mochi Character */}
            <div className="shrink-0 relative z-20 my-8 md:my-0 flex justify-center md:justify-end flex-1">
               <MochiCharacter isPlaying={isPlaying} isRecording={isRecording} />
            </div>

            {/* AI Speech Bubble */}
            <div className="flex-1 flex justify-center md:justify-start w-full md:w-auto min-w-[280px]">
               <div className="bg-white py-5 px-6 md:py-6 md:px-8 rounded-3xl shadow-lg relative z-10 w-full max-w-sm border-[4px] border-[#3D1A25]">
                  <p className="text-[#3D1A25] font-extrabold text-xl md:text-2xl leading-relaxed">
                    {wsError ? wsError : isLoading ? 'Đang kết nối...' : aiText || "..."}
                  </p>
                  <div className="hidden md:block absolute top-1/2 -left-3.5 -mt-3 w-6 h-6 bg-white rotate-45 transform origin-center border-b-[4px] border-l-[4px] border-[#3D1A25]"></div>
                  <div className="md:hidden absolute -top-3.5 left-1/2 -ml-3 w-6 h-6 bg-white rotate-45 transform origin-center border-t-[4px] border-l-[4px] border-[#3D1A25]"></div>
               </div>
            </div>
         </div>
      </div>

      {/* Input Area */}
      {!isComplete && (
        <VoiceInputControls 
          isRecording={isRecording}
          isLoading={isLoading}
          isPlaying={isPlaying}
          hasSession={!isLoading}
          textInput={textInput}
          onTextInputChange={setTextInput}
          onSendText={() => sendTextMessage(textInput)}
          onToggleRecording={toggleRecording}
        />
      )}
      
      {isComplete && (
        <div className="bg-white border-t border-slate-200 p-8 shrink-0 text-center">
          <button 
            onClick={onSessionEnd}
            className="bg-purple-600 text-white font-extrabold text-lg py-3 px-8 rounded-xl shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            Quay về trang chủ
          </button>
        </div>
      )}
    </div>
  );
}
