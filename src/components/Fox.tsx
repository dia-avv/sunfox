type Mood = 'happy' | 'sleepy' | 'worried';

/** Sunfox: geometric fox with a little flower crown. */
export function Fox({ size = 44, mood = 'happy', label }: { size?: number; mood?: Mood; label?: string }) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" {...a11y}>
      <polygon points="10,6 27,22 7,31" fill="#E07A2F" />
      <polygon points="13,13 22,22 11,26" fill="#3B2418" />
      <polygon points="54,6 37,22 57,31" fill="#E07A2F" />
      <polygon points="51,13 42,22 53,26" fill="#3B2418" />
      <path d="M7 29 L32 21 L57 29 L32 60 Z" fill="#E07A2F" />
      <path d="M7 29 L25 42 L32 60 Z" fill="#FFF4E6" />
      <path d="M57 29 L39 42 L32 60 Z" fill="#FFF4E6" />
      {mood === 'happy' && (
        <path d="M19 35 q4 -4 8 0 M37 35 q4 -4 8 0" stroke="#3B2418" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      )}
      {mood === 'sleepy' && <path d="M19 35 h8 M37 35 h8" stroke="#3B2418" strokeWidth="2.4" strokeLinecap="round" />}
      {mood === 'worried' && (
        <>
          <circle cx="23" cy="35" r="2.8" fill="#3B2418" />
          <circle cx="41" cy="35" r="2.8" fill="#3B2418" />
        </>
      )}
      <circle cx="32" cy="57" r="3.2" fill="#3B2418" />
      <circle cx="22" cy="21" r="3" fill="#E8B23A" />
      <circle cx="32" cy="18" r="3.4" fill="#B33A3A" />
      <circle cx="42" cy="21" r="3" fill="#E8B23A" />
    </svg>
  );
}
