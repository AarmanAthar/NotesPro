'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function PendingPage() {
  const supabase = createClient()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    async function check() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setEmail(user.email || '')
      // If already paid, redirect to home
      const { data: profile } = await supabase
        .from('profiles').select('is_paid').eq('id', user.id).single()
      if (profile?.is_paid) router.push('/')
    }
    check()
  }, [])

  async function handleCheckStatus() {
    setChecking(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    const { data: profile } = await supabase
      .from('profiles').select('is_paid').eq('id', user.id).single()
    if (profile?.is_paid) {
      router.push('/')
    } else {
      setChecking(false)
      alert('Payment not verified yet. If you have already paid, please allow some time for manual verification.')
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg2)' }}>
      <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', padding: '28px 32px', width: 380 }}>
        <div className="site-title" style={{ fontSize: 20, marginBottom: 16, borderBottom: '1px solid var(--border-light)', paddingBottom: 10 }}>
          NotesPro
        </div>

        <div className="info-box" style={{ marginBottom: 16 }}>
          <strong style={{ display: 'block', marginBottom: 4 }}>Account pending activation</strong>
          Your account (<strong>{email}</strong>) has been created but is not yet activated.
          To get access, complete payment using the form below.
        </div>

        <div style={{ fontSize: 13, marginBottom: 16, lineHeight: 1.7 }}>
          <strong>How to get access:</strong>
          <ol style={{ paddingLeft: 18, marginTop: 6 }}>
            <li>Fill the payment form (link below)</li>
            <li>Complete payment via the instructions in the form</li>
            <li>Wait for manual verification (usually within a few hours)</li>
            <li>Come back and click "Check status" below</li>
          </ol>
        </div>

        <a
          href={process.env.NEXT_PUBLIC_PAYMENT_FORM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
          style={{ display: 'block', textAlign: 'center', lineHeight: '34px', height: 34, textDecoration: 'none', marginBottom: 8 }}
        >
          Open payment form ↗
        </a>

        <button onClick={handleCheckStatus} style={{ width: '100%', height: 34 }} disabled={checking}>
          {checking ? 'Checking…' : 'Check access status'}
        </button>

        <div style={{ marginTop: 14, fontSize: 12, color: 'var(--text3)', borderTop: '1px solid var(--border-light)', paddingTop: 10 }}>
          <button onClick={handleSignOut} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--link)', cursor: 'pointer', fontSize: 12 }}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
