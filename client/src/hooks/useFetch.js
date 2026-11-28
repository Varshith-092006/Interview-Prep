import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../services/api";

// Loads data from a GET endpoint when the component mounts (or the URL changes).
//   const { data, setData, loading } = useFetch("/interviews", (res) => res.interviews);
export default function useFetch(url, select = (res) => res, errorMessage = "Failed to load data") {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false; // ignore the response if the user already left the page

    api
      .get(url)
      .then((res) => !cancelled && setData(select(res.data)))
      .catch((error) => {
        console.error(error);
        if (!cancelled) toast.error(errorMessage);
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
    // `select` and `errorMessage` are fixed per call site, so only the URL matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  return { data, setData, loading };
}
