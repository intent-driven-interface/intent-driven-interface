export function TypingIndicator() {
  return (
    <div
      aria-hidden="true"
      className="flex w-fit items-center gap-1 rounded-lg bg-muted px-3 py-2"
    >
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-pulse"
          style={{ animationDelay: `${dot * 150}ms` }}
        />
      ))}
    </div>
  );
}
