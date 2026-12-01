const COLORS: Record<string, string> = {
  green: "bg-chart-1",
  blue: "bg-chart-2",
  amber: "bg-chart-3",
  red: "bg-chart-4",
  teal: "bg-chart-5",
};
export const AVATAR_COLORS = Object.keys(COLORS);

export function Avatar({ name, color, size = "md" }: { name: string; color?: string | undefined; size?: "sm" | "md" | "lg" }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const s = size === "sm" ? "h-7 w-7 text-[11px]" : size === "lg" ? "h-14 w-14 text-lg" : "h-9 w-9 text-sm";
  return (
    <span className={`${COLORS[color ?? "green"] ?? COLORS["green"]} ${s} inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-primary-foreground ring-2 ring-card`}>
      {initials || "?"}
    </span>
  );
}
