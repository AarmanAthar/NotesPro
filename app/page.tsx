'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Note = {
  id: number
  title: string
  unit: string
  created_at: string
  subjects: { name: string; year: string; semester: string }
}

export const dynamic = 'force-dynamic'

export default function HomePage() {
  const supabase = createClient()
  const router = useRouter()

  const [notes, setNotes] = useState<Note[]>([])
  const [filtered, setFiltered] = useState<Note[]>([])
  const [search, setSearch] = useState('')
  const [year, setYear] = useState('')
  const [sem, setSem] = useState('')
  const [subject, setSubject] = useState('')
  const [subjects, setSubjects] = useState<{ name: string; year: string; semester: string }[]>([])
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setUser(user)

      const { data: profile } = await supabase
        .from('profiles').select('is_paid').eq('id', user.id).single()

      if (!profile?.is_paid) { router.push('/pending'); return }

      const { data: notesData } = await supabase
        .from('notes')
        .select('id, title, unit, created_at, subjects(name, year, semester)')
        .order('created_at', { ascending: false })

      const { data: subjectsData } = await supabase
        .from('subjects').select('name, year, semester')

      setNotes((notesData as unknown as Note[]) || [])
      setFiltered((notesData as unknown as Note[]) || [])
      setSubjects(subjectsData || [])
      setLoading(false)
    }
    init()
  }, [])

  useEffect(() => {
    let result = notes
    if (search) result = result.filter(n =>
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.subjects?.name.toLowerCase().includes(search.toLowerCase())
    )
    if (year) result = result.filter(n => n.subjects?.year === year)
    if (sem) result = result.filter(n => n.subjects?.semester === sem)
    if (subject) result = result.filter(n => n.subjects?.name === subject)
    setFiltered(result)
  }, [search, year, sem, subject, notes])

  const uniqueYears = Array.from(new Set(subjects.map(s => s.year)))
  const uniqueSems = Array.from(new Set(subjects.map(s => s.semester)))
  const uniqueSubjects = Array.from(new Set(subjects.map(s => s.name)))

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  function formatDate(iso: string) {
    const d = new Date(iso)
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
  }

  if (loading) return (
    <div className="page-wrap" style={{ padding: '40px 16px', color: 'var(--text3)', fontSize: 13 }}>
      Loading…
    </div>
  )

  return (
    <div>
      <header className="site-header">
        <div className="page-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="site-title">NotesPro</div>
            <nav className="site-nav">
              <span style={{ color: 'var(--text3)' }}>Welcome, {user?.email}</span>
            </nav>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {user?.email === process.env.NEXT_PUBLIC_ADMIN_EMAIL && (
              <Link href="/admin" style={{ fontSize: 13 }}>Admin</Link>
            )}
            <button onClick={handleSignOut} style={{ fontSize: 12, height: 26, padding: '0 12px' }}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="page-wrap" style={{ paddingTop: 20, paddingBottom: 40 }}>
        <div className="content-header">
          <h1 className="content-title">All Notes</h1>
        </div>

        {/* Search + Filter bar */}
        <div className="filters-container" style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Search notes or subjects…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ flex: '1 1 200px', minWidth: '200px' }}
          />
          <span style={{ lineHeight: '30px', color: 'var(--text3)', fontSize: 13 }}>|</span>
          <select value={year} onChange={e => setYear(e.target.value)}>
            <option value="">All years</option>
            {uniqueYears.map(y => <option key={y}>{y}</option>)}
          </select>
          <select value={sem} onChange={e => setSem(e.target.value)}>
            <option value="">All semesters</option>
            {uniqueSems.map(s => <option key={s}>{s}</option>)}
          </select>
          <select value={subject} onChange={e => setSubject(e.target.value)}>
            <option value="">All subjects</option>
            {uniqueSubjects.map(s => <option key={s}>{s}</option>)}
          </select>
          {(year || sem || subject || search) && (
            <button onClick={() => { setYear(''); setSem(''); setSubject(''); setSearch('') }}>
              Clear
            </button>
          )}
        </div>

        {/* Notes table */}
        <table>
          <thead>
            <tr>
              <th style={{ width: 40 }}>S.No</th>
              <th>Notes</th>
              <th>Semester</th>
              <th>Subject</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={5} style={{ color: 'var(--text3)', padding: '16px 10px' }}>No notes found.</td></tr>
            ) : filtered.map((note, i) => (
              <tr key={note.id}>
                <td style={{ color: 'var(--text3)' }}>{i + 1}</td>
                <td>
                  <Link href={`/notes/${note.subjects ? encodeURIComponent(note.subjects.name) : ''}`}>
                    {note.title}
                  </Link>
                </td>
                <td>{note.subjects?.semester}</td>
                <td>{note.subjects?.name}</td>
                <td style={{ color: 'var(--text3)' }}>{formatDate(note.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8 }}>
          {filtered.length} note{filtered.length !== 1 ? 's' : ''}
        </div>
      </main>
    </div>
  )
}