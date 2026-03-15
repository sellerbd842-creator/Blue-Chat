import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  createdAt: number;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<{ error?: string }>;
  signup: (
    username: string,
    password: string,
    displayName: string,
    avatar: string
  ) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function usernameToId(username: string): string {
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    const c = username.charCodeAt(i);
    hash = (hash << 5) - hash + c;
    hash |= 0;
  }
  return Math.abs(hash).toString(36) + username.slice(0, 4).toLowerCase();
}

function hashPassword(password: string): string {
  let hash = 5381;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) + hash + password.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16);
}

const USERS_KEY = "auth:users";
const SESSION_KEY = "auth:session";

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  passwordHash: string;
  createdAt: number;
}

async function getStoredUsers(): Promise<Record<string, StoredUser>> {
  try {
    const raw = await AsyncStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function saveStoredUsers(users: Record<string, StoredUser>): Promise<void> {
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));
}

async function registerWithServer(u: AuthUser): Promise<void> {
  try {
    const domain = process.env.EXPO_PUBLIC_DOMAIN || "";
    const protocol = domain.startsWith("localhost") ? "http" : "https";
    await fetch(`${protocol}://${domain}/api/users/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: u.id,
        username: u.username,
        name: u.displayName,
        avatar: u.avatar,
      }),
    });
  } catch {
    // network errors are non-fatal
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const session = await AsyncStorage.getItem(SESSION_KEY);
        if (session) {
          const parsed: AuthUser = JSON.parse(session);
          setUser(parsed);
          registerWithServer(parsed);
        }
      } catch {
        // no session
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = useCallback(
    async (username: string, password: string): Promise<{ error?: string }> => {
      const key = username.toLowerCase().trim();
      if (!key || !password) return { error: "Please fill in all fields." };

      const users = await getStoredUsers();
      const stored = users[key];
      if (!stored) return { error: "No account found with that username." };

      if (stored.passwordHash !== hashPassword(password))
        return { error: "Incorrect password." };

      const authUser: AuthUser = {
        id: stored.id,
        username: stored.username,
        displayName: stored.displayName,
        avatar: stored.avatar,
        createdAt: stored.createdAt,
      };
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(authUser));
      setUser(authUser);
      registerWithServer(authUser);
      return {};
    },
    []
  );

  const signup = useCallback(
    async (
      username: string,
      password: string,
      displayName: string,
      avatar: string
    ): Promise<{ error?: string }> => {
      const key = username.toLowerCase().trim();
      if (!key || !password || !displayName)
        return { error: "Please fill in all fields." };
      if (key.length < 3) return { error: "Username must be at least 3 characters." };
      if (password.length < 4) return { error: "Password must be at least 4 characters." };
      if (!/^[a-zA-Z0-9_]+$/.test(key))
        return { error: "Username can only contain letters, numbers, and underscores." };

      const users = await getStoredUsers();
      if (users[key]) return { error: "That username is already taken." };

      const newUser: StoredUser = {
        id: usernameToId(key),
        username: key,
        displayName: displayName.trim(),
        avatar,
        passwordHash: hashPassword(password),
        createdAt: Date.now(),
      };
      users[key] = newUser;
      await saveStoredUsers(users);

      const authUser: AuthUser = {
        id: newUser.id,
        username: newUser.username,
        displayName: newUser.displayName,
        avatar: newUser.avatar,
        createdAt: newUser.createdAt,
      };
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(authUser));
      setUser(authUser);
      registerWithServer(authUser);
      return {};
    },
    []
  );

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const updateDisplayName = useCallback(
    async (name: string) => {
      if (!user) return;
      const updated = { ...user, displayName: name };
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updated));
      const users = await getStoredUsers();
      if (users[user.username]) {
        users[user.username].displayName = name;
        await saveStoredUsers(users);
      }
      setUser(updated);
      registerWithServer(updated);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, signup, logout, updateDisplayName }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
