// Webcam manager + local MediaPipe HandLandmarker (2 hands) & PoseLandmarker (2 poses) + Demo & QA fallback.
import { PointFilter2D } from './one-euro.js';
import { buildSyntheticHandLandmarks } from './gestures.js';

const MP_BUNDLE_URL = new URL('../../vendor/mediapipe/vision_bundle.mjs', import.meta.url).href;
const WASM_PATH = './vendor/mediapipe/wasm';
const HAND_MODEL = './vendor/mediapipe/models/hand_landmarker.task';
const POSE_MODEL = './vendor/mediapipe/models/pose_landmarker_lite.task';

export class VisionTracker {
  constructor(videoEl) {
    this.video = videoEl;
    this.stream = null;
    this.handLandmarker = null;
    this.poseLandmarker = null;
    this.ready = false;
    this.initializing = false;
    this.lastVideoTime = -1;
    this.lastMpTimestampMs = 0;
    this.handFilters = new Map();
    this.syntheticQueue = null;
    this.lastResult = { pointers: [], poses: [], status: 'idle' };
  }

  async createWithFallback(factoryFn, modelAssetPath, extraOpts) {
    try {
      return await factoryFn(this.vision, {
        baseOptions: { modelAssetPath, delegate: 'GPU' },
        runningMode: 'VIDEO',
        ...extraOpts
      });
    } catch {
      return await factoryFn(this.vision, {
        baseOptions: { modelAssetPath, delegate: 'CPU' },
        runningMode: 'VIDEO',
        ...extraOpts
      });
    }
  }

  async initModels() {
    if (this.ready || this.initializing) return this.ready;
    this.initializing = true;
    try {
      const mp = await import(MP_BUNDLE_URL);
      this.vision = await mp.FilesetResolver.forVisionTasks(WASM_PATH);
      this.handLandmarker = await this.createWithFallback(mp.HandLandmarker.createFromOptions, HAND_MODEL, {
        numHands: 2,
        minHandDetectionConfidence: 0.62,
        minHandPresenceConfidence: 0.62,
        minTrackingConfidence: 0.58
      });
      this.poseLandmarker = await this.createWithFallback(mp.PoseLandmarker.createFromOptions, POSE_MODEL, {
        numPoses: 2,
        minPoseDetectionConfidence: 0.50,
        minTrackingConfidence: 0.48
      });
      this.ready = true;
      return true;
    } catch (err) {
      this.lastResult.status = `model-error: ${err?.message || err}`;
      return false;
    } finally {
      this.initializing = false;
    }
  }

  async startCamera() {
    const modelsOk = await this.initModels();
    if (!modelsOk) return { ok: false, reason: this.lastResult.status };
    if (this.stream) return { ok: true };
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false
      });
      this.video.srcObject = this.stream;
      await this.video.play();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err?.message || 'camera-denied' };
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.video.srcObject = null;
    this.handFilters.clear();
    this.lastResult = { pointers: [], poses: [], status: 'idle' };
  }

  injectSyntheticTracking(payload) {
    if (!payload.keepFilters) this.handFilters.clear();
    this.syntheticQueue = {
      hands: payload.hands || [],
      poses: payload.poses || [],
      remainingMs: payload.durationMs ?? 1500
    };
  }

  getFilter(id) {
    let f = this.handFilters.get(id);
    if (!f) {
      f = new PointFilter2D(1.35, 0.02);
      this.handFilters.set(id, f);
    }
    return f;
  }

  buildDemoFrame(nowMs) {
    const cycleSec = (nowMs * 0.001) % 4.8;
    const isPointingPhase = cycleSec < 3.2;
    const t = nowMs * 0.0018;
    const hx = 0.5 + Math.sin(t) * 0.28;
    const hy = 0.24 + Math.sin(t * 2) * 0.07;
    const lm = buildSyntheticHandLandmarks(hx, hy, isPointingPhase ? 'point' : 'open');
    return {
      pointers: [{ id: 'demo-1', x: hx, y: hy, landmarks: lm }],
      poses: [{ mirror: false, landmarks: buildDemoPose(0.5, 0.58, t) }],
      status: 'demo'
    };
  }

  processSynthetic(dtMs, dtSec) {
    const q = this.syntheticQueue;
    if (!q || q.remainingMs <= 0) {
      this.syntheticQueue = null;
      return null;
    }
    q.remainingMs -= dtMs;
    const pointers = q.hands.map((h, i) => {
      const id = h.id || `syn-h-${i}`;
      const lm = h.landmarks || buildSyntheticHandLandmarks(h.x, h.y, h.gesture || 'point');
      const tip = lm[8];
      const sm = this.getFilter(id).filter(tip.x, tip.y, dtSec);
      const shiftedLm = lm.map((p) => ({ ...p, x: p.x + (sm.x - tip.x), y: p.y + (sm.y - tip.y) }));
      return { id, x: sm.x, y: sm.y, landmarks: shiftedLm };
    });
    const poses = q.poses.map((p) => ({ mirror: p.mirror === true, landmarks: p.landmarks }));
    return { pointers, poses, status: 'synthetic' };
  }

  detectFrame(nowMs, demoMode, needPoses, dtMs = 16.6) {
    const dtSec = Math.max(0.005, Math.min(0.1, dtMs * 0.001));
    const syn = this.processSynthetic(dtMs, dtSec);
    if (syn) {
      this.lastResult = syn;
      return syn;
    }
    if (demoMode) {
      this.lastResult = this.buildDemoFrame(nowMs);
      return this.lastResult;
    }
    if (!this.ready || !this.stream || this.video.readyState < 2) {
      return this.lastResult;
    }
    if (this.video.currentTime === this.lastVideoTime) return this.lastResult;
    this.lastVideoTime = this.video.currentTime;
    const mpTs = Math.max(this.lastMpTimestampMs + 1, Math.round(nowMs));
    this.lastMpTimestampMs = mpTs;

    const pointers = this.detectHands(mpTs, dtSec);
    let poses = [];
    if (needPoses) {
      const poseRes = this.poseLandmarker.detectForVideo(this.video, mpTs);
      poses = (poseRes.landmarks || []).map((lm) => ({ mirror: true, landmarks: lm }));
    }
    this.lastResult = { pointers, poses, status: 'live' };
    return this.lastResult;
  }

  detectHands(mpTs, dtSec) {
    const handRes = this.handLandmarker.detectForVideo(this.video, mpTs);
    return (handRes.landmarks || []).map((lm, i) => {
      const id = `hand-${i}`;
      const rawX = 1 - lm[8].x; // Mirror camera X
      const rawY = lm[8].y;
      const sm = this.getFilter(id).filter(rawX, rawY, dtSec);
      const dx = sm.x - rawX;
      const dy = sm.y - rawY;
      const mirroredLm = lm.map((p) => ({ x: 1 - p.x + dx, y: p.y + dy, z: p.z || 0 }));
      return { id, x: sm.x, y: sm.y, landmarks: mirroredLm };
    });
  }
}

function buildDemoPose(cx, cy, t) {
  const lm = Array.from({ length: 25 }, () => ({ x: cx, y: cy, visibility: 0.9 }));
  lm[0] = { x: cx, y: cy - 0.16, visibility: 0.95 };
  lm[7] = { x: cx - 0.04, y: cy - 0.16, visibility: 0.9 };
  lm[8] = { x: cx + 0.04, y: cy - 0.16, visibility: 0.9 };
  lm[11] = { x: cx - 0.12, y: cy - 0.03, visibility: 0.95 };
  lm[12] = { x: cx + 0.12, y: cy - 0.03, visibility: 0.95 };
  lm[13] = { x: cx - 0.2, y: cy + Math.sin(t) * 0.06, visibility: 0.9 };
  lm[14] = { x: cx + 0.2, y: cy - Math.sin(t) * 0.06, visibility: 0.9 };
  lm[15] = { x: cx - 0.26, y: cy - 0.06 + Math.sin(t) * 0.08, visibility: 0.9 };
  lm[16] = { x: cx + 0.26, y: cy - 0.06 - Math.sin(t) * 0.08, visibility: 0.9 };
  lm[23] = { x: cx - 0.08, y: cy + 0.22, visibility: 0.9 };
  lm[24] = { x: cx + 0.08, y: cy + 0.22, visibility: 0.9 };
  return lm;
}
