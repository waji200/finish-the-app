import { supabase } from '../lib/supabase'

export default function Account() {
  const login = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) await supabase.auth.signUp({ email, password })
  }
  return <form onSubmit={(e) => { e.preventDefault(); login('a', 'b') }}><button>Log in</button></form>
}
