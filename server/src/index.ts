import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import cors from 'cors';
import { Server } from 'socket.io';
import authRoutes from './routes/auth.js';
import gamesRoutes from './routes/games.js';
import puzzlesRoutes from './routes/puzzles.js';
import { setupSocketServer } from './socket/gameManager.js';

const PORT = Number(process.env.PORT) || 3001;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const ALLOWED_ORIGINS = [CLIENT_URL, 'http://localhost:5173', 'http://localhost:5174'];

const app = express();
app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api', gamesRoutes);
app.use('/api/puzzles', puzzlesRoutes);

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

setupSocketServer(io);

server.listen(PORT, () => {
  console.log(`Alyxia Chess server running on http://localhost:${PORT}`);
});
