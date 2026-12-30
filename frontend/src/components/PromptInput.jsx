import React, { useEffect, useRef, useState } from 'react';
import { Paperclip, Mic, MicOff, Send } from 'lucide-react';

export default function PromptInput({
  disabled,
  isSending,
  documentCount,
  onSend,
  onAttachFile,
}) {
  const [text, setText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const toggleVoice = () => {
    if (!SpeechRecognitionAPI) {
      setSpeechError(
        'Voice input is not supported in this browser. Please use Chrome or Edge.'
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    setSpeechError('');
    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setText(transcript);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setSpeechError('Microphone permission was denied.');
        } else {
          setSpeechError(`Speech recognition error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setSpeechError('Unable to start speech recognition.');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled || isSending) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div className="space-y-1">
      {speechError && (
        <div className="text-[11px] text-[#991B1B] px-2">{speechError}</div>
      )}
      {isListening && (
        <div className="text-[11px] text-[#166534] font-medium px-2 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
          Listening... Speak your question, then edit or press Send.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 bg-white rounded-xl border border-[#D1DDD6] px-3 py-2 shadow-sm focus-within:border-[#4A7D62]"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              onAttachFile(e.target.files[0]);
              e.target.value = '';
            }
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={documentCount >= 3}
          className="p-1.5 rounded-lg text-[#5B7065] hover:bg-[#F3F7F5] hover:text-[#1E563B] disabled:opacity-40"
          title={
            documentCount >= 3
              ? 'Maximum 3 documents uploaded'
              : 'Attach PDF or DOCX document'
          }
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled || isSending}
          placeholder="Ask AXIS AI to compare, summarize, or analyze your documents..."
          className="flex-1 bg-transparent text-[13px] text-[#111827] placeholder-[#6B7280] focus:outline-none"
        />

        <button
          type="button"
          onClick={toggleVoice}
          disabled={!SpeechRecognitionAPI}
          className={`p-1.5 rounded-lg transition-colors ${
            isListening
              ? 'bg-[#DCFCE7] text-[#166534]'
              : SpeechRecognitionAPI
              ? 'text-[#5B7065] hover:bg-[#F3F7F5] hover:text-[#1E563B]'
              : 'text-[#9CA3AF] cursor-not-allowed'
          }`}
          title={
            SpeechRecognitionAPI
              ? isListening
                ? 'Stop listening'
                : 'Voice input'
              : 'Speech recognition unavailable in this browser'
          }
        >
          {SpeechRecognitionAPI ? (
            <Mic className="w-4 h-4" />
          ) : (
            <MicOff className="w-4 h-4" />
          )}
        </button>

        <button
          type="submit"
          disabled={!text.trim() || disabled || isSending}
          className="p-2 rounded-lg bg-[#4A7D62] hover:bg-[#3D6A52] text-white disabled:opacity-45 transition-colors"
          title="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
