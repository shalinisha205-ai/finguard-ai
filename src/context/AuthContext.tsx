import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

export const DEMO_EMAIL = 'demo@finguard.app';
export const DEMO_PASSWORD = 'demo1234';

interface AuthState {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  signInDemo: () => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? friendly(error.message) : null };
  }

  async function signUp(email: string, password: string, name: string) {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name } } });
    if (error) return { error: friendly(error.message) };
    if (data.user && data.session) {
      await supabase.from('user_preferences').upsert({
        user_id: data.user.id, display_name: name,
      }, { onConflict: 'user_id' });
    }
    return { error: null };
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  async function signInDemo() {
    return signIn(DEMO_EMAIL, DEMO_PASSWORD);
  }

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, signInDemo }}>
      {children}
    </AuthContext.Provider>
  );
}

function friendly(msg: string): string {
  if (msg.includes('Invalid login')) return 'Incorrect email or password.';
  if (msg.includes('already registered') || msg.includes('already been registered')) return 'An account with this email already exists. Try signing in.';
  if (msg.includes('Password should be')) return 'Password must be at least 6 characters.';
  if (msg.includes('rate limit')) return 'Too many attempts. Please wait a moment and try again.';
  return msg;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
