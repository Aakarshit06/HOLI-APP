import { Router } from "express";
import { addSplash, addWish, getStats, getWishes } from "../store/dataStore.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ ok: true, service: "holi-premium-api" });
});

router.get("/stats", (_req, res) => {
  res.json({ success: true, stats: getStats() });
});

router.post("/splashes", (req, res) => {
  const { x, y, color, sessionId } = req.body || {};
  if (typeof x !== "number" || typeof y !== "number" || typeof color !== "string") {
    return res.status(400).json({ success: false, error: "x, y and color are required" });
  }

  const splash = addSplash({ x, y, color, sessionId });
  req.app.get("io").emit("splash:new", splash);
  return res.status(201).json({ success: true, splash });
});

router.get("/wishes", (_req, res) => {
  res.json({ success: true, wishes: getWishes() });
});

router.post("/wishes", (req, res) => {
  const { name, message } = req.body || {};
  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ success: false, error: "message is required" });
  }

  const wish = addWish({ name, message });
  req.app.get("io").emit("wish:new", wish);
  return res.status(201).json({ success: true, wish });
});

export default router;