import React, { useRef, useState } from 'react';
import { Camera, Mic, MicOff, Send, X } from 'lucide-react';

export default function ChatInput({ onSend, disabled }) {
  const [text, setText] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [imageMime, setImageMime] = useState(null);
  const [listening, setListening] = useState(false);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result);
      setImageMime(file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function clearImage() {
    setImagePreview(null);
    setImageMime(null);
  }

  function toggleVoice() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;

    const baseText = text ? `${text.trim()} ` : '';
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setText(baseText + transcript);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (disabled) return;
    if (!text.trim() && !imagePreview) return;

    onSend({
      text: text.trim(),
      imageBase64: imagePreview,
      imageMimeType: imageMime,
    });
    setText('');
    clearImage();
  }

  return (
    <div className="shrink-0 bg-obsidian-950 px-3 sm:px-5 pt-2 pb-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-2">
        {imagePreview && (
          <div className="relative inline-block">
            <img
              src={imagePreview}
              alt="Selected meal"
              className="h-16 w-16 rounded-xl object-cover border border-white/15"
            />
            <button
              type="button"
              onClick={clearImage}
              className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-obsidian-800 border border-white/20 text-zinc-200 flex items-center justify-center hover:bg-rose-500 hover:border-rose-500 transition"
              aria-label="Remove image"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-1.5 bg-obsidian-800 border border-white/[0.09] focus-within:border-emerald-500/50 rounded-2xl p-1.5 transition">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-obsidian-700 transition shrink-0"
            title="Upload or snap meal photo"
            aria-label="Upload meal photo"
          >
            <Camera className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            onClick={toggleVoice}
            className={`p-2 rounded-xl transition shrink-0 ${
              listening
                ? 'bg-rose-500/20 text-rose-400 animate-pulse'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-obsidian-700'
            }`}
            title="Voice input"
            aria-label="Toggle voice input"
          >
            {listening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
          </button>

          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder={
              listening
                ? 'Listening...'
                : 'e.g. 2 roti, 1 katori dal, 100g paneer or 45 min gym...'
            }
            className="flex-1 bg-transparent text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 py-2 px-1 resize-none max-h-28 focus:outline-none"
          />

          <button
            type="submit"
            disabled={disabled || (!text.trim() && !imagePreview)}
            className="p-2 rounded-xl bg-emerald-500 text-obsidian-950 hover:bg-emerald-400 disabled:opacity-35 disabled:hover:bg-emerald-500 transition shrink-0"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
