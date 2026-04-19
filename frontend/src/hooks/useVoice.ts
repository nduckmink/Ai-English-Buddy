'use client';

import { useState, useRef, useCallback } from 'react';

/**
 * Play base64 PCM audio (24kHz, 16-bit, mono) from Live API
 */
export function useAudioPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const queueRef = useRef<Float32Array[]>([]);
  const nextTimeRef = useRef<number>(0);

  const processQueue = useCallback(() => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    
    while (queueRef.current.length > 0) {
      const float32 = queueRef.current.shift()!;
      const buffer = ctx.createBuffer(1, float32.length, 24000);
      buffer.getChannelData(0).set(float32);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      
      if (nextTimeRef.current < ctx.currentTime) {
        nextTimeRef.current = ctx.currentTime;
      }
      source.start(nextTimeRef.current);
      nextTimeRef.current += buffer.duration;
      
      source.onended = () => {
        if (ctx.currentTime >= nextTimeRef.current - 0.1) {
          setIsPlaying(false);
        }
      };
    }
  }, []);

  const playPCM = useCallback((base64Audio: string) => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext({ sampleRate: 24000 });
      nextTimeRef.current = audioCtxRef.current.currentTime;
    }
    setIsPlaying(true);

    try {
      const raw = atob(base64Audio);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);

      const int16 = new Int16Array(bytes.buffer);
      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;

      queueRef.current.push(float32);
      processQueue();
    } catch (err) {
      console.error('Audio playback error:', err);
    }
  }, [processQueue]);

  const stopAudio = useCallback(() => {
    queueRef.current = [];
    if (audioCtxRef.current) {
      audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  return { playPCM, stopAudio, isPlaying };
}

/**
 * Audio Recorder — Stream mic as PCM
 */
export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const startRecording = useCallback(async (onAudioChunk: (base64PCM: string) => void) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });
      streamRef.current = stream;

      const ctx = new window.AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }

        const bytes = new Uint8Array(pcm16.buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        onAudioChunk(btoa(binary));
      };

      source.connect(processor);
      processor.connect(ctx.destination);
      setIsRecording(true);
    } catch (err) {
      console.error('Error accessing microphone', err);
      alert('Không thể truy cập microphone!');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (processorRef.current && audioCtxRef.current) {
      processorRef.current.disconnect();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
    setIsRecording(false);
  }, []);

  return { startRecording, stopRecording, isRecording };
}
