export const pageHead = (title: string, description: string) => () => ({
  meta: [
    { title: `${title} — Housemate OS` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} — Housemate OS` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ],
});
