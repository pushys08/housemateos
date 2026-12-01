import { createFileRoute, Link } from "@tanstack/react-router";
import { Receipt, ListChecks, ShoppingBasket, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Housemate OS — run your shared house without the drama" },
      { name: "description", content: "Split expenses, track bills, rotate chores and share a shopping list with your housemates." },
      { property: "og:title", content: "Housemate OS" },
      { property: "og:description", content: "Split expenses, track bills, rotate chores and share a shopping list with your housemates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: Receipt, title: "Fair splits", text: "Equal or custom splits with live balances and one-tap settle up." },
  { icon: CalendarClock, title: "Bills on time", text: "Rent, energy, wifi — see what's due before it's late." },
  { icon: ListChecks, title: "Rotating chores", text: "Recurring tasks that pass to the next housemate automatically." },
  { icon: ShoppingBasket, title: "One shopping list", text: "Everyone adds, anyone ticks it off." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-hero text-primary-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="font-display text-xl font-semibold">Housemate<span className="text-accent">OS</span></span>
        <div className="flex gap-2">
          <Button asChild variant="ghost" className="hover:bg-sidebar-accent hover:text-primary-foreground"><Link to="/auth">Log in</Link></Button>
          <Button asChild variant="accent"><Link to="/auth" search={{ mode: "signup" }}>Get started</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-12 md:pt-24">
        <p className="mb-5 inline-flex rounded-full border border-sidebar-border px-3 py-1 text-xs uppercase tracking-widest text-sidebar-foreground">For students & shared homes</p>
        <h1 className="max-w-3xl font-display text-5xl font-medium leading-[1.05] md:text-7xl">
          The house runs itself. <span className="text-accent">You just live there.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-sidebar-foreground">
          Expenses, bills, chores and the shopping list — in one calm place your whole household shares.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg" variant="accent" className="h-12 px-7 text-base"><Link to="/auth" search={{ mode: "signup" }}>Create your household</Link></Button>
          <Button asChild size="lg" variant="outline" className="h-12 border-sidebar-border bg-transparent px-7 text-base text-primary-foreground hover:bg-sidebar-accent hover:text-primary-foreground"><Link to="/auth" search={{ mode: "signup" }}>I have an invite code</Link></Button>
        </div>
        <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-6">
              <f.icon className="h-6 w-6 text-accent" />
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-sidebar-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
