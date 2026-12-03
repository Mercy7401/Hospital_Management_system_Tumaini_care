import { useCallback, useEffect, useState } from "react";
import * as api from "../api";

export function useResource(name) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setItems([...(await api.list(name))]);
      setError("");
    } catch {
      setError("Could not load data. Check that the API is running and VITE_API_URL is correct.");
    } finally {
      setLoading(false);
    }
  }, [name]);

  useEffect(() => { load(); }, [load]);

  const add = async (body) => { await api.create(name, body); await load(); };
  const save = async (id, body) => { await api.update(name, id, body); await load(); };

  return { items, loading, error, reload: load, add, save };
}
