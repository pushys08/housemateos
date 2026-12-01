
# Housemate OS

Housemate OS is a household management application designed to help housemates organise shared living.

## Technology

- React
- TanStack Start
- TypeScript
- Supabase (authentication and database)
- Tailwind CSS

## Development

Install dependencies:

```bash
bun install
```

Start the development server:

```bash
bun run dev
```

## Environment variables

Configure the following variables in your local `.env` file:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`

Never commit `.env` files or secret credentials.

## Build

Run the production build:

```bash
bun run build
```
