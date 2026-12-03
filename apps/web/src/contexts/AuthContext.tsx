import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

interface Merchant {
  id: string;
  organizationName: string;
  businessEmail: string;
  businessPhone: string;
  businessCategory: string;
  subscriptionStatus: string;
  accountStatus: string;
}

interface AuthContextType {
  user: User | null;
  merchant: Merchant | null;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (payload: any) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('easypay_access_token');
    if (token) {
      api.auth.getMe()
        .then((data: any) => {
          setUser(data.user);
          setMerchant(data.merchant);
        })
        .catch(() => {
          localStorage.removeItem('easypay_access_token');
          localStorage.removeItem('easypay_refresh_token');
        })
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, pass: string) => {
    const res: any = await api.auth.login({ email, password: pass });
    localStorage.setItem('easypay_access_token', res.accessToken);
    localStorage.setItem('easypay_refresh_token', res.refreshToken);
    setUser(res.user);
    setMerchant(res.merchant);
  };

  const register = async (payload: any) => {
    const res: any = await api.auth.register(payload);
    localStorage.setItem('easypay_access_token', res.accessToken);
    localStorage.setItem('easypay_refresh_token', res.refreshToken);
    setUser(res.user);
    setMerchant(res.merchant);
  };

  const logout = () => {
    localStorage.removeItem('easypay_access_token');
    localStorage.removeItem('easypay_refresh_token');
    setUser(null);
    setMerchant(null);
  };

  return (
    <AuthContext.Provider value={{ user, merchant, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
