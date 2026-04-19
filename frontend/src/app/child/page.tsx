'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { getChildCurricula, type AppUser, type ChildCurriculum } from '@/lib/api';
import { useAudioPlayer, useAudioRecorder } from '@/hooks/useVoice';
import { TopNav } from '@/components/layout/TopNav';
import { Bot, Star, PartyPopper } from 'lucide-react';
import { GoogleGenAI, Modality } from '@google/genai';
import { MochiCharacter } from '@/components/child/MochiCharacter';
import { CurriculumList } from '@/components/child/CurriculumList';
import { VoiceInputControls } from '@/components/child/VoiceInputControls';

export default function ChildPage() {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [curricula, setCurricula] = useState<ChildCurriculum[]>([]);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [nodeTitle, setNodeTitle] = useState('');
  const [progress, setProgress] = useState({ mastered: 0, total: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [loadingCurrId, setLoadingCurrId] = useState<string | null>(null);
  const [loadingCurricula, setLoadingCurricula] = useState(true);
  const [showCelebration, setShowCelebration] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [textInput, setTextInput] = useState('');

  const [liveSession, setLiveSession] = useState<any>(null);
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(null);

  // New UI States
  const [aiText, setAiText] = useState('');
  const [childText, setChildText] = useState('');
  const isNewTurnRef = useRef(true);
  const currentNodeIdRef = useRef<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const { playPCM, stopAudio, isPlaying } = useAudioPlayer();
  const { startRecording, stopRecording, isRecording } = useAudioRecorder();

  // Load user
  useEffect(() => {
    const stored = localStorage.getItem('mochi_user');
    if (!stored) { router.push('/'); return; }
    const parsed: AppUser = JSON.parse(stored);
    if (parsed.role !== 'child') { router.push('/'); return; }
    setUser(parsed);

    getChildCurricula(parsed.id)
      .then((data) => setCurricula(data.curricula))
      .catch(console.error)
      .finally(() => setLoadingCurricula(false));
  }, [router]);

  // Init Speech Recognition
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

  // Start session — bé chọn giáo trình, BE tự chọn bài tiếp theo
  const initSession = useCallback(async (curriculumId: string) => {
    if (!user) return;
    setLoadingCurrId(curriculumId);
    setIsLoading(true);

    try {
      // 1. Get Ephemeral Token (BE auto-picks the next node)
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${apiUrl}/api/live-token?curriculumId=${curriculumId}&userId=${user.id}`);
      if (!res.ok) throw new Error('Failed to get live token');
      const data = await res.json();
      
      if (data.completed) {
        setStatus('lesson_complete');
        setShowCelebration(true);
        setIsLoading(false);
        setLoadingCurrId(null);
        return;
      }

      setSessionId(`${user.id}-${curriculumId}`);
      setNodeTitle(data.curriculumTitle || 'Loading...');
      currentNodeIdRef.current = null; // AI will set via get_lesson_content
      setAiText('');
      setChildText('');
      isNewTurnRef.current = true;

      // 2. Connect to Live API
      const ai = new GoogleGenAI({ 
        apiKey: data.token,
        httpOptions: { apiVersion: 'v1alpha' }
      });
      const session = await ai.live.connect({
        model: 'gemini-3.1-flash-live-preview',
        config: {
          responseModalities: [Modality.AUDIO],
        },
        callbacks: {
          onopen: () => {
            console.log('Connected to Gemini Live!');
            setIsLoading(false);
            setLoadingCurrId(null);
          },
          onmessage: async (msg: any) => {
             if (msg.serverContent) {
                let textDelta = '';
                
                // Handle Audio playback & Text Stream
                if (msg.serverContent.modelTurn?.parts) {
                   for (const part of msg.serverContent.modelTurn.parts) {
                      if (part.inlineData && part.inlineData.data) {
                         playPCM(part.inlineData.data);
                      }
                      if (part.text) {
                         textDelta += part.text;
                      }
                   }
                }
                
                // Fallback to outputTranscription if text wasn't in modelTurn
                if (!textDelta && msg.serverContent.outputTranscription?.text) {
                   textDelta += msg.serverContent.outputTranscription.text;
                }

                if (textDelta) {
                   setAiText(prev => {
                      if (isNewTurnRef.current) {
                         isNewTurnRef.current = false;
                         return textDelta;
                      }
                      return prev + textDelta;
                   });
                }
                
                if (msg.serverContent.turnComplete) {
                   isNewTurnRef.current = true;
                }

                // Handle Interruption
                if (msg.serverContent.interrupted) {
                   stopAudio();
                   isNewTurnRef.current = true;
                }
             }

             // Handle Tools — 9 Agent Tools
             if (msg.toolCall) {
                const functionResponses: any[] = [];
                const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

                for (const fc of msg.toolCall.functionCalls) {
                   try {
                     let result: any = { status: 'ok' };

                     switch (fc.name) {
                       case 'recall_memory': {
                         const res = await fetch(`${apiUrl}/api/agent/recall-memory`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ childId: user.id, curriculumId }),
                         });
                         result = await res.json();
                         break;
                       }
                       case 'update_child_profile': {
                         await fetch(`${apiUrl}/api/agent/update-child-profile`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ childId: user.id, ...fc.args }),
                         });
                         break;
                       }
                       case 'save_session_summary': {
                         await fetch(`${apiUrl}/api/agent/save-session-summary`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ childId: user.id, curriculumId, ...fc.args }),
                         });
                         break;
                       }
                       case 'get_lesson_content': {
                         const res = await fetch(`${apiUrl}/api/agent/get-lesson-content`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ childId: user.id, curriculumId, ...fc.args }),
                         });
                         result = await res.json();
                         if (result.title) setNodeTitle(result.moduleName ? `${result.moduleName} - ${result.title}` : result.title);
                         break;
                       }
                       case 'get_curriculum_map': {
                         const res = await fetch(`${apiUrl}/api/agent/get-curriculum-map`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ curriculumId, childId: user.id }),
                         });
                         result = await res.json();
                         break;
                       }
                       case 'navigate_to_lesson': {
                         const res = await fetch(`${apiUrl}/api/agent/navigate-to-lesson`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ childId: user.id, curriculumId, ...fc.args }),
                         });
                         result = await res.json();
                         if (result.title) {
                           setNodeTitle(result.moduleName ? `${result.moduleName} - ${result.title}` : result.title);
                           setShowCelebration(true);
                           setTimeout(() => setShowCelebration(false), 2500);
                         }
                         break;
                       }
                       case 'search_curriculum': {
                         const res = await fetch(`${apiUrl}/api/agent/search-curriculum`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ curriculumId, childId: user.id, ...fc.args }),
                         });
                         result = await res.json();
                         break;
                       }
                       case 'mark_node_mastered': {
                         const res = await fetch(`${apiUrl}/api/progress/mark-mastered`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ nodeId: currentNodeIdRef.current, userId: user.id, notes: fc.args?.notes || '' }),
                         });
                         result = await res.json();
                         break;
                       }
                       case 'update_ai_notes': {
                         await fetch(`${apiUrl}/api/progress/update-notes`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ nodeId: currentNodeIdRef.current, userId: user.id, notes: fc.args?.notes || '' }),
                         });
                         break;
                       }
                       case 'report_struggle': {
                         await fetch(`${apiUrl}/api/progress/report-struggle`, {
                           method: 'POST',
                           headers: { 'Content-Type': 'application/json' },
                           body: JSON.stringify({ nodeId: currentNodeIdRef.current, userId: user.id, ...fc.args }),
                         });
                         break;
                       }
                     }

                     functionResponses.push({ id: fc.id, name: fc.name, response: result });
                   } catch (e) {
                     console.error(`Tool ${fc.name} error:`, e);
                     functionResponses.push({ id: fc.id, name: fc.name, response: { error: 'failed' } });
                   }
                }
                
                if (session && functionResponses.length > 0) {
                   session.sendToolResponse({ functionResponses });
                }
             }
          },
          onerror: (e) => console.error('Live API Error:', e),
          onclose: (e) => console.log('Live API Closed', e.reason),
        }
      });
      
      setLiveSession(session);
      
    } catch (err) {
      console.error(err);
      setIsLoading(false);
      setLoadingCurrId(null);
    }
  }, [user, playPCM, stopAudio]);

  // Handle Voice Toggle
  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording();
      recognitionRef.current?.stop();
    } else {
      setChildText(''); // clear previous STT
      recognitionRef.current?.start();
      startRecording((base64PCM) => {
         if (liveSession) {
            liveSession.sendRealtimeInput({
               audio: { data: base64PCM, mimeType: 'audio/pcm;rate=16000' }
            });
         }
      });
    }
  }, [isRecording, liveSession, startRecording, stopRecording]);

  // Send Text message
  const sendTextMessage = useCallback((text: string) => {
    if (!liveSession || !text) return;
    setChildText(text);
    setTextInput('');
    liveSession.sendRealtimeInput({ text });
  }, [liveSession]);

  const mochiState = isLoading ? 'thinking' : isPlaying ? 'speaking' : isRecording ? 'listening' : 'idle';

  // ---- Select Curriculum ----
  if (!sessionId) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <TopNav 
          title="Mochi AI Tutor" 
          userName={user?.name}
          onLogout={() => { localStorage.removeItem('mochi_user'); router.push('/'); }} 
        />
        
        <main className="flex-1 flex flex-col items-center justify-center p-8 text-slate-800">
          <div className="text-center mb-10 animate-slide-up">
            <div className="flex justify-center mb-6">
              <div className="w-24 h-24 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center shadow-inner animate-float">
                <Bot size={56} strokeWidth={1.5} />
              </div>
            </div>
            <h1 className="text-4xl font-extrabold text-slate-800 mb-2">
              Chào bé <span className="text-purple-600">{user?.name}</span>!
            </h1>
            <p className="text-lg text-slate-500">Chọn bài học hôm nay để bắt đầu chơi với Mochi nhé.</p>
          </div>

          <CurriculumList 
            curricula={curricula}
            loadingCurricula={loadingCurricula}
            loadingCurrId={loadingCurrId}
            onSelect={initSession}
          />
        </main>
      </div>
    );
  }

  // ---- Interaction Interface ----
  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden relative">
      {/* Celebration overlay */}
      {showCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm transition-all">
          <div className="bg-white p-10 rounded-3xl shadow-2xl animate-bounce-in text-center max-w-sm mx-4 border-4 border-yellow-100">
            <div className="flex justify-center mb-6">
              <div className="w-24 h-24 bg-yellow-100 text-yellow-500 rounded-full flex items-center justify-center">
                {status === 'lesson_complete' ? <PartyPopper size={56} /> : <Star size={56} className="fill-yellow-500" />}
              </div>
            </div>
            <h2 className="text-3xl font-extrabold text-purple-600 mb-2">
              {status === 'lesson_complete' ? 'HOÀN THÀNH!' : 'TUYỆT VỜI!'}
            </h2>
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
            
            {/* Mochi Character (Left) */}
            <div className="shrink-0 relative z-20 my-8 md:my-0 flex justify-center md:justify-end flex-1">
               <MochiCharacter isPlaying={isPlaying} isRecording={isRecording} />
            </div>

            {/* AI Speech Bubble (Right) */}
            <div className="flex-1 flex justify-center md:justify-start w-full md:w-auto min-w-[280px]">
               <div className="bg-white py-5 px-6 md:py-6 md:px-8 rounded-3xl shadow-lg relative z-10 w-full max-w-sm border-[4px] border-[#3D1A25]">
                  <p className="text-[#3D1A25] font-extrabold text-xl md:text-2xl leading-relaxed">
                    {aiText || "..."}
                  </p>
                  {/* Tail pointing left */}
                  <div className="hidden md:block absolute top-1/2 -left-3.5 -mt-3 w-6 h-6 bg-white rotate-45 transform origin-center border-b-[4px] border-l-[4px] border-[#3D1A25]"></div>
                  {/* Tail pointing up (mobile) */}
                  <div className="md:hidden absolute -top-3.5 left-1/2 -ml-3 w-6 h-6 bg-white rotate-45 transform origin-center border-t-[4px] border-l-[4px] border-[#3D1A25]"></div>
               </div>
            </div>
         </div>
      </div>

      {/* Input Area */}
      {status !== 'lesson_complete' && (
        <VoiceInputControls 
          isRecording={isRecording}
          isLoading={isLoading}
          isPlaying={isPlaying}
          hasSession={!!liveSession}
          textInput={textInput}
          onTextInputChange={setTextInput}
          onSendText={() => sendTextMessage(textInput)}
          onToggleRecording={toggleRecording}
        />
      )}
      
      {status === 'lesson_complete' && (
        <div className="bg-white border-t border-slate-200 p-8 shrink-0 text-center">
          <button 
            onClick={() => { setSessionId(null); setStatus(''); }}
            className="bg-purple-600 text-white font-extrabold text-lg py-3 px-8 rounded-xl shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            Quay về trang chủ
          </button>
        </div>
      )}
    </div>
  );
}
