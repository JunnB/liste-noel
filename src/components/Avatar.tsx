type Person = { name: string; hue: number };

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export function Avatar({
  person,
  size = 40,
  ring = false,
  className = "",
}: {
  person: Person;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 select-none place-items-center rounded-full font-display font-medium ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: `oklch(0.86 0.07 ${person.hue})`,
        color: `oklch(0.3 0.08 ${person.hue})`,
        boxShadow: ring ? "0 0 0 3px var(--color-card)" : undefined,
      }}
    >
      {initials(person.name)}
    </span>
  );
}

export function AvatarStack({ people, max = 5, size = 34 }: { people: Person[]; max?: number; size?: number }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="flex items-center" aria-label={people.map((p) => p.name).join(", ")}>
      {shown.map((p, i) => (
        <Avatar key={i} person={p} size={size} ring className={i ? "-ml-2.5" : ""} />
      ))}
      {rest > 0 && (
        <span
          aria-hidden
          className="-ml-2.5 inline-grid place-items-center rounded-full bg-paper-2 text-xs font-semibold text-ink"
          style={{ width: size, height: size, boxShadow: "0 0 0 3px var(--color-card)" }}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
