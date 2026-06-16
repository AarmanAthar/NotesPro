# NotesPro

A private, access-controlled notes portal for college students. Admins upload PDFs organised by year, semester, subject, and unit. Students get access after payment is manually confirmed by the admin.

## Features

- Email/password authentication via Supabase Auth
- Paid-only access — admin manually activates accounts after payment
- PDF notes organised by year → semester → subject → unit
- Secure PDF delivery via signed URLs (private storage bucket, links expire in 1 hour)
- Inline PDF viewer on desktop, fullscreen overlay on mobile
- Admin panel to upload notes, manage subjects, and activate users
- Search and filter notes by year, semester, and subject

## Tech Stack

- **Frontend + API routes**: Next.js 14 (App Router)
- **Database**: Supabase (Postgres)
- **Storage**: Supabase Storage (private bucket)
- **Auth**: Supabase Auth
- **Hosting**: Vercel

## Project Structure
app/

├── admin/          # Admin panel (upload notes, manage subjects/users)

├── api/

│   └── notes/

│       └── signed-url/   # API route: generates signed PDF URLs for paid users

├── login/          # Login page

├── notes/

│   └── [subject]/  # Notes viewer page (grouped by unit, inline PDF)

├── pending/        # Shown to users who signed up but aren't paid yet

├── globals.css

└── layout.tsx

lib/

├── supabase.ts         # Supabase client (browser)

├── supabase-admin.ts   # Supabase admin client (service role, server only)

└── supabase-server.ts  # Supabase server client (reads cookies)

## Environment Variables

Create a `.env.local` file in the root with:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
NEXT_PUBLIC_ADMIN_EMAIL=your_admin_email@example.com
```

Never commit `.env.local` — it's in `.gitignore`.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deployment

1. Push to GitHub
2. Import the repo on [vercel.com](https://vercel.com)
3. Add all four environment variables in Vercel's project settings
4. Deploy

After deploying, go to Supabase → Authentication → URL Configuration and add your Vercel domain to the **Redirect URLs** list.

## Database Setup

Run `supabase_schema.sql` in the Supabase SQL editor to create the tables, RLS policies, and triggers. Then create a private storage bucket named `notes-pdfs` in Supabase Storage.