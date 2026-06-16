'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Subject = { id: number; name: string; year: string; semester: string }
type Profile = { id: string; email: string; is_paid: boolean; created_at: string }
type Note = { id: number; title: string; unit: string; created_at: string; file_path: string; subjects: { name: string } }

const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year']
const SEMS = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8']
const UNITS = ['Unit 1', 'Unit 2', 'Unit 3', 'Unit 4', 'Unit 5']

export const dynamic = 'force-dynamic'

export default function AdminPage() {
  const supabase = createClient()
  const router = useRouter()

  const [tab, setTab] = useState<'upload' | 'subjects' | 'users'>('upload')
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [recentNotes, setRecentNotes] = useState<Note[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])

  // Upload form state
  const [year, setYear] = useState(YEARS[0])
  const [sem, setSem] = useState(SEMS[0])
  const [subjectId, setSubjectId] = useState<number | ''>('')
  const [unit, setUnit] = useState(UNITS[0])
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')

  // New subject form
  const [newSubjectName, setNewSubjectName] = useState('')
  const [newSubjectYear, setNewSubjectYear] = useState(YEARS[0])
  const [newSubjectSem, setNewSubjectSem] = useState(SEMS[0])
  const [subjectMsg, setSubjectMsg] = useState('')

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      console.log('Logged in as:', user?.email) // TEMP: compare this exactly with your RLS policy email
      if (!user || user.email !== process.env.NEXT_PUBLIC_ADMIN_EMAIL) {
        router.push('/')
        return
      }
      await loadData()
    }
    init()
  }, [])

  async function loadData() {
    const [{ data: subs, error: subsErr }, { data: notes }, { data: profs }] = await Promise.all([
      supabase.from('subjects').select('*').order('year').order('semester').order('name'),
      supabase.from('notes').select('id, title, unit, created_at, file_path, subjects(name)').order('created_at', { ascending: false }).limit(10),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    ])
    if (subsErr) console.error('Load subjects failed:', subsErr)
    setSubjects(subs || [])
    setRecentNotes((notes as unknown as Note[]) || [])
    setProfiles(profs || [])
  }

  const filteredSubjects = subjects.filter(s => s.year === year && s.semester === sem)

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    if (!file || !subjectId || !title.trim()) { setUploadMsg('Please fill all fields and select a file.'); return }
    setUploading(true); setUploadMsg('')

    const ext = file.name.split('.').pop()
    const path = `${subjectId}/${unit.replace(' ', '_')}_${Date.now()}.${ext}`

    const { error: storageError } = await supabase.storage
      .from('notes-pdfs').upload(path, file, { contentType: 'application/pdf' })

    if (storageError) { setUploadMsg('Upload failed: ' + storageError.message); setUploading(false); return }

    const { error: dbError } = await supabase.from('notes').insert({
      title: title.trim(), unit, subject_id: subjectId, file_path: path
    })

    if (dbError) { setUploadMsg('DB error: ' + dbError.message); setUploading(false); return }

    setUploadMsg('✓ Uploaded successfully!')
    setTitle(''); setFile(null)
    const inp = document.getElementById('file-input') as HTMLInputElement
    if (inp) inp.value = ''
    await loadData()
    setUploading(false)
  }

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault()
    if (!newSubjectName.trim()) return
    setSubjectMsg('')
    const { data, error } = await supabase
      .from('subjects')
      .insert({ name: newSubjectName.trim(), year: newSubjectYear, semester: newSubjectSem })
      .select()

    if (error) {
      console.error('Add subject failed:', error)
      setSubjectMsg('Error: ' + error.message)
      return
    }

    console.log('Inserted subject:', data)
    setNewSubjectName('')
    setSubjectMsg('✓ Subject added')
    await loadData()
  }

  async function handleDeleteNote(note: Note) {
    if (!confirm('Delete this note?')) return

    // 1. Remove the file from storage
    const { error: storageError } = await supabase.storage
      .from('notes-pdfs')
      .remove([note.file_path])

    if (storageError) {
      console.error('Storage delete failed:', storageError)
      alert('Failed to delete file from storage: ' + storageError.message)
      return
    }

    // 2. Remove the database row
    const { error: dbError } = await supabase.from('notes').delete().eq('id', note.id)
    if (dbError) {
      console.error('Delete note failed:', dbError)
      alert('Failed to delete: ' + dbError.message)
      return
    }

    await loadData()
  }

  async function handleTogglePaid(profile: Profile) {
    const { error } = await supabase.from('profiles').update({ is_paid: !profile.is_paid }).eq('id', profile.id)
    if (error) {
      console.error('Toggle paid failed:', error)
      alert('Failed to update: ' + error.message)
      return
    }
    await loadData()
  }

  function formatDate(iso: string) {
    const d = new Date(iso)
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
  }

  const tabStyle = (t: string) => ({
    padding: '6px 14px',
    fontSize: 13,
    cursor: 'pointer',
    background: tab === t ? 'var(--bg)' : 'var(--bg2)',
    border: '1px solid var(--border)',
    borderBottom: tab === t ? '1px solid var(--bg)' : '1px solid var(--border)',
    marginBottom: -1,
    fontWeight: tab === t ? 600 : 400,
  } as React.CSSProperties)

  return (
    <div>
      <header className="site-header">
        <div className="page-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="site-title" style={{ fontSize: 18 }}>NotesPro — Admin</div>
          <Link href="/" style={{ fontSize: 12 }}>← Back to site</Link>
        </div>
      </header>

      <main className="page-wrap" style={{ paddingTop: 20, paddingBottom: 40 }}>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 0, borderBottom: '1px solid var(--border)' }}>
          <button style={tabStyle('upload')} onClick={() => setTab('upload')}>Upload notes</button>
          <button style={tabStyle('subjects')} onClick={() => setTab('subjects')}>Subjects</button>
          <button style={tabStyle('users')} onClick={() => setTab('users')}>
            Users {profiles.filter(p => !p.is_paid).length > 0 && (
              <span style={{ background: '#cc0000', color: 'white', borderRadius: 10, padding: '0 5px', fontSize: 11, marginLeft: 4 }}>
                {profiles.filter(p => !p.is_paid).length}
              </span>
            )}
          </button>
        </div>

        <div style={{ border: '1px solid var(--border)', borderTop: 'none', padding: '20px 20px', background: 'var(--bg)' }}>

          {/* UPLOAD TAB */}
          {tab === 'upload' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 12, borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>
                  Upload new notes
                </div>
                <form onSubmit={handleUpload}>
                  <label className="label">Year</label>
                  <select style={{ width: '100%' }} value={year} onChange={e => { setYear(e.target.value); setSubjectId('') }}>
                    {YEARS.map(y => <option key={y}>{y}</option>)}
                  </select>

                  <label className="label">Semester</label>
                  <select style={{ width: '100%' }} value={sem} onChange={e => { setSem(e.target.value); setSubjectId('') }}>
                    {SEMS.map(s => <option key={s}>{s}</option>)}
                  </select>

                  <label className="label">Subject</label>
                  <select style={{ width: '100%' }} value={subjectId} onChange={e => setSubjectId(Number(e.target.value))} required>
                    <option value="">Select subject…</option>
                    {filteredSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  {filteredSubjects.length === 0 && (
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 3 }}>
                      No subjects for {year} / {sem}. Add one in the Subjects tab.
                    </div>
                  )}

                  <label className="label">Unit</label>
                  <select style={{ width: '100%' }} value={unit} onChange={e => setUnit(e.target.value)}>
                    {UNITS.map(u => <option key={u}>{u}</option>)}
                  </select>

                  <label className="label">Title</label>
                  <input type="text" style={{ width: '100%' }} value={title}
                    onChange={e => setTitle(e.target.value)} placeholder="e.g. DS Unit 3 Notes" required />

                  <label className="label">PDF file</label>
                  <input id="file-input" type="file" accept=".pdf"
                    onChange={e => setFile(e.target.files?.[0] || null)}
                    style={{ width: '100%', height: 'auto', padding: '4px 0', border: 'none', background: 'none' }} />

                  {uploadMsg && (
                    <div style={{ marginTop: 8, fontSize: 13, color: uploadMsg.startsWith('✓') ? 'green' : '#cc0000' }}>
                      {uploadMsg}
                    </div>
                  )}

                  <button type="submit" className="btn-primary btn"
                    style={{ width: '100%', marginTop: 12, height: 34 }} disabled={uploading}>
                    {uploading ? 'Uploading…' : 'Upload'}
                  </button>
                </form>
              </div>

              <div>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 12, borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>
                  Recent uploads
                </div>
                <table>
                  <thead><tr><th>Title</th><th>Subject</th><th>Date</th><th></th></tr></thead>
                  <tbody>
                    {recentNotes.map(n => (
                      <tr key={n.id}>
                        <td>{n.title}</td>
                        <td style={{ color: 'var(--text3)' }}>{n.subjects?.name}</td>
                        <td style={{ color: 'var(--text3)' }}>{formatDate(n.created_at)}</td>
                        <td>
                          <button onClick={() => handleDeleteNote(n)}
                            style={{ background: 'none', border: 'none', color: '#cc0000', cursor: 'pointer', fontSize: 12, padding: 0, height: 'auto' }}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                    {recentNotes.length === 0 && <tr><td colSpan={4} style={{ color: 'var(--text3)' }}>No notes yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SUBJECTS TAB */}
          {tab === 'subjects' && (
            <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 24 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10, borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>
                  Add subject
                </div>
                <form onSubmit={handleAddSubject}>
                  <label className="label">Subject name</label>
                  <input type="text" style={{ width: '100%' }} value={newSubjectName}
                    onChange={e => setNewSubjectName(e.target.value)} placeholder="e.g. Data Structures" required />
                  <label className="label">Year</label>
                  <select style={{ width: '100%' }} value={newSubjectYear} onChange={e => setNewSubjectYear(e.target.value)}>
                    {YEARS.map(y => <option key={y}>{y}</option>)}
                  </select>
                  <label className="label">Semester</label>
                  <select style={{ width: '100%' }} value={newSubjectSem} onChange={e => setNewSubjectSem(e.target.value)}>
                    {SEMS.map(s => <option key={s}>{s}</option>)}
                  </select>
                  <button type="submit" className="btn-primary btn" style={{ width: '100%', marginTop: 12, height: 32 }}>
                    Add subject
                  </button>
                  {subjectMsg && (
                    <div style={{ marginTop: 8, fontSize: 13, color: subjectMsg.startsWith('✓') ? 'green' : '#cc0000' }}>
                      {subjectMsg}
                    </div>
                  )}
                </form>
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10, borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>
                  All subjects ({subjects.length})
                </div>
                <table>
                  <thead><tr><th>Name</th><th>Year</th><th>Semester</th></tr></thead>
                  <tbody>
                    {subjects.map(s => (
                      <tr key={s.id}>
                        <td>{s.name}</td>
                        <td>{s.year}</td>
                        <td>{s.semester}</td>
                      </tr>
                    ))}
                    {subjects.length === 0 && <tr><td colSpan={3} style={{ color: 'var(--text3)' }}>No subjects yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* USERS TAB */}
          {tab === 'users' && (
            <div>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10, borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>
                All users ({profiles.length})
              </div>
              <div className="info-box" style={{ marginBottom: 12 }}>
                Toggle "Paid" to activate a user's account after you confirm their payment.
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Signed up</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {profiles.map(p => (
                    <tr key={p.id}>
                      <td>{p.email}</td>
                      <td style={{ color: 'var(--text3)' }}>{formatDate(p.created_at)}</td>
                      <td>
                        <span style={{
                          fontSize: 11, padding: '2px 7px', border: '1px solid',
                          borderColor: p.is_paid ? 'green' : '#cc0000',
                          color: p.is_paid ? 'green' : '#cc0000',
                        }}>
                          {p.is_paid ? 'Paid' : 'Pending'}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => handleTogglePaid(p)}
                          style={{ fontSize: 12, height: 24, padding: '0 10px' }}
                        >
                          {p.is_paid ? 'Revoke access' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {profiles.length === 0 && <tr><td colSpan={4} style={{ color: 'var(--text3)' }}>No users yet.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}