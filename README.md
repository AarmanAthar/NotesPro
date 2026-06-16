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