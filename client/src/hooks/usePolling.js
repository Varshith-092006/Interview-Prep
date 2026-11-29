import { useEffect, useState } from "react";
import api from "../services/api";

// Repeatedly GETs `url` until `isDone(data)` is true — used for work that runs in the
// background on the server (resume analysis, interview grading).
//   const { data, restart } = usePolling(`/feedback/${id}`, { isDone: (d) => d.status !== "pending" });
// Pass url = null to stay idle. `restart()` starts polling again (e.g. after a retry).
export default function usePolling(url, { isDone, interval = 2500 }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(url));
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let timer;

    const load = async () => {
      try {
        const res = await api.get(url);
        if (cancelled) return;
        setData(res.data);
        setLoading(false);
        if (!isDone(res.data)) timer = setTimeout(load, interval);
      } catch (error) {
        console.error(error);
        if (cancelled) return;
        setLoading(false);
        timer = setTimeout(load, interval * 2); // server hiccup: try again a bit later
      }
    };
    load();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // `isDone` and `interval` are fixed per call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, round]);

  return { data, setData, loading, restart: () => setRound((r) => r + 1) };
}
