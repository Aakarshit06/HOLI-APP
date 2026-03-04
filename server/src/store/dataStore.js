import fs from "node:fs";
import path from "node:path";

const dataPath = path.resolve(process.cwd(), "data", "data.json");

const defaultData = {
  splashCount: 0,
  wishes: []
};

const ensureDataFile = () => {
  const dir = path.dirname(dataPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(dataPath)) fs.writeFileSync(dataPath, JSON.stringify(defaultData, null, 2));
};

const loadData = () => {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(dataPath, "utf-8");
    const parsed = JSON.parse(raw);
    return {
      splashCount: Number(parsed.splashCount || 0),
      wishes: Array.isArray(parsed.wishes) ? parsed.wishes : []
    };
  } catch {
    return { ...defaultData };
  }
};

const saveData = (data) => {
  fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
};

let cache = loadData();

export const getStats = () => ({
  splashCount: cache.splashCount,
  wishesCount: cache.wishes.length
});

export const addSplash = ({ x, y, color, sessionId }) => {
  cache.splashCount += 1;
  saveData(cache);
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    x,
    y,
    color,
    sessionId: sessionId || null,
    createdAt: new Date().toISOString()
  };
};

export const addWish = ({ name, message }) => {
  const wish = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: (name || "Anonymous").trim().slice(0, 40),
    message: message.trim().slice(0, 200),
    createdAt: new Date().toISOString()
  };

  cache.wishes.unshift(wish);
  cache.wishes = cache.wishes.slice(0, 120);
  saveData(cache);
  return wish;
};

export const getWishes = () => cache.wishes;