import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { postSplash } from "./api";
import { socket } from "./socket";
import { GREETINGS, HOLI_COLORS, randomColor, randomItem } from "./colors";

const MAX_PROJECTILES = 26;
const MAX_SPLASHES = 42;
const MAX_PARTICLES = 80;
const LETTER_COLORS = ["#ff4aa2", "#ffd94d", "#27dfff", "#9f55ff", "#52ff66"];

const easeOut = (t) => 1 - (1 - t) ** 3;

const createSessionId = () => {
  const key = "holi_session";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  localStorage.setItem(key, id);
  return id;
};

const makeBgParticles = (w, h) =>
  Array.from({ length: MAX_PARTICLES }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 1 + Math.random() * 3,
    vy: 8 + Math.random() * 24,
    drift: (Math.random() - 0.5) * 10,
    alpha: 0.1 + Math.random() * 0.35,
    color: HOLI_COLORS[Math.floor(Math.random() * HOLI_COLORS.length)]
  }));

function App() {
  const canvasRef = useRef(null);
  const rafRef = useRef(0);
  const ctxRef = useRef(null);
  const worldRef = useRef({
    width: 0,
    height: 0,
    dpr: 1,
    projectiles: [],
    splashes: [],
    floatingTexts: [],
    bg: [],
    lastTs: 0
  });

  const [musicOn, setMusicOn] = useState(false);
  const [wishVideoOpen, setWishVideoOpen] = useState(false);

  const sessionId = useMemo(() => createSessionId(), []);
  const splashRef = useRef(null);
  const splashPoolRef = useRef([]);
  const splashAudioCtxRef = useRef(null);
  const musicRef = useRef(null);
  const wishVideoRef = useRef(null);

  const resizeCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctxRef.current = ctx;

    worldRef.current.width = width;
    worldRef.current.height = height;
    worldRef.current.dpr = dpr;
    worldRef.current.bg = makeBgParticles(width, height);
  };

  const playSplashSound = () => {
    const pool = splashPoolRef.current;
    const available = pool.find((a) => a.paused || a.ended);

    if (available) {
      available.currentTime = 0;
      available.volume = 0.72;
      available.play().catch(() => {});
      return;
    }

    if (splashRef.current) {
      splashRef.current.currentTime = 0;
      splashRef.current.volume = 0.72;
      splashRef.current.play().catch(() => {});
      return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!splashAudioCtxRef.current) {
      splashAudioCtxRef.current = new AudioContextClass();
    }

    const audioCtx = splashAudioCtxRef.current;
    const bufferSize = 2000;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1700;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, audioCtx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.17);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start();
    src.stop(audioCtx.currentTime + 0.2);
  };

  const maybeVibrate = () => {
    if ("vibrate" in navigator) navigator.vibrate(24);
  };

  const createSplash = (x, y, color) => {
    const baseRadius = 100 + Math.random() * 90;
    const accentColor = randomItem(HOLI_COLORS);
    const droplets = Array.from({ length: 28 }, () => {
      const ang = Math.random() * Math.PI * 2;
      const speed = 160 + Math.random() * 380;
      return {
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 80,
        size: 1.5 + Math.random() * 4,
        age: 0,
        life: 0.8 + Math.random() * 0.9
      };
    });

    const drips = Array.from({ length: 6 }, () => ({
      x: x + (Math.random() - 0.5) * 65,
      y: y + 12 + Math.random() * 20,
      len: 8 + Math.random() * 28,
      age: 0,
      life: 1.2 + Math.random() * 0.8
    }));

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      x,
      y,
      color,
      accentColor,
      age: 0,
      life: 2.2,
      radius: baseRadius,
      rings: Array.from({ length: 2 }, (_, i) => ({
        radius: baseRadius * (0.45 + i * 0.35 + Math.random() * 0.18),
        width: 8 + Math.random() * 10
      })),
      blobs: Array.from({ length: 8 }, () => ({
        angle: Math.random() * Math.PI * 2,
        amp: baseRadius * (0.28 + Math.random() * 0.45),
        size: baseRadius * (0.16 + Math.random() * 0.2),
        phase: Math.random() * Math.PI * 2
      })),
      sparkles: Array.from({ length: 22 }, () => {
        const ang = Math.random() * Math.PI * 2;
        const speed = 80 + Math.random() * 210;
        return {
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 30,
          size: 1 + Math.random() * 2.6,
          age: 0,
          life: 0.65 + Math.random() * 0.9
        };
      }),
      droplets,
      drips
    };
  };

  const addFloatingText = (x, y, color) => {
    worldRef.current.floatingTexts.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      x,
      y,
      text: randomItem(GREETINGS),
      color,
      age: 0,
      life: 2.6
    });
  };

  const emitSplash = (x, y, color, shouldSync = true) => {
    const world = worldRef.current;
    world.splashes.push(createSplash(x, y, color));
    if (world.splashes.length > MAX_SPLASHES) world.splashes.shift();
    addFloatingText(x, y - 18, color);
    playSplashSound();
    maybeVibrate();

    if (shouldSync) {
      postSplash({ x, y, color, sessionId }).catch(() => {});
    }
  };

  const launchProjectile = (targetX, targetY, color = randomColor(), shouldSync = true) => {
    const world = worldRef.current;
    const startX = world.width * 0.5;
    const startY = world.height + 24;

    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.hypot(dx, dy);
    const flight = Math.min(0.95, Math.max(0.45, dist / 1200 + 0.45));
    const gravity = 1800;

    const vx = dx / flight;
    const vy = (dy - 0.5 * gravity * flight * flight) / flight;

    world.projectiles.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      x: startX,
      y: startY,
      vx,
      vy,
      gravity,
      age: 0,
      life: flight,
      rot: 0,
      rotV: (Math.random() - 0.5) * 6,
      size: 26,
      color,
      targetX,
      targetY,
      shouldSync
    });

    if (world.projectiles.length > MAX_PROJECTILES) {
      world.projectiles.shift();
    }
  };

  const drawProjectile = (ctx, p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);

    const grad = ctx.createRadialGradient(-6, -8, 2, 0, 0, p.size);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.18, p.color);
    grad.addColorStop(1, "rgba(0,0,0,0.26)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * 0.62, p.size * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, p.size * 0.62);
    ctx.lineTo(0, p.size * 0.95);
    ctx.stroke();

    ctx.restore();
  };

  const drawSplash = (ctx, s) => {
    const t = Math.min(1, s.age / s.life);
    const k = easeOut(t);
    const alpha = 0.85 * (1 - t);

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    ctx.fillStyle = `${s.color}${Math.floor(alpha * 255).toString(16).padStart(2, "0")}`;

    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius * k, 0, Math.PI * 2);
    ctx.fill();

    for (const b of s.blobs) {
      const wave = 1 + Math.sin(s.age * 8 + b.phase) * 0.08;
      const bx = s.x + Math.cos(b.angle) * b.amp * k * wave;
      const by = s.y + Math.sin(b.angle) * b.amp * k * wave;
      ctx.beginPath();
      ctx.arc(bx, by, b.size * (0.5 + 0.7 * k), 0, Math.PI * 2);
      ctx.fill();
    }

    const accentAlpha = Math.max(0, alpha * 0.65);
    ctx.strokeStyle = `${s.accentColor}${Math.floor(accentAlpha * 255).toString(16).padStart(2, "0")}`;
    for (const ring of s.rings) {
      ctx.lineWidth = ring.width * (1 - t * 0.65);
      ctx.beginPath();
      ctx.arc(s.x, s.y, ring.radius * k, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = "source-over";

    for (const d of s.droplets) {
      const da = Math.max(0, 1 - d.age / d.life);
      ctx.fillStyle = `rgba(255,255,255,${0.2 * da})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `${s.color}${Math.floor(da * 210).toString(16).padStart(2, "0")}`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * 0.74, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const drip of s.drips) {
      const da = Math.max(0, 1 - drip.age / drip.life);
      ctx.strokeStyle = `${s.color}${Math.floor(da * 170).toString(16).padStart(2, "0")}`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(drip.x, drip.y);
      ctx.lineTo(drip.x + Math.sin(drip.age * 5) * 2, drip.y + drip.len * easeOut(Math.min(1, drip.age / drip.life)));
      ctx.stroke();
    }

    for (const sp of s.sparkles) {
      const sa = Math.max(0, 1 - sp.age / sp.life);
      ctx.fillStyle = `rgba(255,255,255,${0.68 * sa})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * (0.6 + 0.55 * sa), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  };

  const drawTextFx = (ctx, fx) => {
    const t = Math.min(1, fx.age / fx.life);
    const alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
    const scale = 0.94 + 0.24 * easeOut(Math.min(1, t));

    ctx.save();
    ctx.translate(fx.x, fx.y - 44 * t);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = "700 24px Sora";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowBlur = 16;
    ctx.shadowColor = fx.color;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(fx.text, 0, 0);

    ctx.restore();
  };

  const drawBackgroundParticles = (ctx) => {
    const world = worldRef.current;
    for (const p of world.bg) {
      ctx.fillStyle = `${p.color}${Math.floor(p.alpha * 255).toString(16).padStart(2, "0")}`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const update = (ts) => {
    const world = worldRef.current;
    const ctx = ctxRef.current;
    if (!ctx) return;

    if (!world.lastTs) world.lastTs = ts;
    const dt = Math.min(0.033, (ts - world.lastTs) / 1000);
    world.lastTs = ts;

    const w = world.width;
    const h = world.height;

    ctx.clearRect(0, 0, w, h);

    for (const p of world.bg) {
      p.y -= p.vy * dt;
      p.x += p.drift * dt;
      if (p.y < -8) {
        p.y = h + 8;
        p.x = Math.random() * w;
      }
      if (p.x < -8) p.x = w + 8;
      if (p.x > w + 8) p.x = -8;
    }
    drawBackgroundParticles(ctx);

    const nextProjectiles = [];
    for (const p of world.projectiles) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotV * dt;

      if (p.age >= p.life || p.y >= p.targetY) {
        emitSplash(p.targetX, p.targetY, p.color, p.shouldSync);
      } else {
        nextProjectiles.push(p);
        drawProjectile(ctx, p);
      }
    }
    world.projectiles = nextProjectiles;

    const nextSplashes = [];
    for (const s of world.splashes) {
      s.age += dt;
      for (const d of s.droplets) {
        d.age += dt;
        d.vy += 620 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
      }
      for (const drip of s.drips) drip.age += dt;
      for (const sp of s.sparkles) {
        sp.age += dt;
        sp.vy += 210 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
      }

      s.droplets = s.droplets.filter((d) => d.age < d.life);
      s.drips = s.drips.filter((d) => d.age < d.life);
      s.sparkles = s.sparkles.filter((sp) => sp.age < sp.life);

      if (s.age < s.life || s.droplets.length || s.drips.length || s.sparkles.length) {
        drawSplash(ctx, s);
        nextSplashes.push(s);
      }
    }
    world.splashes = nextSplashes;

    const nextTexts = [];
    for (const t of world.floatingTexts) {
      t.age += dt;
      if (t.age < t.life) {
        drawTextFx(ctx, t);
        nextTexts.push(t);
      }
    }
    world.floatingTexts = nextTexts;

    rafRef.current = requestAnimationFrame(update);
  };

  useEffect(() => {
    resizeCanvas();
    rafRef.current = requestAnimationFrame(update);

    const onResize = () => resizeCanvas();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    splashRef.current = new Audio("https://cdn.pixabay.com/download/audio/2022/03/15/audio_8fd74fbf8f.mp3?filename=water-splash-199583.mp3");
    splashRef.current.preload = "auto";
    splashPoolRef.current = Array.from({ length: 5 }, () => {
      const a = new Audio("https://cdn.pixabay.com/download/audio/2022/03/15/audio_8fd74fbf8f.mp3?filename=water-splash-199583.mp3");
      a.preload = "auto";
      return a;
    });

    musicRef.current = new Audio("/SONG.m4a");
    musicRef.current.loop = true;
    musicRef.current.volume = 0.28;

    return () => {
      musicRef.current?.pause();
      splashRef.current?.pause();
      splashPoolRef.current.forEach((a) => a.pause());
    };
  }, []);

  useEffect(() => {
    const music = musicRef.current;
    if (!music) return;

    if (musicOn) {
      music.play().catch(() => setMusicOn(false));
    } else {
      music.pause();
      music.currentTime = 0;
    }
  }, [musicOn]);

  useEffect(() => {
    const video = wishVideoRef.current;
    if (!video) return;

    if (wishVideoOpen) {
      video.currentTime = 0;
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [wishVideoOpen]);

  useEffect(() => {
    const onRemoteSplash = (payload) => {
      if (!payload || payload.sessionId === sessionId) return;
      launchProjectile(payload.x, payload.y, payload.color, false);
    };

    socket.on("splash:new", onRemoteSplash);

    return () => {
      socket.off("splash:new", onRemoteSplash);
    };
  }, [sessionId]);

  const handlePointer = (e) => {
    if (e.target.closest(".hero-panel")) return;
    launchProjectile(e.clientX, e.clientY, randomColor(), true);
  };

  const renderColorfulText = (text, keyPrefix) =>
    [...text].map((char, index) => (
      <span
        key={`${keyPrefix}-${index}-${char}`}
        className="rainbow-letter"
        style={{ color: LETTER_COLORS[index % LETTER_COLORS.length] }}
      >
        {char === " " ? "\u00A0" : char}
      </span>
    ));

  const toggleWishVideo = async () => {
    if (wishVideoOpen) {
      setWishVideoOpen(false);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      return;
    }

    setWishVideoOpen(true);
    requestAnimationFrame(async () => {
      const video = wishVideoRef.current;
      if (!video) return;

      try {
        if (video.requestFullscreen) {
          await video.requestFullscreen();
        } else if (video.webkitEnterFullscreen) {
          video.webkitEnterFullscreen();
        }
      } catch {
        // Fallback to inline player if fullscreen is blocked.
      }

      video.currentTime = 0;
      video.play().catch(() => {});
    });
  };

  return (
    <div className="app" onPointerDown={handlePointer}>
      <canvas ref={canvasRef} className="celebration-canvas" aria-hidden="true" />

      <div className="controls controls-top-left" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="icon-btn"
          aria-label={musicOn ? "Turn music off" : "Turn music on"}
          title={musicOn ? "Music on" : "Music off"}
          onClick={() => setMusicOn((v) => !v)}
        >
          {musicOn ? "\u{1F3B5}" : "\u{1F3B6}"}
        </button>
      </div>

      <section className="hero-panel">
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
        >
          {renderColorfulText("Happy Holi 🎉", "title")}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1 }}
        >
          {renderColorfulText("Click anywhere and spread the colors of joy!", "subtitle")}
        </motion.p>

        <div className="wish-video-block" onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="wish-video-btn"
            onClick={toggleWishVideo}
          >
            {renderColorfulText(wishVideoOpen ? "Close Wish Video" : "Play Wish Video", "wish-video")}
          </button>

          {wishVideoOpen && (
            <div className="wish-video-wrap">
              <video
                ref={wishVideoRef}
                className="wish-video"
                controls
                playsInline
                preload="metadata"
                src="/WISH%20VID.mp4"
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default App;
