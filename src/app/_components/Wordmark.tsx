export function Wordmark({ name }: { name: string }) {
  return (
    <span className="wordmark">
      {name.slice(0, -1)}
      <span className="sr-only">{name.slice(-1)}</span>
      <span
        aria-hidden
        className="relative mt-[0.19em] ml-[0.088em] h-[0.545em] w-[0.197em] bg-current"
      >
        <svg
          className="text-orange absolute -top-[0.432em] -left-[0.098em] size-[0.395em]"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          {Array.from({ length: 18 }, (_, i) => (
            <path key={i} transform={`rotate(${i * 20} 12 12)`} d="M12 1v7" />
          ))}
        </svg>
      </span>
    </span>
  );
}
