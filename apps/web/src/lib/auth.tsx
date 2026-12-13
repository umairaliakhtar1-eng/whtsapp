import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AuthSession, OrgSummary, RegisterInput, UserDto } from "@wa/shared";
import { api, clearToken, setToken } from "./api";

const SESSION_KEY = "wa_session";

interface StoredSession {
  user: UserDto;
  orgs: OrgSummary[];
  activeOrgId: string;
}

interface AuthContextValue {
  user: UserDto | null;
  orgs: OrgSummary[];
  activeOrgId: string | null;
  activeOrg: OrgSummary | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  switchOrg: (orgId: string) => Promise<void>;
  createOrg: (name: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStored(): StoredSession | null {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function writeStored(session: StoredSession | null) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

function applySession(session: AuthSession) {
  setToken(session.token);
  writeStored({
    user: session.user,
    orgs: session.orgs,
    activeOrgId: session.activeOrgId,
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const stored = readStored();
  const [user, setUser] = useState<UserDto | null>(stored?.user ?? null);
  const [orgs, setOrgs] = useState<OrgSummary[]>(stored?.orgs ?? []);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(stored?.activeOrgId ?? null);
  const [ready, setReady] = useState(false);

  const persist = useCallback((next: StoredSession | null) => {
    setUser(next?.user ?? null);
    setOrgs(next?.orgs ?? []);
    setActiveOrgId(next?.activeOrgId ?? null);
    writeStored(next);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get<{
        user: UserDto;
        orgs: OrgSummary[];
        activeOrgId: string;
      }>("/auth/me");
      persist({ user: me.user, orgs: me.orgs, activeOrgId: me.activeOrgId });
    } catch {
      clearToken();
      persist(null);
    }
  }, [persist]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!readStored()) {
        if (!cancelled) setReady(true);
        return;
      }
      await refresh();
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await api.post<AuthSession>("/auth/login", { email, password });
      applySession(session);
      persist({
        user: session.user,
        orgs: session.orgs,
        activeOrgId: session.activeOrgId,
      });
    },
    [persist],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const session = await api.post<AuthSession>("/auth/register", input);
      applySession(session);
      persist({
        user: session.user,
        orgs: session.orgs,
        activeOrgId: session.activeOrgId,
      });
    },
    [persist],
  );

  const switchOrg = useCallback(
    async (orgId: string) => {
      const res = await api.post<{ token: string; activeOrgId: string }>(
        "/auth/switch-org",
        { orgId },
      );
      setToken(res.token);
      persist({ user: user!, orgs, activeOrgId: res.activeOrgId });
    },
    [persist, user, orgs],
  );

  const createOrg = useCallback(
    async (name: string) => {
      const res = await api.post<{
        token: string;
        activeOrgId: string;
        org: OrgSummary;
      }>("/orgs", { name });
      setToken(res.token);
      const nextOrgs = orgs.some((o) => o.id === res.org.id) ? orgs : [...orgs, res.org];
      persist({ user: user!, orgs: nextOrgs, activeOrgId: res.activeOrgId });
    },
    [persist, user, orgs],
  );

  const logout = useCallback(() => {
    clearToken();
    persist(null);
  }, [persist]);

  const activeOrg = useMemo(
    () => orgs.find((o) => o.id === activeOrgId) ?? null,
    [orgs, activeOrgId],
  );

  const value: AuthContextValue = {
    user,
    orgs,
    activeOrgId,
    activeOrg,
    ready,
    login,
    register,
    logout,
    switchOrg,
    createOrg,
    refresh,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
