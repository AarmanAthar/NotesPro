'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

type Note = { id: number; title: string; unit: string; file_path: string }

export default function NotesPage() {
  const supabase = createClient()
  const router = useRouter()
  const params = useParams()
  const subjectName = decodeURIComponent(params.subject as string)

  const [notes, setNotes] = useState<Note[]>([])
  const [subjectInfo, setSubjectInfo] = useState<{ year: string; semester: string } | null>(null)
  const [openNote, setOpenNote] = useState<Note | null>(null)
  const [signedUrl, setSignedUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [pdfError, setPdfError] = useState<string | null>(null)

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data: profile } = await supabase
        .from('profiles').select('is_paid').eq('id', user.id).single()
      if (!profile?.is_paid) { router.push('/pending'); return }

      const { data: subject } = await supabase
        .from('subjects').select('id, year, semester').eq('name', subjectName).single()
      if (!subject) { router.push('/'); return }

      setSubjectInfo({ year: subject.year, semester: subject.semester })

      const { data: notesData } = await supabase
        .from('notes')
        .select('id, title, unit, file_path')
        .eq('subject_id', subject.id)
        .order('unit')

      setNotes(notesData || [])
      setLoading(false)
    }
    init()
  }, [subjectName])

  // Lock background scroll on mobile while the PDF panel is open
  useEffect(() => {
    const isMobile = window.matchMedia('(max-width: 640px)').matches
    if (openNote && isMobile) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [openNote])

  // Group notes by unit
  const byUnit: Record<string, Note[]> = {}
  notes.forEach(n => {
    if (!byUnit[n.unit]) byUnit[n.unit] = []
    byUnit[n.unit].push(n)
  })

  async function openPdf(note: Note) {
    setPdfLoading(true)
    setOpenNote(note)
    setSignedUrl(null)
    setPdfError(null)

    // Get a short-lived signed URL from our API route (prevents direct sharing)
    const res = await fetch(`/api/notes/signed-url?path=${encodeURIComponent(note.file_path)}`)
    const data = await res.json()

    if (data.error) {
      setPdfError(data.error)
      setPdfLoading(false)
      return
    }

    setSignedUrl(data.url)
    setPdfLoading(false)
  }

  function closePdf() {
    setOpenNote(null)
    setSignedUrl(null)
    setPdfError(null)
  }

  if (loading) return (
    <div className="page-wrap" style={{ padding: '40px 16px', color: 'var(--text3)', fontSize: 13 }}>Loading…</div>
  )

  return (
    <div>
      <header className="site-header">
        <div className="page-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="site-title" style={{ fontSize: 18 }}>NotesPro</div>
        </div>
      </header>

      <main className="page-wrap" style={{ paddingTop: 16, paddingBottom: 40 }}>
        <div className="breadcrumb">
          <Link href="/">Home</Link> › {subjectInfo?.semester} › {subjectName}
        </div>

        <div className="content-header">
          <h1 className="content-title">{subjectName}</h1>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>
            {subjectInfo?.year} · {subjectInfo?.semester}
          </div>
        </div>

        {/* Notes list grouped by unit */}
        <div style={{ display: openNote ? 'grid' : 'block', gridTemplateColumns: openNote ? '260px 1fr' : undefined, gap: 16 }}>
          <div>
            {Object.keys(byUnit).map(unit => (
              <div key={unit} style={{ marginBottom: 14 }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 5, color: 'var(--text2)' }}>{unit}</div>
                <div style={{ paddingLeft: 8, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {byUnit[unit].map(note => (
                    <button
                      key={note.id}
                      onClick={() => openPdf(note)}
                      style={{
                        background: 'none',
                        border: 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        color: openNote?.id === note.id ? 'var(--text)' : 'var(--link)',
                        fontWeight: openNote?.id === note.id ? 600 : 400,
                        fontSize: 13,
                        padding: '2px 0',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        height: 'auto',
                      }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: '#cc0000', flexShrink: 0 }}>
                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>
                      </svg>
                      {note.title}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* PDF viewer — fullscreen overlay on mobile, side panel on desktop */}
          {openNote && (
            <div className="pdf-panel">
              <div className="pdf-panel-header">
                <div style={{ fontSize: 13, fontWeight: 600 }}>{openNote.title}</div>
                <button onClick={closePdf} style={{ fontSize: 12, height: 28, padding: '0 12px' }}>
                  Close ✕
                </button>
              </div>
              <div className="pdf-panel-body">
                {pdfLoading ? (
                  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: 'var(--text3)' }}>
                    Loading PDF…
                  </div>
                ) : pdfError ? (
                  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: '#cc0000' }}>
                    {pdfError}
                  </div>
                ) : signedUrl ? (
                  <iframe
                    src={`${signedUrl}#toolbar=0&navpanes=0&scrollbar=1`}
                    className="pdf-iframe"
                    title={openNote.title}
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}