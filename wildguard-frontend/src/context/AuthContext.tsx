import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'

export interface User {
  id: string
  name: string
  role: 'ranger' | 'officer'
  rangerId?: string
  badge?: string
}

interface AuthContextType {
  user: User | null
  login: (user: User) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: () => {},
  logout: () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('wildguard_user')
    return saved ? JSON.parse(saved) : null
  })

  const login = (u: User) => {
    setUser(u)
    localStorage.setItem('wildguard_user', JSON.stringify(u))
  }

  const logout = () => {
    setUser(null)
    localStorage.removeItem('wildguard_user')
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
