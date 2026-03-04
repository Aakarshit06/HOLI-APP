const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const fetchStats = async () => {
  const res = await fetch(`${API_URL}/api/stats`);
  if (!res.ok) throw new Error("stats request failed");
  return res.json();
};

export const postSplash = async (payload) => {
  const res = await fetch(`${API_URL}/api/splashes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("splash save failed");
  return res.json();
};

export const fetchWishes = async () => {
  const res = await fetch(`${API_URL}/api/wishes`);
  if (!res.ok) throw new Error("wishes request failed");
  return res.json();
};

export const postWish = async (payload) => {
  const res = await fetch(`${API_URL}/api/wishes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("wish save failed");
  return res.json();
};