import React, { useState } from 'react';
import {
  Brain,
  Camera,
  ExternalLink,
  Film,
  Globe,
  Image as ImageIcon,
  MapPin,
  Music,
  Upload,
} from 'lucide-react';
import { SEASONS } from '../sim/engine';
import { WorldState } from '../sim/types';

type StudioMode = 'search' | 'maps' | 'think' | 'image' | 'media';

const ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;
const IMAGE_SIZES = ['1K', '2K', '4K'] as const;

interface StudioTabProps {
  world: WorldState;
  onCaptureValleySnapshot: () => string | null;
}

export const StudioTab: React.FC<StudioTabProps> = ({
  world,
  onCaptureValleySnapshot,
}) => {
  const [mode, setMode] = useState<StudioMode>('search');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Search Grounding
  const [searchQuery, setSearchQuery] = useState(
    'Mô hình làng sinh thái Solarpunk và nông nghiệp tuần hoàn hiện đại'
  );
  const [searchResult, setSearchResult] = useState<{
    text: string;
    sources: Array<{ title: string; uri: string }>;
  } | null>(null);

  // Maps Grounding
  const [mapsQuery, setMapsQuery] = useState(
    'Các khu du lịch sinh thái, vườn thực vật xanh nổi tiếng tại Việt Nam'
  );
  const [mapsResult, setMapsResult] = useState<{
    text: string;
    places: Array<{ title: string; uri: string; snippet?: string }>;
  } | null>(null);

  // Deep Thinking Council
  const [councilQuestion, setCouncilQuestion] = useState(
    'Làm thế nào để giữ cân bằng hài hòa giữa Tự Do Ý Chí của cư dân và Pháp Luật cộng đồng dựa trên kết quả hòm phiếu hiện tại?'
  );
  const [councilResult, setCouncilResult] = useState<string | null>(null);

  // Image Generation
  const [imgPrompt, setImgPrompt] = useState(
    'Toàn cảnh Thung Lũng Nắng Xanh lúc hoàng hôn với nhà kính vòm kính đồng, tuabin gió trắng, dòng sông ngọc lam và đèn lồng đom đóm ấm áp'
  );
  const [imgAspect, setImgAspect] = useState<string>('16:9');
  const [imgSize, setImgSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [imgQuality, setImgQuality] = useState<'studio' | 'general'>('studio');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);

  // Video Animation (Photo -> Video via gemini-omni-1.2-flash)
  const [sourcePhotoUrl, setSourcePhotoUrl] = useState<string | null>(null);
  const [sourcePhotoBase64, setSourcePhotoBase64] = useState<string | null>(null);
  const [sourcePhotoMime, setSourcePhotoMime] = useState<string>('image/png');
  const [videoPrompt, setVideoPrompt] = useState(
    'Máy quay lướt êm qua thung lũng xanh, cánh quạt tuabin gió quay nhẹ và sóng nước lấp lánh dưới ánh nắng.'
  );
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);

  // Lyria Music Generation
  const [musicPrompt, setMusicPrompt] = useState(
    'Nhạc nền acoustic Solarpunk nhẹ nhàng với đàn tranh, sáo trúc, guitar mộc và tiếng suối chảy êm đềm'
  );
  const [musicMode, setMusicMode] = useState<'clip' | 'pro'>('clip');
  const [generatedMusic, setGeneratedMusic] = useState<{
    audioDataUrl: string;
    lyrics: string;
  } | null>(null);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi tìm kiếm.');
      setSearchResult(data);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runMaps = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapsQuery.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      let coords: { latitude?: number; longitude?: number } = {};
      if (navigator.geolocation) {
        coords = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) =>
              resolve({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
              }),
            () => resolve({}),
            { timeout: 3000 }
          );
        });
      }
      const res = await fetch('/api/ai/maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: mapsQuery, ...coords }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi tra cứu bản đồ.');
      setMapsResult(data);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runDeepThink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!councilQuestion.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const valleySummary = [
        `Ngày ${world.day}, Mùa ${SEASONS[world.seasonIndex]}, Thời tiết: ${world.weather}`,
        `Dân số: ${world.citizens.length} cư dân, Kho lương thực: ${Math.floor(world.foodStock)}, Tri thức: ${Math.floor(world.knowledgePoints)}`,
        `Chỉ số Tự do ý chí: ${world.freeWillIndex}%, Thượng tôn pháp luật: ${world.lawOrderIndex}%, Hòa điệu: ${world.harmony}%`,
        `Luật hiện hành: ${world.activeLaws.map((l) => l.title).join('; ')}`,
        `Nguyện vọng tiêu biểu trong Hòm Phiếu: ${world.currentElection.ballots
          .slice(0, 6)
          .map((b) => `${b.citizenName}: ${b.wishStatement}`)
          .join(' | ')}`,
      ].join('\n');

      const res = await fetch('/api/ai/council-think', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: councilQuestion, valleySummary }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi phân tích chuyên sâu.');
      setCouncilResult(data.text);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runImageGen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgPrompt.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt,
          aspectRatio: imgAspect,
          imageSize: imgSize,
          qualityMode: imgQuality,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tạo ảnh.');
      setGeneratedImage(data.imageUrl);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const [meta, b64] = dataUrl.split(',');
      const mimeMatch = meta.match(/data:([^;]+);/);
      setSourcePhotoUrl(dataUrl);
      setSourcePhotoBase64(b64 || null);
      setSourcePhotoMime(mimeMatch?.[1] || file.type || 'image/png');
    };
    reader.readAsDataURL(file);
  };

  const handleCapture3D = () => {
    const dataUrl = onCaptureValleySnapshot();
    if (!dataUrl) return;
    const [, b64] = dataUrl.split(',');
    setSourcePhotoUrl(dataUrl);
    setSourcePhotoBase64(b64 || null);
    setSourcePhotoMime('image/png');
  };

  const runAnimateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourcePhotoBase64) {
      setErrorMsg('Hãy tải lên một bức ảnh hoặc bấm Chụp Thung Lũng 3D trước.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/animate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: sourcePhotoBase64,
          mimeType: sourcePhotoMime,
          motionPrompt: videoPrompt,
          aspectRatio: videoAspect,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tạo video.');
      setGeneratedVideo(data.videoDataUrl);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runGenerateMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!musicPrompt.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/generate-music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: musicPrompt, mode: musicMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tạo nhạc.');
      setGeneratedMusic({ audioDataUrl: data.audioDataUrl, lyrics: data.lyrics || '' });
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const modeTabs: Array<{ id: StudioMode; label: string; icon: React.ReactNode }> = [
    { id: 'search', label: 'Tìm kiếm', icon: <Globe className="h-3.5 w-3.5" /> },
    { id: 'maps', label: 'Bản đồ', icon: <MapPin className="h-3.5 w-3.5" /> },
    { id: 'think', label: 'Cố vấn', icon: <Brain className="h-3.5 w-3.5" /> },
    { id: 'image', label: 'Vẽ tranh', icon: <ImageIcon className="h-3.5 w-3.5" /> },
    { id: 'media', label: 'Video & Nhạc', icon: <Film className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="grid grid-cols-5 gap-1 rounded-lg bg-[#eef2ed] p-1 dark:bg-[#101a15]">
        {modeTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setMode(t.id);
              setErrorMsg(null);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[10.5px] font-medium transition-colors ${
              mode === t.id
                ? 'bg-[#ffffff] text-[#17231d] shadow-xs dark:bg-[#1f3228] dark:text-[#eef5f0]'
                : 'text-[#55695e] hover:text-[#17231d] dark:text-[#96ada0] dark:hover:text-[#eef5f0]'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#e7b4b0] bg-[#fdf3f2] p-3 text-xs leading-relaxed text-[#9e2f29] dark:border-[#5e2c2a] dark:bg-[#291514] dark:text-[#f5a8a3]">
          {errorMsg}
        </div>
      )}

      {/* 1. Google Search Grounding */}
      {mode === 'search' && (
        <section className="space-y-3 rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
          <h3 className="font-display text-sm font-semibold">
            Nghiên cứu Ý tưởng Sinh thái (Google Search)
          </h3>
          <form onSubmit={runSearch} className="space-y-2">
            <textarea
              rows={2}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-2 text-xs outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#26734d] py-2 text-xs font-semibold text-white hover:bg-[#1e5c3d] disabled:opacity-50"
            >
              {loading ? 'Đang tìm kiếm dữ liệu thực tế...' : 'Tìm kiếm & Gợi ý cho Thung Lũng'}
            </button>
          </form>

          {searchResult && (
            <div className="space-y-2.5 border-t border-[#e6ece5] pt-3 dark:border-[#22332a]">
              <div className="whitespace-pre-wrap text-xs leading-relaxed text-[#25362c] dark:text-[#d5e4db]">
                {searchResult.text}
              </div>
              {searchResult.sources.length > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="text-[11px] font-semibold text-[#55695e] dark:text-[#98b0a3]">
                    Nguồn tham khảo
                  </div>
                  {searchResult.sources.map((s, idx) => (
                    <a
                      key={idx}
                      href={s.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-[11px] text-[#236b46] hover:underline dark:text-[#6fd39e]"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="truncate">{s.title}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 2. Google Maps Grounding */}
      {mode === 'maps' && (
        <section className="space-y-3 rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
          <h3 className="font-display text-sm font-semibold">
            Khám phá Làng Xanh Thực Tế (Google Maps)
          </h3>
          <form onSubmit={runMaps} className="space-y-2">
            <textarea
              rows={2}
              value={mapsQuery}
              onChange={(e) => setMapsQuery(e.target.value)}
              className="w-full rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-2 text-xs outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#26734d] py-2 text-xs font-semibold text-white hover:bg-[#1e5c3d] disabled:opacity-50"
            >
              {loading ? 'Đang tra cứu Google Maps...' : 'Tìm địa điểm thực tế'}
            </button>
          </form>

          {mapsResult && (
            <div className="space-y-2.5 border-t border-[#e6ece5] pt-3 dark:border-[#22332a]">
              <div className="whitespace-pre-wrap text-xs leading-relaxed text-[#25362c] dark:text-[#d5e4db]">
                {mapsResult.text}
              </div>
              {mapsResult.places.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-semibold text-[#55695e] dark:text-[#98b0a3]">
                    Liên kết Google Maps
                  </div>
                  {mapsResult.places.map((p, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-[#f4f7f3] p-2 dark:bg-[#101a15]"
                    >
                      <a
                        href={p.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#236b46] hover:underline dark:text-[#6fd39e]"
                      >
                        <MapPin className="h-3 w-3 shrink-0" />
                        {p.title}
                      </a>
                      {p.snippet && (
                        <p className="mt-0.5 text-[11px] text-[#55695e] dark:text-[#9cb3a6]">
                          {p.snippet}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 3. Deep Thinking Council Analysis */}
      {mode === 'think' && (
        <section className="space-y-3 rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
          <h3 className="font-display text-sm font-semibold">
            Cố vấn Hiến pháp & Tự do Ý chí (Suy luận sâu)
          </h3>
          <p className="text-[11px] text-[#55695e] dark:text-[#9cb3a6]">
            Phân tích sâu dựa trên toàn bộ luật hiện hành và lá phiếu thực tế của cư dân.
          </p>
          <form onSubmit={runDeepThink} className="space-y-2">
            <textarea
              rows={3}
              value={councilQuestion}
              onChange={(e) => setCouncilQuestion(e.target.value)}
              className="w-full rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-2 text-xs outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#26734d] py-2 text-xs font-semibold text-white hover:bg-[#1e5c3d] disabled:opacity-50"
            >
              {loading ? 'Đang suy luận sâu...' : 'Phân tích chiến lược Hội đồng'}
            </button>
          </form>

          {councilResult && (
            <div className="whitespace-pre-wrap border-t border-[#e6ece5] pt-3 text-xs leading-relaxed text-[#25362c] dark:border-[#22332a] dark:text-[#d5e4db]">
              {councilResult}
            </div>
          )}
        </section>
      )}

      {/* 4. High-Quality Image Generation (1K/2K/4K + Aspect Ratios) */}
      {mode === 'image' && (
        <section className="space-y-3 rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
          <h3 className="font-display text-sm font-semibold">
            Vẽ Bưu Ảnh Thung Lũng (1K · 2K · 4K)
          </h3>
          <form onSubmit={runImageGen} className="space-y-3">
            <textarea
              rows={3}
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              className="w-full rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-2 text-xs outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713]"
            />

            <div>
              <div className="mb-1 text-[11px] font-medium text-[#55695e] dark:text-[#9cb3a6]">
                Độ phân giải
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {IMAGE_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setImgSize(sz)}
                    className={`rounded-lg border py-1.5 text-xs font-semibold transition-colors ${
                      imgSize === sz
                        ? 'border-[#26734d] bg-[#26734d] text-white'
                        : 'border-[#cfd8ce] text-[#2c3e34] dark:border-[#2e4338] dark:text-[#cfe0d6]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-medium text-[#55695e] dark:text-[#9cb3a6]">
                Tỷ lệ khung hình
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setImgAspect(ratio)}
                    className={`font-mono-tabular rounded-lg border py-1 text-[11px] font-medium transition-colors ${
                      imgAspect === ratio
                        ? 'border-[#26734d] bg-[#edf6f0] text-[#1c5e3c] dark:border-[#57c28a] dark:bg-[#192f24] dark:text-[#75d9a4]'
                        : 'border-[#cfd8ce] text-[#45594e] dark:border-[#2e4338] dark:text-[#a8bdb1]'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setImgQuality('studio')}
                className={`rounded-lg border py-1.5 text-[11px] font-medium ${
                  imgQuality === 'studio'
                    ? 'border-[#26734d] bg-[#edf6f0] text-[#1c5e3c] dark:border-[#57c28a] dark:bg-[#192f24] dark:text-[#75d9a4]'
                    : 'border-[#cfd8ce] text-[#45594e] dark:border-[#2e4338] dark:text-[#a8bdb1]'
                }`}
              >
                Chất lượng Studio
              </button>
              <button
                type="button"
                onClick={() => setImgQuality('general')}
                className={`rounded-lg border py-1.5 text-[11px] font-medium ${
                  imgQuality === 'general'
                    ? 'border-[#26734d] bg-[#edf6f0] text-[#1c5e3c] dark:border-[#57c28a] dark:bg-[#192f24] dark:text-[#75d9a4]'
                    : 'border-[#cfd8ce] text-[#45594e] dark:border-[#2e4338] dark:text-[#a8bdb1]'
                }`}
              >
                Tốc độ nhanh
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#26734d] py-2 text-xs font-semibold text-white hover:bg-[#1e5c3d] disabled:opacity-50"
            >
              {loading ? 'Đang vẽ tranh...' : 'Tạo tác phẩm'}
            </button>
          </form>

          {generatedImage && (
            <div className="overflow-hidden rounded-lg border border-[#dce3db] dark:border-[#24362d]">
              <img
                src={generatedImage}
                alt="Tranh minh họa Thung Lũng Nắng Xanh"
                referrerPolicy="no-referrer"
                className="w-full object-cover"
              />
            </div>
          )}
        </section>
      )}

      {/* 5. Video Animation (Photo -> Video) & Lyria Music */}
      {mode === 'media' && (
        <div className="space-y-4">
          {/* Animate Photo into Video */}
          <section className="space-y-3 rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-[#26734d] dark:text-[#6fd39e]" />
              <h3 className="font-display text-sm font-semibold">
                Chuyển Ảnh thành Video (16:9 · 9:16)
              </h3>
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#cfd8ce] px-3 py-2 text-xs font-medium text-[#233329] hover:bg-[#eef2ed] dark:border-[#2e4338] dark:text-[#d5e4db] dark:hover:bg-[#1c2b23]">
                <Upload className="h-3.5 w-3.5" />
                Tải ảnh lên
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={handleCapture3D}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#cfd8ce] px-3 py-2 text-xs font-medium text-[#233329] hover:bg-[#eef2ed] dark:border-[#2e4338] dark:text-[#d5e4db] dark:hover:bg-[#1c2b23]"
              >
                <Camera className="h-3.5 w-3.5" />
                Chụp cảnh 3D
              </button>
            </div>

            {sourcePhotoUrl && (
              <img
                src={sourcePhotoUrl}
                alt="Ảnh nguồn tạo video"
                className="max-h-36 w-full rounded-lg border border-[#dce3db] object-cover dark:border-[#24362d]"
              />
            )}

            <form onSubmit={runAnimateVideo} className="space-y-2.5">
              <textarea
                rows={2}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder="Mô tả chuyển động cho video..."
                className="w-full rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-2 text-xs outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713]"
              />
              <div className="grid grid-cols-2 gap-2">
                {(['16:9', '9:16'] as const).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setVideoAspect(ar)}
                    className={`font-mono-tabular rounded-lg border py-1.5 text-xs font-medium ${
                      videoAspect === ar
                        ? 'border-[#26734d] bg-[#26734d] text-white'
                        : 'border-[#cfd8ce] text-[#394b41] dark:border-[#2e4338] dark:text-[#cfe0d6]'
                    }`}
                  >
                    {ar === '16:9' ? '16:9 Ngang' : '9:16 Dọc'}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={loading || !sourcePhotoBase64}
                className="w-full rounded-lg bg-[#26734d] py-2 text-xs font-semibold text-white hover:bg-[#1e5c3d] disabled:opacity-50"
              >
                {loading ? 'Đang kết xuất video...' : 'Tạo Video chuyển động'}
              </button>
            </form>

            {generatedVideo && (
              <video
                src={generatedVideo}
                controls
                loop
                className="w-full rounded-lg border border-[#dce3db] dark:border-[#24362d]"
              />
            )}
          </section>

          {/* Lyria Music Composer */}
          <section className="space-y-3 rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
            <div className="flex items-center gap-2">
              <Music className="h-4 w-4 text-[#c28222] dark:text-[#ebc06a]" />
              <h3 className="font-display text-sm font-semibold">
                Sáng tác Nhạc nền Thung Lũng (Lyria)
              </h3>
            </div>
            <form onSubmit={runGenerateMusic} className="space-y-2.5">
              <textarea
                rows={2}
                value={musicPrompt}
                onChange={(e) => setMusicPrompt(e.target.value)}
                className="w-full rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-2 text-xs outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713]"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMusicMode('clip')}
                  className={`rounded-lg border py-1.5 text-xs font-medium ${
                    musicMode === 'clip'
                      ? 'border-[#26734d] bg-[#26734d] text-white'
                      : 'border-[#cfd8ce] text-[#394b41] dark:border-[#2e4338] dark:text-[#cfe0d6]'
                  }`}
                >
                  Đoạn ngắn 30 giây
                </button>
                <button
                  type="button"
                  onClick={() => setMusicMode('pro')}
                  className={`rounded-lg border py-1.5 text-xs font-medium ${
                    musicMode === 'pro'
                      ? 'border-[#26734d] bg-[#26734d] text-white'
                      : 'border-[#cfd8ce] text-[#394b41] dark:border-[#2e4338] dark:text-[#cfe0d6]'
                  }`}
                >
                  Bản nhạc đầy đủ
                </button>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#26734d] py-2 text-xs font-semibold text-white hover:bg-[#1e5c3d] disabled:opacity-50"
              >
                {loading ? 'Đang sáng tác nhạc...' : 'Tạo bản nhạc nền'}
              </button>
            </form>

            {generatedMusic && (
              <div className="space-y-2 border-t border-[#e6ece5] pt-3 dark:border-[#22332a]">
                <audio controls src={generatedMusic.audioDataUrl} className="w-full" />
                {generatedMusic.lyrics && (
                  <p className="whitespace-pre-wrap text-[11px] text-[#55695e] dark:text-[#9cb3a6]">
                    {generatedMusic.lyrics}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
