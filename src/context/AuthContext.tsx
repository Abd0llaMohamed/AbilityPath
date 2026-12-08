import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type User = {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  role: string;
  isDoctor?: boolean;
  accountType?: string;
  specialization?: string;
  phone?: string;
  workingHours?: { start: string; end: string };
};

type AuthContextType = {
  user: User | null;
  login: (user: User, token: string) => void;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem('user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const checkAuth = async () => {
      const storedUser = localStorage.getItem('user');
      const token = localStorage.getItem('token');

      if (storedUser && token) {
        try {
          const res = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const payload = await res.json();
            if (payload?.data) {
              const serverUser = payload.data;
              const syncedUser: User = {
                _id: (serverUser._id || serverUser.id)?.toString(),
                id: (serverUser._id || serverUser.id)?.toString(),
                name: serverUser.name,
                email: serverUser.email,
                role: serverUser.role,
                isDoctor: Boolean(
                  serverUser.isDoctor ||
                    serverUser.role === 'Medical Expert' ||
                    serverUser.accountType === 'doctor'
                ),
                accountType:
                  serverUser.accountType ||
                  (serverUser.role === 'Admin'
                    ? 'admin'
                    : serverUser.role === 'Medical Expert'
                    ? 'doctor'
                    : 'parent'),
                specialization: serverUser.specialization,
                phone: serverUser.phone,
                workingHours: serverUser.workingHours
              };
              setUser(syncedUser);
              localStorage.setItem('user', JSON.stringify(syncedUser));
            } else {
              setUser(JSON.parse(storedUser));
            }
          } else {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            setUser(null);
          }
        } catch (err) {
          console.error('Failed to verify session', err);
        }
      } else if (storedUser) {
        localStorage.removeItem('user');
        setUser(null);
      }
    };

    checkAuth();
  }, []);

  const login = (userData: User, token: string) => {
    const normalized: User = {
      ...userData,
      _id: userData._id || userData.id,
      id: userData.id || userData._id
    };
    setUser(normalized);
    localStorage.setItem('user', JSON.stringify(normalized));
    localStorage.setItem('token', token);
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
    } catch (err) {
      console.error(err);
    }
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  };

  const updateUser = (updates: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...updates };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
