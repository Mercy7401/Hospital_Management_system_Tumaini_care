import { createContext, useContext, useState } from "react";
import * as api from "./api";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

const KEY = "hms_user";
const DAY = 24 * 60 * 60 * 1000;

function readUser() {
  try {
    const raw = localStorage.getItem(KEY) || sessionStorage.getItem(KEY);
    if (!raw) return null;
    const { user, expires } = JSON.parse(raw);
    if (expires && Date.now() > expires) { localStorage.removeItem(KEY); return null; }
    return user;
  } catch { return null; }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);

  async function signIn(email, password, remember) {
    const u = await api.login(email, password);
    const payload = JSON.stringify({ user: u, expires: remember ? Date.now() + 7 * DAY : null });
    (remember ? localStorage : sessionStorage).setItem(KEY, payload);
    setUser(u);
    return u;
  }

  function signOut() {
    localStorage.removeItem(KEY);
    localStorage.removeItem("access");
    sessionStorage.removeItem(KEY);
    setUser(null);
  }

  return <AuthCtx.Provider value={{ user, signIn, signOut }}>{children}</AuthCtx.Provider>;
}
