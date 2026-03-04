import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";
import apiRoutes from "./routes/api.js";

dotenv.config();

const app = express();
const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

app.set("io", io);
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "200kb" }));

app.use("/api", apiRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: "Not Found" });
});

io.on("connection", () => {});

const port = Number(process.env.PORT) || 5000;
server.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});