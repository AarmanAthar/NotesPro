import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export async function GET(req: NextRequest) {
  // 1. Verify user is authenticated and paid
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles').select('is_paid').eq('id', user.id).single()

  if (!profile?.is_paid) {
    return NextResponse.json({ error: 'Payment required' }, { status: 403 })
  }

  // 2. Get storage path directly from query string
  const path = req.nextUrl.searchParams.get('path')
  if (!path) {
    return NextResponse.json({ error: 'Missing path' }, { status: 400 })
  }

  // 3. Generate a short-lived signed URL (1 hour)
  const adminClient = createAdminClient()
  const { data, error } = await adminClient
    .storage
    .from('notes-pdfs')
    .createSignedUrl(path, 3600) // 1 hour expiry

  if (error || !data) {
  console.error('Signed URL error:', error)
  return NextResponse.json({ error: error?.message || 'Could not generate URL' }, { status: 500 })
}
  return NextResponse.json({ url: data.signedUrl })
}