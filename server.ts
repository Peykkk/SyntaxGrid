import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import nodemailer from 'nodemailer';
import { WebSocket, WebSocketServer } from 'ws';
import { selectBattleChallenges, type BattleChallenge } from './src/data/battleChallenges';
import type {
  BattleChallengePayload,
  BattlePlayerState,
  BattleRoomState,
  MultiplayerMode,
  RoomSummary,
} from './src/data/types';
import { evaluateBattleSubmission, type BattleSubmissionPayload } from './src/game/battleEvaluator';
import {
  buildVerificationEmailContent,
  createEmailCodeStore,
  createIpRateLimiter,
  createPreSignupTokenStore,
} from './src/lib/emailCodeStore';
import { createScoringStore } from './src/lib/serverScoring';

interface ClientMeta {
  id: string;
  socket: WebSocket;
  roomCode: string | null;
  uid: string;
  authenticated: boolean;
  name: string;
  avatarColor: string;
  msgCount: number;
  windowStart: number;
  lastRoomCreateAt: number;
  isAlive: boolean;
}

interface InternalRoom {
  roomCode: string;
  mode: MultiplayerMode;
  status: BattleRoomState['status'];
  vsBot: boolean;
  players: Map<string, BattlePlayerState>;
  challenges: BattleChallenge[];
  currentIndex: number;
  roundStartedAt: number;
  roundDurationMs: number;
  countdown: number;
  roundResult: BattleRoomState['roundResult'];
  winnerUid: string | null;
  timers: NodeJS.Timeout[];
  botTimers: NodeJS.Timeout[];
  createdAt: number;
}

const PORT = Number(process.env.PORT) || 3000;
const REVEAL_DURATION_MS = 3800;
const MAX_ROOMS = 60;
const MAX_CLIENTS = 200;
const ROOM_CREATE_COOLDOWN_MS = 3000;
const MAX_DECISION_KEYS = 20;
const VALID_MODES = new Set<MultiplayerMode>(['cybersecurity', 'programming', 'database', 'mixed']);

const rooms = new Map<string, InternalRoom>();
const clients = new Map<string, ClientMeta>();
const lobbySubscribers = new Set<string>();
const emailCodeStore = createEmailCodeStore();
const scoringSecret = process.env.SCORING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const preSignupTokenStore = createPreSignupTokenStore(scoringSecret);
const preSignupSendIpLimiter = createIpRateLimiter({ maxRequests: 12, windowMs: 60 * 60 * 1000 });
const preSignupVerifyIpLimiter = createIpRateLimiter({ maxRequests: 30, windowMs: 60 * 60 * 1000 });
const scoringStore = createScoringStore(scoringSecret);

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

function loadFirebaseApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiKey?: unknown };
    return typeof raw.apiKey === 'string' && raw.apiKey.length > 0 ? raw.apiKey : null;
  } catch {
    return null;
  }
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

function getEmailDeliveryProvider(): 'smtp' | 'resend' | null {
  if (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS) {
    return 'smtp';
  }
  if (process.env.RESEND_API_KEY?.trim()) {
    return 'resend';
  }
  return null;
}

async function verifyFirebaseIdToken(rawToken: unknown): Promise<VerifiedFirebaseUser | null> {
  if (typeof rawToken !== 'string' || !FIREBASE_API_KEY) return null;
  const idToken = rawToken.trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        displayName?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email) return null;
    return {
      uid: user.localId,
      email: user.email.trim().toLowerCase(),
      displayName: (user.displayName ?? '').trim().slice(0, 40),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

async function verifyFirebaseBearerToken(req: express.Request): Promise<VerifiedFirebaseUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return verifyFirebaseIdToken(authHeader.slice(7));
}

class EmailDeliveryError extends Error {
  public readonly userMessage: string;
  public readonly errorCode: string;
  public readonly provider: 'smtp' | 'resend';
  public readonly details: { code?: string; responseCode?: number; command?: string; status?: number };

  constructor(params: {
    provider: 'smtp' | 'resend';
    errorCode: string;
    userMessage: string;
    details?: { code?: string; responseCode?: number; command?: string; status?: number };
  }) {
    super(params.errorCode);
    this.provider = params.provider;
    this.errorCode = params.errorCode;
    this.userMessage = params.userMessage;
    this.details = params.details ?? {};
  }
}

function classifySmtpError(err: unknown): EmailDeliveryError {
  const e = (err ?? {}) as { code?: unknown; responseCode?: unknown; command?: unknown };
  const code = typeof e.code === 'string' ? e.code : undefined;
  const responseCode = typeof e.responseCode === 'number' ? e.responseCode : undefined;
  const command = typeof e.command === 'string' ? e.command : undefined;
  const details = { code, responseCode, command };

  if (code === 'EAUTH' || responseCode === 535 || responseCode === 534 || responseCode === 530) {
    return new EmailDeliveryError({
      provider: 'smtp',
      errorCode: 'EMAIL_AUTH_FAILED',
      userMessage: 'Email server login failed. Please check the mail server credentials and App Password.',
      details,
    });
  }
  if (
    code === 'ETIMEDOUT' ||
    code === 'ESOCKET' ||
    code === 'ECONNECTION' ||
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'EHOSTUNREACH' ||
    code === 'EENVELOPE'
  ) {
    return new EmailDeliveryError({
      provider: 'smtp',
      errorCode: 'EMAIL_CONNECT_FAILED',
      userMessage: 'Could not connect to the email server right now. Check mail host/port settings and try again.',
      details,
    });
  }
  if (responseCode === 421 || responseCode === 450 || responseCode === 451 || responseCode === 454 || responseCode === 550) {
    return new EmailDeliveryError({
      provider: 'smtp',
      errorCode: 'EMAIL_RATE_OR_POLICY',
      userMessage: 'The email server temporarily rejected the message. Please try again in a few minutes.',
      details,
    });
  }
  return new EmailDeliveryError({
    provider: 'smtp',
    errorCode: 'EMAIL_SEND_FAILED',
    userMessage: 'Could not send the verification code email right now. Please try again shortly.',
    details,
  });
}

async function deliverVerificationCodeEmail(params: {
  to: string;
  code: string;
  displayName?: string;
}): Promise<{ delivered: boolean; provider: 'smtp' | 'resend' | null; error?: string }> {
  const provider = getEmailDeliveryProvider();
  if (!provider) {
    return { delivered: false, provider: null, error: 'Email delivery service is not configured yet.' };
  }

  const content = buildVerificationEmailContent({
    code: params.code,
    displayName: params.displayName,
  });

  if (provider === 'smtp') {
    const host = process.env.SMTP_HOST!.trim();
    const port = Number(process.env.SMTP_PORT) || 587;
    const isGmail = /(^|\.)(gmail|googlemail)\.com$/i.test(host);
    const secure = port === 465 || (process.env.SMTP_SECURE?.trim().toLowerCase() === 'true' && port !== 587);
    const user = process.env.SMTP_USER!.trim();
    const rawPass = process.env.SMTP_PASS!.trim();
    const pass = isGmail ? rawPass.replace(/\s+/g, '') : rawPass;
    const from = process.env.EMAIL_FROM?.trim() || user;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !secure && port === 587,
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    try {
      await transporter.sendMail({
        from,
        to: params.to,
        subject: content.subject,
        text: content.text,
        html: content.html,
      });
      return { delivered: true, provider: 'smtp' };
    } catch (err) {
      throw classifySmtpError(err);
    }
  }

  const from = process.env.EMAIL_FROM?.trim() || 'SyntaxGrid <onboarding@resend.dev>';
  let res: Response;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: content.subject,
        text: content.text,
        html: content.html,
      }),
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : undefined;
    throw new EmailDeliveryError({
      provider: 'resend',
      errorCode: 'EMAIL_CONNECT_FAILED',
      userMessage: 'Could not reach the email delivery provider right now. Please try again shortly.',
      details: { code },
    });
  }

  if (!res.ok) {
    if (res.status === 401) {
      throw new EmailDeliveryError({
        provider: 'resend',
        errorCode: 'EMAIL_AUTH_FAILED',
        userMessage: 'Email provider authentication failed. Check the API key configuration.',
        details: { status: res.status },
      });
    }
    if (res.status === 403) {
      throw new EmailDeliveryError({
        provider: 'resend',
        errorCode: 'EMAIL_SENDER_BLOCKED',
        userMessage: 'The email provider blocked sending to this address. Verify the sending domain before emailing external users.',
        details: { status: res.status },
      });
    }
    throw new EmailDeliveryError({
      provider: 'resend',
      errorCode: 'EMAIL_SEND_FAILED',
      userMessage: 'Could not send the verification code email right now. Please try again shortly.',
      details: { status: res.status },
    });
  }
  return { delivered: true, provider: 'resend' };
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Operative';
  const cleaned = raw.replace(/[^\w\s.\-]/g, '').trim().slice(0, 28);
  return cleaned.length >= 2 ? cleaned : 'Operative';
}

function sanitizeColor(raw: unknown): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return '#06b6d4';
}

function isAllowedWebSocketOrigin(origin: string | undefined, hostHeader: string | undefined): boolean {
  // Non-browser clients without an Origin header are allowed; browsers always send Origin
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') return false;
    if (hostHeader && parsedOrigin.host.toLowerCase() === hostHeader.toLowerCase()) return true;
    const configuredAppUrl = process.env.APP_URL?.trim();
    if (configuredAppUrl) {
      const parsedApp = new URL(configuredAppUrl);
      if (parsedOrigin.host.toLowerCase() === parsedApp.host.toLowerCase()) return true;
    }
    return false;
  } catch {
    return false;
  }
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function clearRoomTimers(room: InternalRoom): void {
  for (const t of room.timers) clearTimeout(t);
  room.timers = [];
  for (const t of room.botTimers) clearTimeout(t);
  room.botTimers = [];
}

function getChallengeTestLabels(c: BattleChallenge): string[] {
  if (c.kind === 'sql-race') {
    return ['Valid SELECT syntax', 'Matches target result table'];
  }
  if (c.kind === 'cyber-triage' && c.packets) {
    return c.packets.map((p) => `${p.method} ${p.endpoint}`);
  }
  return (c.testCases ?? []).map((t) => t.label);
}

function toRoomSummary(room: InternalRoom): RoomSummary {
  const firstPlayer = Array.from(room.players.values())[0];
  return {
    roomCode: room.roomCode,
    mode: room.mode,
    hostName: firstPlayer ? firstPlayer.name : 'Host',
    playerCount: room.players.size,
    maxPlayers: 2,
    status: room.status === 'waiting' ? 'waiting' : room.status === 'finished' ? 'finished' : 'active',
    vsBot: room.vsBot,
  };
}

function toPublicRoomState(room: InternalRoom): BattleRoomState {
  const c = room.challenges[room.currentIndex];
  const currentChallenge: BattleChallengePayload | null =
    (room.status === 'active' || room.status === 'reveal') && c
      ? {
          index: room.currentIndex,
          total: room.challenges.length,
          id: c.id,
          topic: c.topic,
          kind: c.kind,
          difficulty: c.difficulty,
          title: c.title,
          prompt: c.prompt,
          hint: c.hint,
          language: c.language,
          starterCode: c.starterCode,
          testLabels: getChallengeTestLabels(c),
          packets: c.packets?.map((p) => ({
            id: p.id,
            method: p.method,
            endpoint: p.endpoint,
            payload: p.payload,
            sourceIp: p.sourceIp,
          })),
          durationMs: room.roundDurationMs,
          startedAt: room.roundStartedAt,
        }
      : null;

  return {
    roomCode: room.roomCode,
    mode: room.mode,
    status: room.status,
    vsBot: room.vsBot,
    players: Array.from(room.players.values()).map((p) => ({ ...p })),
    currentChallenge,
    roundResult: room.roundResult,
    countdown: room.countdown,
    winnerUid: room.winnerUid,
    roundsTotal: room.challenges.length,
  };
}

function sendJson(socket: WebSocket, payload: unknown): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function broadcastLobby(): void {
  const openRooms = Array.from(rooms.values())
    .filter((r) => !r.vsBot && r.status === 'waiting')
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 12)
    .map(toRoomSummary);

  const onlinePlayers = clients.size;
  const activeMatches = Array.from(rooms.values()).filter(
    (r) => r.status === 'active' || r.status === 'countdown' || r.status === 'reveal'
  ).length;

  const payload = {
    type: 'lobby:update',
    rooms: openRooms,
    onlinePlayers,
    activeMatches,
  };

  for (const clientId of lobbySubscribers) {
    const client = clients.get(clientId);
    if (client) sendJson(client.socket, payload);
  }
}

function broadcastRoom(room: InternalRoom): void {
  const payload = {
    type: 'room:state',
    state: toPublicRoomState(room),
  };
  for (const client of clients.values()) {
    if (client.roomCode === room.roomCode) {
      sendJson(client.socket, payload);
    }
  }
}

function finishMatch(room: InternalRoom): void {
  clearRoomTimers(room);
  room.status = 'finished';
  const players = Array.from(room.players.values());
  if (players.length === 2) {
    if (players[0].score > players[1].score) room.winnerUid = players[0].uid;
    else if (players[1].score > players[0].score) room.winnerUid = players[1].uid;
    else room.winnerUid = 'tie';
  } else if (players.length === 1) {
    room.winnerUid = players[0].uid;
  }
  broadcastRoom(room);
  broadcastLobby();
}

function revealRound(room: InternalRoom): void {
  if (room.status !== 'active') return;
  clearRoomTimers(room);
  const c = room.challenges[room.currentIndex];
  if (!c) {
    finishMatch(room);
    return;
  }

  for (const p of room.players.values()) {
    if (!p.answeredCurrent) {
      p.streak = 0;
      p.lastDelta = 0;
      p.lastCorrect = false;
      p.progressLabel = 'Timed out';
    }
  }

  room.status = 'reveal';
  room.roundResult = {
    index: room.currentIndex,
    explanation: c.explanation,
    solutionHint: c.hint,
    players: Array.from(room.players.values()).map((p) => ({ ...p })),
  };
  broadcastRoom(room);

  room.timers.push(
    setTimeout(() => {
      if (room.currentIndex + 1 >= room.challenges.length) {
        finishMatch(room);
      } else {
        room.currentIndex += 1;
        startRound(room);
      }
    }, REVEAL_DURATION_MS)
  );
}

function startRound(room: InternalRoom): void {
  clearRoomTimers(room);
  const c = room.challenges[room.currentIndex];
  if (!c) {
    finishMatch(room);
    return;
  }

  const totalTests = getChallengeTestLabels(c).length || 1;
  room.status = 'active';
  room.roundResult = null;
  room.roundStartedAt = Date.now();
  room.roundDurationMs = c.durationMs || 45000;

  for (const p of room.players.values()) {
    p.answeredCurrent = false;
    p.lastDelta = 0;
    p.lastCorrect = null;
    p.testsPassed = 0;
    p.testsTotal = totalTests;
    p.progressLabel = c.kind === 'cyber-triage' ? 'Inspecting packets...' : c.kind === 'sql-race' ? 'Writing SQL...' : 'Editing code...';
  }

  broadcastRoom(room);

  // Explicit labeled Practice Bot (AI) simulates progressive coding/triage milestones
  if (room.vsBot) {
    const bot = Array.from(room.players.values()).find((p) => p.isBot);
    if (bot) {
      const midDelay = 6000 + crypto.randomInt(0, 4500);
      room.botTimers.push(
        setTimeout(() => {
          if (room.status !== 'active' || bot.answeredCurrent) return;
          bot.testsPassed = Math.max(1, Math.floor(totalTests / 2));
          bot.progressLabel = `Passed ${bot.testsPassed}/${totalTests} checks`;
          broadcastRoom(room);
        }, midDelay)
      );

      const finishDelay = 14000 + crypto.randomInt(0, 12000);
      room.botTimers.push(
        setTimeout(() => {
          if (room.status !== 'active' || bot.answeredCurrent) return;
          const botFullPass = crypto.randomInt(0, 100) < 72;
          const passedCount = botFullPass ? totalTests : Math.max(1, totalTests - 1);
          applyPlayerScore(room, bot, passedCount, totalTests, botFullPass);
        }, finishDelay)
      );
    }
  }

  room.timers.push(
    setTimeout(() => {
      revealRound(room);
    }, room.roundDurationMs)
  );
}

function startCountdown(room: InternalRoom): void {
  clearRoomTimers(room);
  room.challenges = selectBattleChallenges(room.mode, 3);
  room.currentIndex = 0;
  room.winnerUid = null;
  room.roundResult = null;
  room.status = 'countdown';
  room.countdown = 3;

  for (const p of room.players.values()) {
    p.score = 0;
    p.streak = 0;
    p.correctCount = 0;
    p.answeredCurrent = false;
    p.lastDelta = 0;
    p.lastCorrect = null;
    p.progressLabel = 'Ready';
    p.testsPassed = 0;
    p.testsTotal = 0;
  }

  broadcastRoom(room);
  broadcastLobby();

  for (let step = 1; step <= 2; step++) {
    room.timers.push(
      setTimeout(() => {
        room.countdown = 3 - step;
        broadcastRoom(room);
      }, step * 1000)
    );
  }

  room.timers.push(
    setTimeout(() => {
      startRound(room);
    }, 3000)
  );
}

function applyPlayerScore(
  room: InternalRoom,
  player: BattlePlayerState,
  passedCount: number,
  totalCount: number,
  fullyPassed: boolean
): void {
  if (player.answeredCurrent) return;
  player.answeredCurrent = true;
  player.testsPassed = passedCount;
  player.testsTotal = totalCount;

  const elapsed = Math.max(0, Date.now() - room.roundStartedAt);
  const remainingRatio = Math.max(0, 1 - elapsed / room.roundDurationMs);
  const ratio = totalCount > 0 ? passedCount / totalCount : 0;

  if (fullyPassed) {
    player.streak += 1;
    player.correctCount += 1;
    const base = 200;
    const speedBonus = Math.round(remainingRatio * 150);
    const streakBonus = Math.min(player.streak - 1, 2) * 40;
    const delta = base + speedBonus + streakBonus;
    player.score += delta;
    player.lastDelta = delta;
    player.lastCorrect = true;
    player.progressLabel = `Solved ${passedCount}/${totalCount} (+${delta})`;
  } else {
    player.streak = 0;
    const partial = Math.round(ratio * 90);
    player.score += partial;
    player.lastDelta = partial;
    player.lastCorrect = false;
    player.progressLabel = `Submitted ${passedCount}/${totalCount} (+${partial})`;
  }

  broadcastRoom(room);

  const allDone = Array.from(room.players.values()).every((p) => p.answeredCurrent);
  if (allDone) {
    revealRound(room);
  }
}

function sanitizeSubmission(raw: unknown): BattleSubmissionPayload {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const out: BattleSubmissionPayload = {};
  if (typeof obj.code === 'string') out.code = obj.code.slice(0, 4000);
  if (typeof obj.sql === 'string') out.sql = obj.sql.slice(0, 1500);
  if (obj.decisions && typeof obj.decisions === 'object' && !Array.isArray(obj.decisions)) {
    const cleanDecisions: Record<string, 'allow' | 'block'> = Object.create(null) as Record<string, 'allow' | 'block'>;
    let count = 0;
    for (const [k, v] of Object.entries(obj.decisions as Record<string, unknown>)) {
      if (count >= MAX_DECISION_KEYS) break;
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (k.length <= 32 && (v === 'allow' || v === 'block')) {
        cleanDecisions[k] = v;
        count += 1;
      }
    }
    out.decisions = cleanDecisions;
  }
  return out;
}

function leaveCurrentRoom(client: ClientMeta): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.players.delete(client.id);
  const remainingHumans = Array.from(room.players.values()).filter((p) => !p.isBot);

  if (remainingHumans.length === 0) {
    clearRoomTimers(room);
    rooms.delete(room.roomCode);
  } else {
    if (room.status !== 'finished') {
      room.status = 'waiting';
      clearRoomTimers(room);
      room.roundResult = null;
      for (const p of room.players.values()) p.ready = false;
    }
    broadcastRoom(room);
  }
  broadcastLobby();
}

function cleanupStaleRooms(): void {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    const hasHumans = Array.from(room.players.values()).some((p) => !p.isBot);
    if (!hasHumans || room.createdAt < cutoff) {
      clearRoomTimers(room);
      rooms.delete(code);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  // Safe iframe-compatible security headers (never set X-Frame-Options: DENY/SAMEORIGIN in embedded previews)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '16kb' }));
  app.use((err: { type?: string; status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: 'Request payload too large.' });
      return;
    }
    if (err instanceof SyntaxError && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
    if (err) {
      res.status(500).json({ error: 'Request could not be processed.' });
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      onlinePlayers: clients.size,
      activeRooms: rooms.size,
    });
  });

  app.get('/api/rooms', (_req, res) => {
    const openRooms = Array.from(rooms.values())
      .filter((r) => !r.vsBot && r.status === 'waiting')
      .map(toRoomSummary);
    res.json({ rooms: openRooms, onlinePlayers: clients.size });
  });

  function normalizePreSignupEmail(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim().toLowerCase();
    if (trimmed.length < 5 || trimmed.length > 120) return null;
    const at = trimmed.indexOf('@');
    if (at <= 0 || at !== trimmed.lastIndexOf('@') || at >= trimmed.length - 3) return null;
    if (/\s/.test(trimmed)) return null;
    const domain = trimmed.slice(at + 1);
    if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) return null;
    return trimmed;
  }

  function getClientIp(req: express.Request): string {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim().length > 0) {
      return fwd.split(',')[0].trim();
    }
    return req.socket.remoteAddress ?? 'unknown';
  }

  app.post('/api/verification/pre-signup/send', async (req, res) => {
    const email = normalizePreSignupEmail(req.body?.email);
    if (!email) {
      res.status(400).json({
        delivered: false,
        configured: getEmailDeliveryProvider() !== null,
        message: 'Enter a valid email address before requesting a verification code.',
      });
      return;
    }

    const provider = getEmailDeliveryProvider();
    if (!provider) {
      res.status(503).json({
        delivered: false,
        configured: false,
        message:
          '6-digit email verification delivery is not configured on this server yet. Contact the administrator to configure SMTP or Resend credentials.',
      });
      return;
    }

    const ip = getClientIp(req);
    const ipCheck = preSignupSendIpLimiter.allow(ip);
    if (!ipCheck.ok) {
      res.status(429).json({
        delivered: false,
        configured: true,
        retryAfterSeconds: ipCheck.retryAfterSeconds,
        message: 'Too many verification code requests from this network. Please try again later.',
      });
      return;
    }

    const storeKey = `pre:${email}`;
    const issued = emailCodeStore.issue(storeKey, email);
    if (!issued.ok) {
      preSignupSendIpLimiter.rollback(ip);
      res.status(issued.status).json({
        delivered: false,
        configured: true,
        retryAfterSeconds: issued.retryAfterSeconds,
        message: issued.message,
      });
      return;
    }

    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 40) : 'Student';
    try {
      await deliverVerificationCodeEmail({
        to: email,
        code: issued.code,
        displayName,
      });
      res.json({
        delivered: true,
        configured: true,
        email,
        expiresAt: issued.expiresAt,
      });
    } catch (err) {
      emailCodeStore.rollbackIssue(storeKey);
      preSignupSendIpLimiter.rollback(ip);
      if (err instanceof EmailDeliveryError) {
        console.error('[email-delivery] pre-signup send failed:', {
          provider: err.provider,
          errorCode: err.errorCode,
          ...err.details,
        });
        res.status(502).json({
          delivered: false,
          configured: true,
          message: err.userMessage,
        });
        return;
      }
      console.error('[email-delivery] pre-signup send failed: unexpected error');
      res.status(502).json({
        delivered: false,
        configured: true,
        message: 'Could not send the verification code email right now. Please try again shortly.',
      });
    }
  });

  app.post('/api/verification/pre-signup/verify', (req, res) => {
    const email = normalizePreSignupEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ verified: false, message: 'Enter a valid email address.' });
      return;
    }

    const ipCheck = preSignupVerifyIpLimiter.allow(getClientIp(req));
    if (!ipCheck.ok) {
      res.status(429).json({
        verified: false,
        message: 'Too many verification attempts from this network. Please wait and try again.',
      });
      return;
    }

    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const storeKey = `pre:${email}`;
    const result = emailCodeStore.verify(storeKey, email, rawCode);
    if (!result.ok) {
      res.status(result.status).json({ verified: false, message: result.message });
      return;
    }

    const issuedToken = preSignupTokenStore.issue(email);
    res.json({
      verified: true,
      email,
      verificationToken: issuedToken.token,
      expiresAt: issuedToken.expiresAt,
    });
  });

  app.post('/api/verification/pre-signup/consume', (req, res) => {
    const email = normalizePreSignupEmail(req.body?.email);
    const token = typeof req.body?.verificationToken === 'string' ? req.body.verificationToken : '';
    if (!email || !token) {
      res.status(400).json({ ok: false, message: 'Verify your 6-digit email code before creating your account.' });
      return;
    }
    const result = preSignupTokenStore.consume(token, email);
    if (!result.ok) {
      res.status(403).json({ ok: false, message: result.message });
      return;
    }
    res.json({ ok: true, email: result.email });
  });

  app.get('/api/verification/status', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const provider = getEmailDeliveryProvider();
    res.json({
      configured: provider !== null,
      email: user.email,
      emailVerified: user.emailVerified,
      codeVerified: emailCodeStore.isCodeVerified(user.uid, user.email),
      hasActiveCode: emailCodeStore.hasActiveCode(user.uid),
    });
  });

  app.post('/api/verification/send', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const provider = getEmailDeliveryProvider();
    if (!provider) {
      res.status(503).json({
        delivered: false,
        configured: false,
        message:
          'Custom 6-digit code delivery is not configured on this server yet. Add RESEND_API_KEY + EMAIL_FROM or SMTP credentials in Secrets, or verify using the Firebase email link.',
      });
      return;
    }

    const issued = emailCodeStore.issue(user.uid, user.email);
    if (!issued.ok) {
      res.status(issued.status).json({
        delivered: false,
        configured: true,
        retryAfterSeconds: issued.retryAfterSeconds,
        message: issued.message,
      });
      return;
    }

    try {
      await deliverVerificationCodeEmail({
        to: user.email,
        code: issued.code,
        displayName: user.displayName,
      });
      res.json({
        delivered: true,
        configured: true,
        email: user.email,
        expiresAt: issued.expiresAt,
      });
    } catch (err) {
      emailCodeStore.rollbackIssue(user.uid);
      if (err instanceof EmailDeliveryError) {
        console.error('[email-delivery] send failed:', {
          provider: err.provider,
          errorCode: err.errorCode,
          ...err.details,
        });
        res.status(502).json({
          delivered: false,
          configured: true,
          message: `${err.userMessage} You can also use the Firebase verification link.`,
        });
        return;
      }
      console.error('[email-delivery] send failed: unexpected error');
      res.status(502).json({
        delivered: false,
        configured: true,
        message: 'Could not send the verification code email right now. Please try again shortly or use the Firebase verification link.',
      });
    }
  });

  app.post('/api/verification/verify', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const result = emailCodeStore.verify(user.uid, user.email, rawCode);
    if (!result.ok) {
      res.status(result.status).json({ verified: false, message: result.message });
      return;
    }
    res.json({
      verified: true,
      email: user.email,
      firebaseEmailVerified: user.emailVerified,
      sessionOnly: true,
    });
  });

  app.post('/api/scoring/start', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const result = scoringStore.startSession({
      uid: user.uid,
      itemIds: req.body?.itemIds,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.json({
      ok: true,
      sessionId: result.sessionId,
      acceptedItemIds: result.acceptedItemIds,
      ignoredItemIds: result.ignoredItemIds,
    });
  });

  app.post('/api/scoring/answer', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
    if (!sessionId || !itemId) {
      res.status(400).json({ error: 'Missing sessionId or itemId.' });
      return;
    }
    const result = scoringStore.submitAnswer({
      sessionId,
      uid: user.uid,
      itemId,
      response: req.body?.response,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.json(result);
  });

  app.post('/api/scoring/complete', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    if (!sessionId) {
      res.status(400).json({ error: 'Missing sessionId.' });
      return;
    }
    const result = scoringStore.completeSession({
      sessionId,
      uid: user.uid,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.json(result);
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 12288,
    verifyClient: ({ origin, req }, done) => {
      if (clients.size >= MAX_CLIENTS) {
        done(false, 503, 'Server at capacity');
        return;
      }
      if (!isAllowedWebSocketOrigin(origin, req.headers.host)) {
        done(false, 403, 'Origin not allowed');
        return;
      }
      done(true);
    },
  });

  const heartbeat = setInterval(() => {
    for (const [id, client] of clients.entries()) {
      if (!client.isAlive) {
        leaveCurrentRoom(client);
        lobbySubscribers.delete(id);
        clients.delete(id);
        client.socket.terminate();
        continue;
      }
      client.isAlive = false;
      try {
        client.socket.ping();
      } catch {
        client.socket.terminate();
      }
    }
  }, 30000);
  wss.on('close', () => clearInterval(heartbeat));

  wss.on('connection', (socket) => {
    const clientId = crypto.randomUUID();
    const meta: ClientMeta = {
      id: clientId,
      socket,
      roomCode: null,
      uid: `guest_${clientId.slice(0, 8)}`,
      authenticated: false,
      name: 'Operative',
      avatarColor: '#06b6d4',
      msgCount: 0,
      windowStart: Date.now(),
      lastRoomCreateAt: 0,
      isAlive: true,
    };
    socket.on('pong', () => {
      meta.isAlive = true;
    });
    clients.set(clientId, meta);
    lobbySubscribers.add(clientId);

    sendJson(socket, { type: 'session:ready', clientId });
    broadcastLobby();

    socket.on('message', async (raw) => {
      const now = Date.now();
      if (now - meta.windowStart > 1000) {
        meta.windowStart = now;
        meta.msgCount = 0;
      }
      meta.msgCount += 1;
      if (meta.msgCount > 25) {
        sendJson(socket, { type: 'error', message: 'Rate limit exceeded. Slow down.' });
        return;
      }

      let msg: Record<string, unknown>;
      try {
        const parsed: unknown = JSON.parse(raw.toString());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        sendJson(socket, { type: 'error', message: 'Invalid JSON payload.' });
        return;
      }

      const type = msg.type;
      if (type === 'lobby:subscribe') {
        lobbySubscribers.add(clientId);
        broadcastLobby();
        return;
      }

      if (type === 'room:create') {
        if (now - meta.lastRoomCreateAt < ROOM_CREATE_COOLDOWN_MS) {
          sendJson(socket, { type: 'error', message: 'Please wait a moment before creating another room.' });
          return;
        }
        cleanupStaleRooms();
        if (rooms.size >= MAX_ROOMS) {
          sendJson(socket, { type: 'error', message: 'Arena capacity reached. Try again shortly.' });
          return;
        }
        meta.lastRoomCreateAt = now;
        leaveCurrentRoom(meta);

        const modeRaw = msg.mode;
        const mode: MultiplayerMode =
          typeof modeRaw === 'string' && VALID_MODES.has(modeRaw as MultiplayerMode)
            ? (modeRaw as MultiplayerMode)
            : 'mixed';
        const vsBot = Boolean(msg.vsBot);
        if (msg.idToken) {
          const verified = await verifyFirebaseIdToken(msg.idToken);
          if (verified) {
            meta.uid = verified.uid;
            meta.authenticated = true;
          }
        }
        meta.name = sanitizeName(msg.displayName);
        meta.avatarColor = sanitizeColor(msg.avatarColor);

        const roomCode = generateRoomCode();
        const players = new Map<string, BattlePlayerState>();
        players.set(clientId, {
          id: clientId,
          uid: meta.uid,
          name: meta.name,
          avatarColor: meta.avatarColor,
          isBot: false,
          ready: true,
          score: 0,
          streak: 0,
          correctCount: 0,
          answeredCurrent: false,
          lastDelta: 0,
          lastCorrect: null,
          progressLabel: 'Ready',
          testsPassed: 0,
          testsTotal: 0,
        });

        if (vsBot) {
          const botId = `bot_${roomCode}`;
          players.set(botId, {
            id: botId,
            uid: `bot_${roomCode}`,
            name: 'Practice Bot (AI)',
            avatarColor: '#f43f5e',
            isBot: true,
            ready: true,
            score: 0,
            streak: 0,
            correctCount: 0,
            answeredCurrent: false,
            lastDelta: 0,
            lastCorrect: null,
            progressLabel: 'Ready',
            testsPassed: 0,
            testsTotal: 0,
          });
        }

        const room: InternalRoom = {
          roomCode,
          mode,
          status: 'waiting',
          vsBot,
          players,
          challenges: [],
          currentIndex: 0,
          roundStartedAt: 0,
          roundDurationMs: 45000,
          countdown: 3,
          roundResult: null,
          winnerUid: null,
          timers: [],
          botTimers: [],
          createdAt: Date.now(),
        };

        rooms.set(roomCode, room);
        meta.roomCode = roomCode;
        broadcastRoom(room);
        broadcastLobby();

        if (vsBot) {
          startCountdown(room);
        }
        return;
      }

      if (type === 'room:join') {
        const rawCode = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
        if (!/^[A-Z0-9]{4,8}$/.test(rawCode)) {
          sendJson(socket, { type: 'error', message: 'Enter a valid 6-character room code.' });
          return;
        }
        const room = rooms.get(rawCode);
        if (!room || room.vsBot) {
          sendJson(socket, { type: 'error', message: `Room ${rawCode} was not found.` });
          return;
        }
        if (room.players.size >= 2 && !room.players.has(clientId)) {
          sendJson(socket, { type: 'error', message: `Room ${rawCode} is already full.` });
          return;
        }
        if (room.status !== 'waiting') {
          sendJson(socket, { type: 'error', message: `Room ${rawCode} is already in progress.` });
          return;
        }

        leaveCurrentRoom(meta);
        if (msg.idToken) {
          const verified = await verifyFirebaseIdToken(msg.idToken);
          if (verified) {
            meta.uid = verified.uid;
            meta.authenticated = true;
          }
        }
        meta.name = sanitizeName(msg.displayName);
        meta.avatarColor = sanitizeColor(msg.avatarColor);
        meta.roomCode = room.roomCode;

        room.players.set(clientId, {
          id: clientId,
          uid: meta.uid,
          name: meta.name,
          avatarColor: meta.avatarColor,
          isBot: false,
          ready: true,
          score: 0,
          streak: 0,
          correctCount: 0,
          answeredCurrent: false,
          lastDelta: 0,
          lastCorrect: null,
          progressLabel: 'Ready',
          testsPassed: 0,
          testsTotal: 0,
        });

        broadcastRoom(room);
        broadcastLobby();

        if (room.players.size === 2 && Array.from(room.players.values()).every((p) => p.ready)) {
          startCountdown(room);
        }
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(meta);
        sendJson(socket, { type: 'room:left' });
        return;
      }

      if (type === 'room:rematch') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room || room.status !== 'finished') return;
        const player = room.players.get(clientId);
        if (!player) return;
        player.ready = true;
        if (room.vsBot || (room.players.size === 2 && Array.from(room.players.values()).every((p) => p.ready))) {
          startCountdown(room);
        } else {
          broadcastRoom(room);
        }
        return;
      }

      // Live test run (does not lock submission, sends full eval to requester & progress count to rival)
      if (type === 'match:test') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room || room.status !== 'active') return;
        const player = room.players.get(clientId);
        const challenge = room.challenges[room.currentIndex];
        if (!player || !challenge || player.answeredCurrent) return;

        const submission = sanitizeSubmission(msg.submission);
        const result = evaluateBattleSubmission(challenge, submission);
        player.testsPassed = result.passedCount;
        player.testsTotal = result.totalCount;
        player.progressLabel = `Testing: ${result.passedCount}/${result.totalCount} passed`;

        sendJson(socket, { type: 'match:evaluation', result });
        broadcastRoom(room);
        return;
      }

      // Final submission for the round (locks in player's score & awards speed bonus if solved!)
      if (type === 'match:submit') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room || room.status !== 'active') return;
        const player = room.players.get(clientId);
        const challenge = room.challenges[room.currentIndex];
        if (!player || !challenge || player.answeredCurrent) return;

        const submission = sanitizeSubmission(msg.submission);
        const result = evaluateBattleSubmission(challenge, submission);
        sendJson(socket, { type: 'match:evaluation', result });
        applyPlayerScore(room, player, result.passedCount, result.totalCount, result.passed);
      }
    });

    socket.on('close', () => {
      leaveCurrentRoom(meta);
      lobbySubscribers.delete(clientId);
      clients.delete(clientId);
      broadcastLobby();
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SyntaxGrid server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SyntaxGrid server:', err);
  process.exit(1);
});
