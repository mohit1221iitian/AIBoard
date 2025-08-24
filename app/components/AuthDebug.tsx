'use client'

import { useAuth } from '@/app/contexts/AuthContext'
import { supabase } from '@/app/lib/supabase'

export default function AuthDebug() {
  const { user, loading } = useAuth()

  const checkAuthStatus = async () => {
    if (!supabase) {
      alert('Supabase not configured')
      return
    }

    const { data: { session }, error } = await supabase.auth.getSession()
    
    if (error) {
      alert(`Session error: ${error.message}`)
      return
    }

    if (session) {
      alert(`Logged in as: ${session.user.email}`)
    } else {
      alert('No active session')
    }
  }

  if (!supabase) {
    return (
      <div className="fixed bottom-4 right-4 bg-yellow-100 border border-yellow-400 text-yellow-800 px-4 py-2 rounded-lg text-sm">
        🔧 Supabase not configured
      </div>
    )
  }

  return (
    <div className="fixed bottom-4 right-4 bg-blue-100 border border-blue-400 text-blue-800 px-4 py-2 rounded-lg text-sm">
      <div>🔧 Auth Debug</div>
      <div>Loading: {loading ? 'Yes' : 'No'}</div>
      <div>User: {user ? user.email : 'None'}</div>
      <button 
        onClick={checkAuthStatus}
        className="mt-2 px-2 py-1 bg-blue-500 text-white rounded text-xs hover:bg-blue-600"
      >
        Check Session
      </button>
    </div>
  )
}


