import React, { useEffect, useRef, useState } from 'react';
import { Camera, Mic, Scale, Pencil, Check, X, Loader2 } from 'lucide-react';
import EntryCard from './EntryCard.jsx';

const STARTER_PROMPTS = [
  '2 masala dosas with chutney',
  '1 protein bar and black coffee',
  '45 min weight training chest and triceps',
  'My weight today is 72.4 kg',
];

export default function ChatFeed({
  messages,
  entries,
  loading,
  userProfile,
  onQuickPrompt,
  onEditMessage,
  onUpdateEntry,
  onDeleteEntry,
  onToggleFavorite,
}) {
  const bottomRef = useRef(null);
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [reparsingMsgId, setReparsingMsgId] = useState(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const entriesByMessage = {};
  for (const e of entries) {
    if (!e.message_id) continue;
    if (!entriesByMessage[e.message_id]) entriesByMessage[e.message_id] = [];
    entriesByMessage[e.message_id].push(e);
  }

  const userName = userProfile?.name || 'Friend';
  const userAvatar = userProfile?.avatar || '✨';

  return (
    <main className="flex-1 overflow-y-auto px-3 sm:px-5 py-4">
      <div className="max-w-2xl mx-auto space-y-4">
        {messages.length === 0 && !loading && (
          <div className="py-10 text-center space-y-5 animate-fade-in-up">
            <div className="inline-flex h-14 w-14 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-lime-500/15 border border-emerald-400/30 items-center justify-center text-2xl shadow-lg shadow-emerald-950/40">
              {userAvatar}
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-zinc-50 tracking-tight">
                Ready to crush today, {userName}?
              </h2>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                Log meals with text, snap a photo, or use your voice. No meal buckets — just one clean wellness stream.
              </p>
            </div>
            <div className="flex items-center justify-center gap-4 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Camera className="h-3.5 w-3.5 text-emerald-400" /> Photo AI
              </span>
              <span className="inline-flex items-center gap-1">
                <Mic className="h-3.5 w-3.5 text-sky-400" /> Voice
              </span>
              <span className="inline-flex items-center gap-1">
                <Scale className="h-3.5 w-3.5 text-lime-400" /> Weight
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onQuickPrompt(prompt)}
                  className="text-xs px-3.5 py-2 rounded-full bg-white/[0.05] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-400/35 text-zinc-200 hover:text-white transition"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const linkedEntries = entriesByMessage[msg.id] || [];
          const isEditing = isUser && editingMsgId === msg.id;
          const isReparsing = isUser && reparsingMsgId === msg.id;

          return (
            <div
              key={msg.id}
              className={`group flex animate-fade-in-up ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-3.5 py-2.5 space-y-2 ${
                  isUser
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-500 text-obsidian-950 rounded-br-sm shadow-lg shadow-emerald-950/30'
                    : 'bg-white/[0.05] backdrop-blur-md border border-white/10 text-zinc-100 rounded-bl-sm'
                }`}
              >
                {msg.image_data && (
                  <img
                    src={msg.image_data}
                    alt="Meal upload"
                    className="rounded-xl max-h-56 w-auto object-cover border border-black/15"
                  />
                )}

                {isEditing ? (
                  <div className="space-y-2 min-w-[220px]">
                    <textarea
                      rows={2}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      autoFocus
                      className="w-full bg-obsidian-950/80 border border-white/20 rounded-xl px-2.5 py-2 text-base sm:text-sm text-zinc-100 focus:outline-none focus:border-emerald-300 resize-none"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(null);
                          setEditDraft('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-obsidian-950/60 text-zinc-200 hover:bg-obsidian-950/90 text-[11px] font-medium transition"
                      >
                        <X className="h-3 w-3" /> Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!editDraft.trim() || editDraft.trim() === (msg.content || '').trim()}
                        onClick={async () => {
                          const trimmed = editDraft.trim();
                          if (!trimmed || trimmed === (msg.content || '').trim()) return;
                          setEditingMsgId(null);
                          setReparsingMsgId(msg.id);
                          try {
                            await onEditMessage?.(msg.id, trimmed);
                          } finally {
                            setReparsingMsgId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-obsidian-950 text-emerald-300 hover:text-emerald-200 disabled:opacity-40 text-[11px] font-semibold transition"
                      >
                        <Check className="h-3 w-3" /> Save &amp; Re-parse
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className={`text-sm leading-relaxed whitespace-pre-wrap ${isUser ? 'font-medium' : ''}`}>
                    {msg.content}
                  </p>
                )}

                {!isUser && linkedEntries.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {linkedEntries.map((entry) => (
                      <EntryCard
                        key={entry.id}
                        entry={entry}
                        onUpdate={onUpdateEntry}
                        onDelete={onDeleteEntry}
                        onToggleFavorite={onToggleFavorite}
                      />
                    ))}
                  </div>
                )}

                <div
                  className={`flex items-center gap-1.5 text-[10px] tabular-nums ${
                    isUser ? 'text-obsidian-950/70 justify-end' : 'text-zinc-500'
                  }`}
                >
                  {isReparsing && (
                    <span className="inline-flex items-center gap-1 text-obsidian-950 font-medium">
                      <Loader2 className="h-3 w-3 animate-spin" /> Re-parsing...
                    </span>
                  )}
                  {isUser && !isEditing && !isReparsing && onEditMessage && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsgId(msg.id);
                        setEditDraft(msg.content || '');
                      }}
                      className="p-0.5 rounded text-obsidian-950/50 hover:text-obsidian-950 sm:opacity-60 sm:group-hover:opacity-100 transition"
                      title="Edit message & re-parse"
                      aria-label="Edit message"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                  <span>
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex justify-start animate-fade-in-up">
            <div className="bg-white/[0.05] backdrop-blur-md border border-white/10 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-lime-400 animate-bounce [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </main>
  );
}
