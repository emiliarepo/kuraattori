export function Wordmark({ name }: { name: string }) {
  return (
    <span className="wordmark">
      <svg
        aria-hidden
        className="text-orange size-[1.16em]"
        viewBox="0 0 64 64"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M2 14 20 3v39L2 53zm21 0L41 3v39L23 53zm21 0L62 3v39L44 53zM11 49l9-5 8 6-8 6zm21 0 9-5 8 6-8 6z"
        />
      </svg>
      {name}
    </span>
  );
}
