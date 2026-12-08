import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { MicIcon, PlusIcon } from './Icons';

// Safari and Chrome expose speech recognition under a prefix.
type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
};
const SpeechCtor: (new () => SpeechRec) | undefined =
  typeof window !== 'undefined'
    ? ((window as unknown as Record<string, unknown>).SpeechRecognition as new () => SpeechRec) ??
      ((window as unknown as Record<string, unknown>).webkitSpeechRecognition as new () => SpeechRec)
    : undefined;

export function QuickAdd({ day }: { day?: string }) {
  const { addMany } = useStore();
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recRef = useRef<SpeechRec | null>(null);

  useEffect(() => () => recRef.current?.stop(), []);

  const submit = async () => {
    const t = text.trim();
    if (!t) return inputRef.current?.focus();
    setText('');
    await addMany(t, day);
  };

  const dictate = () => {
    if (!SpeechCtor) {
      // iPhone keyboard has its own mic: focus the field so it's one tap away.
      inputRef.current?.focus();
      return;
    }
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new SpeechCtor();
    rec.lang = 'en-GB';
    rec.interimResults = true;
    rec.onresult = (e) => {
      let out = '';
      for (let i = 0; i < e.results.length; i++) out += e.results[i][0].transcript;
      setText(out);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <form
      className="quickadd"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor="qa" className="sr-only">
        Quick add
      </label>
      <textarea
        id="qa"
        ref={inputRef}
        rows={1}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          e.target.style.height = 'auto';
          e.target.style.height = `${Math.min(140, e.target.scrollHeight)}px`;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit().then(() => inputRef.current && (inputRef.current.style.height = 'auto'));
          }
        }}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData('text');
          if (!/\n/.test(pasted.trim())) return; // one line: normal paste
          e.preventDefault();
          addMany(pasted, day);
        }}
        placeholder="Dump anything: nails 15 dec 14:00…"
        autoComplete="off"
        enterKeyHint="done"
      />
      <button type="button" className={`round soft ${listening ? 'listening' : ''}`} aria-label={listening ? 'Stop dictation' : 'Dictate'} onClick={dictate}>
        <MicIcon />
      </button>
      <button type="submit" className="round accent" aria-label="Add">
        <PlusIcon />
      </button>
    </form>
  );
}
