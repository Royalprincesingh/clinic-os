import axios from 'axios';
import {setPlatformToken,clearPlatformToken} from '@/lib/platformSession';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AuthUser, UserRole } from '@clinic-os/shared-types';
import { getPermissionsForRole } from '@clinic-os/permissions';

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  csrfToken: string | null;
  rememberMe: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;

  setSession: (user: AuthUser, tokens: AuthTokens, csrfToken?: string) => void;
  setTokens: (tokens: AuthTokens) => void;
  setCsrfToken: (token: string | null) => void;
  updateUser: (patch: Partial<AuthUser>) => void;
  clearSession: () => void;

  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<string | null>;
}

const API_BASE_URL = import.meta.env.VITE_API_URL ?? '/api/v1';

const rawAuthHttp = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

function normalizeUserPermissions(user: AuthUser): AuthUser {
  if (Array.isArray(user.permissions)) {
    return user;
  }
  const rolePermissions = getPermissionsForRole((user.role ?? 'staff') as UserRole);
  return {
    ...user,
    permissions: [...rolePermissions]
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      csrfToken: null,
      rememberMe: true,
      isAuthenticated: false,
      isLoading: false,

      setSession: (user, tokens, csrfToken) => {
        const normalizedUser = normalizeUserPermissions(user);
        set({
          user: normalizedUser,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken ?? get().refreshToken,
          ...(csrfToken ? { csrfToken } : {}),
          isAuthenticated: true
        });
      },

      setTokens: (tokens) => {
        set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken ?? get().refreshToken,
          isAuthenticated: Boolean(tokens.accessToken)
        });
      },

      setCsrfToken: (csrfToken) => set({ csrfToken }),

      updateUser: (patch) => {
        const current = get().user;
        if (!current) return;
        set({ user: normalizeUserPermissions({ ...current, ...patch }) });
      },

      clearSession: () => {
        localStorage.removeItem('clinic-os-token');
        localStorage.removeItem('clinic-os-user');
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          csrfToken: null,
          isAuthenticated: false
        });
      },

      login: async (credentials) => {
        set({ isLoading: true });
        try {
          const response = await rawAuthHttp.post<{
            success: boolean;
            data: {
              user: AuthUser;
              tokens: AuthTokens;
              csrfToken?: string;
            };
            message?: string;
          }>('/auth/login', {
            email: credentials.email,
            password: credentials.password
          });

          const payload = response.data?.data;
          if (!payload?.user || !payload?.tokens?.accessToken) {
            throw new Error(response.data?.message ?? 'Invalid login response from server');
          }

          const normalizedUser = normalizeUserPermissions(payload.user);
          set({
            user: normalizedUser,
            accessToken: payload.tokens.accessToken,
            refreshToken: payload.tokens.refreshToken ?? null,
            csrfToken: payload.csrfToken ?? null,
            rememberMe: credentials.rememberMe ?? true,
            isAuthenticated: true,
            isLoading: false
          });

          return normalizedUser;
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: async () => {
        const { accessToken, refreshToken, csrfToken } = get();
        try {
          await rawAuthHttp.post(
            '/auth/logout',
            refreshToken ? { refreshToken } : {},
            {
              headers: {
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                ...(csrfToken ? { 'x-csrf-token': csrfToken } : {})
              }
            }
          );
        } catch {
          // Proceed with local session clearing even if server revocation fails
        } finally {
          get().clearSession();
        }
      },

      refresh: async () => {
        const { refreshToken, csrfToken } = get();
        try {
          const response = await rawAuthHttp.post<{
            success: boolean;
            data: AuthTokens;
          }>(
            '/auth/refresh',
            refreshToken ? { refreshToken } : {},
            {
              headers: {
                ...(csrfToken ? { 'x-csrf-token': csrfToken } : {})
              }
            }
          );

          const tokens = response.data?.data;
          if (!tokens?.accessToken) {
            get().clearSession();
            return null;
          }

          set({
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken ?? refreshToken,
            isAuthenticated: true
          });
          return tokens.accessToken;
        } catch {
          get().clearSession();
          return null;
        }
      }
    }),
    {
      name: 'clinic-os-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        csrfToken: state.csrfToken,
        rememberMe: state.rememberMe,
        isAuthenticated: state.isAuthenticated
      })
    }
  )
);

export async function unifiedLogin(credentials:LoginCredentials):Promise<{role:'super_admin'}|{role:'clinic';user:AuthUser}>{
 const response=await rawAuthHttp.post<{success:boolean;data:{role?:string;platform?:{token:string};user?:AuthUser;tokens?:AuthTokens;csrfToken?:string}}>('/auth/login',{email:credentials.email,password:credentials.password});
 const p=response.data.data;
 if(p.role==='super_admin'&&p.platform?.token){useAuthStore.getState().clearSession();setPlatformToken(p.platform.token);return {role:'super_admin'};}
 if(!p.user||!p.tokens?.accessToken)throw Error('Invalid login response');
 clearPlatformToken();useAuthStore.getState().clearSession();useAuthStore.getState().setSession(p.user,p.tokens,p.csrfToken);useAuthStore.setState({rememberMe:credentials.rememberMe??true});return {role:'clinic',user:normalizeUserPermissions(p.user)};
}
