import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import {
  createNote,
  deleteNote,
  deleteSnapshot,
  getSnapshotById,
  listBallotArchives,
  listNotes,
  listSnapshots,
  saveBallotArchive,
  saveSnapshot,
  updateNote,
} from './src/db/repository.ts';
import {
  animatePhotoToVideo,
  exploreRealEcoPlaces,
  formatGeminiError,
  generateCitizenWhisperReply,
  generateValleyArtwork,
  generateValleyMusic,
  runDeepCouncilAnalysis,
  searchSolarpunkIdeas,
} from './src/server/gemini.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // --- Authenticated Cloud SQL Persistence Routes ---

  app.get('/api/snapshots', requireAuth, async (req: AuthRequest, res) => {
    try {
      const items = await listSnapshots(req.dbUser!.id);
      res.json({ snapshots: items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Lỗi tải bản lưu.' });
    }
  });

  app.get('/api/snapshots/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Mã bản lưu không hợp lệ.' });
      }
      const item = await getSnapshotById(req.dbUser!.id, id);
      if (!item) {
        return res.status(404).json({ error: 'Không tìm thấy bản lưu.' });
      }
      res.json({ snapshot: item });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Lỗi tải chi tiết bản lưu.' });
    }
  });

  app.post('/api/snapshots', requireAuth, async (req: AuthRequest, res) => {
    try {
      const {
        name,
        day,
        seasonIndex,
        minuteOfDay,
        weather,
        foodStock,
        knowledgePoints,
        harmony,
        stateJson,
      } = req.body ?? {};

      if (typeof name !== 'string' || !name.trim() || typeof stateJson !== 'string') {
        return res.status(400).json({ error: 'Thiếu tên bản lưu hoặc dữ liệu thế giới.' });
      }

      const saved = await saveSnapshot(req.dbUser!.id, {
        name: name.trim().slice(0, 120),
        day: Number.isFinite(Number(day)) ? Math.floor(Number(day)) : 1,
        seasonIndex: Number.isFinite(Number(seasonIndex)) ? Math.floor(Number(seasonIndex)) : 0,
        minuteOfDay: Number.isFinite(Number(minuteOfDay)) ? Math.floor(Number(minuteOfDay)) : 450,
        weather: typeof weather === 'string' ? weather.slice(0, 20) : 'sunny',
        foodStock: Number.isFinite(Number(foodStock)) ? Math.floor(Number(foodStock)) : 240,
        knowledgePoints: Number.isFinite(Number(knowledgePoints))
          ? Math.floor(Number(knowledgePoints))
          : 35,
        harmony: Number.isFinite(Number(harmony)) ? Math.floor(Number(harmony)) : 92,
        stateJson,
      });

      res.status(201).json({ snapshot: saved });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Không thể lưu trạng thái thung lũng.' });
    }
  });

  app.delete('/api/snapshots/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Mã bản lưu không hợp lệ.' });
      }
      const deleted = await deleteSnapshot(req.dbUser!.id, id);
      if (!deleted) {
        return res.status(404).json({ error: 'Không tìm thấy bản lưu để xóa.' });
      }
      res.json({ deletedId: deleted.id });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Lỗi khi xóa bản lưu.' });
    }
  });

  // Valley Notes (Keep-style board persisted in PostgreSQL)
  app.get('/api/notes', requireAuth, async (req: AuthRequest, res) => {
    try {
      const items = await listNotes(req.dbUser!.id);
      res.json({ notes: items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Lỗi tải ghi chú.' });
    }
  });

  app.post('/api/notes', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { title, content, category, pinned } = req.body ?? {};
      if (typeof title !== 'string' || !title.trim() || typeof content !== 'string') {
        return res.status(400).json({ error: 'Tiêu đề và nội dung ghi chú là bắt buộc.' });
      }
      const note = await createNote(req.dbUser!.id, {
        title: title.trim().slice(0, 140),
        content: content.trim().slice(0, 4000),
        category: typeof category === 'string' ? category.slice(0, 32) : 'council',
        pinned: Boolean(pinned),
      });
      res.status(201).json({ note });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Không thể tạo ghi chú.' });
    }
  });

  app.patch('/api/notes/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Mã ghi chú không hợp lệ.' });
      }
      const { title, content, category, pinned } = req.body ?? {};
      const updated = await updateNote(req.dbUser!.id, id, {
        ...(typeof title === 'string' ? { title: title.trim().slice(0, 140) } : {}),
        ...(typeof content === 'string' ? { content: content.trim().slice(0, 4000) } : {}),
        ...(typeof category === 'string' ? { category: category.slice(0, 32) } : {}),
        ...(typeof pinned === 'boolean' ? { pinned } : {}),
      });
      if (!updated) {
        return res.status(404).json({ error: 'Không tìm thấy ghi chú.' });
      }
      res.json({ note: updated });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Lỗi cập nhật ghi chú.' });
    }
  });

  app.delete('/api/notes/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Mã ghi chú không hợp lệ.' });
      }
      const deleted = await deleteNote(req.dbUser!.id, id);
      if (!deleted) {
        return res.status(404).json({ error: 'Không tìm thấy ghi chú.' });
      }
      res.json({ deletedId: deleted.id });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Lỗi xóa ghi chú.' });
    }
  });

  // Ballot Archives (Democracy History)
  app.get('/api/ballots', requireAuth, async (req: AuthRequest, res) => {
    try {
      const items = await listBallotArchives(req.dbUser!.id);
      res.json({ archives: items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Lỗi tải lịch sử hòm phiếu.' });
    }
  });

  app.post('/api/ballots', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { day, electionTitle, winningProposal, totalVotes, ballotsJson } = req.body ?? {};
      if (typeof electionTitle !== 'string' || typeof winningProposal !== 'string') {
        return res.status(400).json({ error: 'Thiếu dữ liệu kiểm phiếu.' });
      }
      const saved = await saveBallotArchive(req.dbUser!.id, {
        day: Number.isFinite(Number(day)) ? Math.floor(Number(day)) : 1,
        electionTitle: electionTitle.slice(0, 160),
        winningProposal: winningProposal.slice(0, 240),
        totalVotes: Number.isFinite(Number(totalVotes)) ? Math.floor(Number(totalVotes)) : 0,
        ballotsJson: typeof ballotsJson === 'string' ? ballotsJson : '[]',
      });
      res.status(201).json({ archive: saved });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Không thể lưu lịch sử bỏ phiếu.' });
    }
  });

  // --- Server-Side Gemini AI Routes ---

  app.post('/api/ai/whisper', async (req, res) => {
    try {
      const {
        citizenName,
        age,
        job,
        personality,
        currentWish,
        activeLaws,
        weather,
        whisper,
      } = req.body ?? {};

      if (typeof whisper !== 'string' || !whisper.trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập lời thì thầm.' });
      }

      const reply = await generateCitizenWhisperReply({
        citizenName: String(citizenName || 'Cư dân').slice(0, 60),
        age: Number(age) || 25,
        job: String(job || 'Nông dân').slice(0, 40),
        personality: String(personality || 'Ấm áp').slice(0, 60),
        currentWish: String(currentWish || 'Sống bình yên').slice(0, 200),
        activeLaws: Array.isArray(activeLaws) ? activeLaws.slice(0, 6).map(String) : [],
        weather: String(weather || 'sunny'),
        whisper: whisper.trim().slice(0, 300),
      });

      res.json({ reply });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/search', async (req, res) => {
    try {
      const { query } = req.body ?? {};
      if (typeof query !== 'string' || !query.trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập từ khóa tìm kiếm.' });
      }
      const data = await searchSolarpunkIdeas(query.trim().slice(0, 400));
      res.json(data);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/maps', async (req, res) => {
    try {
      const { query, latitude, longitude } = req.body ?? {};
      if (typeof query !== 'string' || !query.trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập địa điểm muốn khám phá.' });
      }
      const data = await exploreRealEcoPlaces({
        query: query.trim().slice(0, 300),
        latitude: typeof latitude === 'number' ? latitude : undefined,
        longitude: typeof longitude === 'number' ? longitude : undefined,
      });
      res.json(data);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/council-think', async (req, res) => {
    try {
      const { question, valleySummary } = req.body ?? {};
      if (typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập câu hỏi phân tích cho Hội đồng.' });
      }
      const data = await runDeepCouncilAnalysis({
        question: question.trim().slice(0, 600),
        valleySummary: String(valleySummary || '').slice(0, 3000),
      });
      res.json(data);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/generate-image', async (req, res) => {
    try {
      const { prompt, aspectRatio, imageSize, qualityMode } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập mô tả khung cảnh cần vẽ.' });
      }
      const data = await generateValleyArtwork({
        prompt: prompt.trim().slice(0, 500),
        aspectRatio: String(aspectRatio || '16:9'),
        imageSize: (['1K', '2K', '4K'].includes(imageSize) ? imageSize : '1K') as
          | '1K'
          | '2K'
          | '4K',
        qualityMode: qualityMode === 'general' ? 'general' : 'studio',
      });
      res.json(data);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/animate-video', async (req, res) => {
    try {
      const { imageBase64, mimeType, motionPrompt, aspectRatio } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        return res.status(400).json({ error: 'Vui lòng tải lên ảnh hoặc chụp ảnh thung lũng.' });
      }
      const data = await animatePhotoToVideo({
        imageBase64,
        mimeType: String(mimeType || 'image/png'),
        motionPrompt: String(motionPrompt || '').slice(0, 400),
        aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
      });
      res.json(data);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/generate-music', async (req, res) => {
    try {
      const { prompt, mode } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập mô tả giai điệu muốn sáng tác.' });
      }
      const data = await generateValleyMusic({
        prompt: prompt.trim().slice(0, 500),
        mode: mode === 'pro' ? 'pro' : 'clip',
      });
      res.json(data);
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Vite Middleware (Dev) or Static Assets (Prod) ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Thung Lũng Nắng Xanh server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
