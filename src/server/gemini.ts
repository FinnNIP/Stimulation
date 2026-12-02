import { GoogleGenAI, ThinkingLevel } from '@google/genai';

function createClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('Thiếu khóa GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra trong Settings > Secrets.'),
      { status: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; code?: number; message?: string };
  const raw = err?.message || String(error);
  const status = err?.status || err?.code || 500;

  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return {
      status: 429,
      message:
        'Mô hình này yêu cầu khóa API có bật thanh toán hoặc đã đạt giới hạn lượt gọi. Bạn có thể chọn khóa API trả phí trong Settings > Secrets.',
    };
  }
  if (status === 403 || /PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message:
        'Khóa API hiện tại chưa có quyền truy cập mô hình này. Vui lòng kiểm tra khóa API trong Settings > Secrets.',
    };
  }
  if (status === 400 || /API_KEY_INVALID/i.test(raw)) {
    return {
      status: 400,
      message: raw.includes('API_KEY')
        ? 'Khóa API không hợp lệ. Vui lòng kiểm tra trong Settings > Secrets.'
        : `Yêu cầu không hợp lệ: ${raw}`,
    };
  }
  return {
    status: typeof status === 'number' && status >= 400 && status < 600 ? status : 500,
    message: raw || 'Đã xảy ra lỗi khi gọi dịch vụ Gemini.',
  };
}

/**
 * Low-latency citizen free-will whisper response (gemini-3.1-flash-lite)
 */
export async function generateCitizenWhisperReply(params: {
  citizenName: string;
  age: number;
  job: string;
  personality: string;
  currentWish: string;
  activeLaws: string[];
  weather: string;
  whisper: string;
}) {
  const ai = createClient();
  const prompt = [
    `Bạn đang nhập vai cư dân "${params.citizenName}" (${params.age} tuổi, nghề: ${params.job}, tính cách: ${params.personality}) sống tại Thung Lũng Nắng Xanh.`,
    `Nguyện vọng cá nhân hiện tại của bạn: "${params.currentWish}".`,
    `Thời tiết hiện tại: ${params.weather}.`,
    `Pháp luật hiện hành của thung lũng mà bạn luôn tôn trọng: ${params.activeLaws.join(' | ')}.`,
    `Người quan sát vừa thì thầm với bạn: "${params.whisper}".`,
    `Hãy trả lời bằng tiếng Việt thật tự nhiên, ngắn gọn (1-2 câu tối đa 35 từ), thể hiện rõ TỰ DO Ý CHÍ (bạn có quyền đồng ý hoặc từ chối khéo nếu trái nguyện vọng hoặc trái pháp luật thung lũng). Không dùng markdown.`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite',
    contents: prompt,
  });

  return (response.text ?? '').trim();
}

/**
 * Google Search Grounding (gemini-4-hydrogen + googleSearch)
 */
export async function searchSolarpunkIdeas(query: string) {
  const ai = createClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Bạn là cố vấn sinh thái & quản trị cộng đồng của Thung Lũng Nắng Xanh. Hãy tìm kiếm thông tin thực tế, cập nhật về: "${query}". Trả lời bằng tiếng Việt rõ ràng, súc tích, kèm gợi ý áp dụng vào đời sống bền vững và pháp luật cộng đồng.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = chunks
    .filter((c) => c.web?.uri)
    .map((c) => ({
      title: c.web?.title || c.web?.uri || 'Nguồn tham khảo',
      uri: c.web?.uri || '',
    }));

  return {
    text: (response.text ?? '').trim(),
    sources,
  };
}

/**
 * Google Maps Grounding (gemini-4-hydrogen + googleMaps)
 */
export async function exploreRealEcoPlaces(params: {
  query: string;
  latitude?: number;
  longitude?: number;
}) {
  const ai = createClient();
  const hasCoords =
    typeof params.latitude === 'number' &&
    typeof params.longitude === 'number' &&
    Number.isFinite(params.latitude) &&
    Number.isFinite(params.longitude);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Hãy gợi ý các địa điểm thực tế (làng sinh thái, vườn thực vật, công viên xanh, không gian cộng đồng bền vững) phù hợp với yêu cầu: "${params.query}". Trả lời bằng tiếng Việt sinh động.`,
    config: {
      tools: [{ googleMaps: {} }],
      ...(hasCoords
        ? {
            toolConfig: {
              retrievalConfig: {
                latLng: {
                  latitude: params.latitude!,
                  longitude: params.longitude!,
                },
              },
            },
          }
        : {}),
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const places: Array<{ title: string; uri: string; snippet?: string }> = [];

  for (const chunk of chunks) {
    const mapsChunk = chunk.maps;
    if (mapsChunk?.uri) {
      const reviewSnippets = (
        mapsChunk.placeAnswerSources as
          | { reviewSnippets?: Array<{ content?: string; uri?: string }> }
          | undefined
      )?.reviewSnippets;
      places.push({
        title: mapsChunk.title || 'Địa điểm trên Google Maps',
        uri: mapsChunk.uri,
        snippet: reviewSnippets?.[0]?.content,
      });
    }
  }

  return {
    text: (response.text ?? '').trim(),
    places,
  };
}

/**
 * Deep Thinking Council & Constitutional Philosopher (gemini-4-carbon + ThinkingLevel.HIGH)
 * Do NOT set maxOutputTokens.
 */
export async function runDeepCouncilAnalysis(params: {
  question: string;
  valleySummary: string;
}) {
  const ai = createClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-carbon',
    contents: [
      `Bối cảnh hiện tại của Thung Lũng Nắng Xanh:\n${params.valleySummary}`,
      `Câu hỏi chiến lược / phân tích hiến pháp & ý chí tự do:\n${params.question}`,
      `Hãy suy luận sâu sắc bằng tiếng Việt về sự cân bằng giữa TỰ DO Ý CHÍ của từng cư dân và PHÁP LUẬT cộng đồng, phân tích nguyện vọng qua hòm phiếu và đề xuất 2-3 sáng kiến chính sách thực tế.`,
    ].join('\n\n'),
    config: {
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.HIGH,
      },
    },
  });

  return {
    text: (response.text ?? '').trim(),
  };
}

/**
 * High-Quality Image Generation with Aspect Ratio & Resolution Control
 * Uses gemini-3-pro-image or gemini-nano-banana-2.1
 */
export async function generateValleyArtwork(params: {
  prompt: string;
  aspectRatio: string;
  imageSize: '1K' | '2K' | '4K';
  qualityMode: 'studio' | 'general';
}) {
  const ai = createClient();
  const allowedRatios = new Set([
    '1:1',
    '2:3',
    '3:2',
    '3:4',
    '4:3',
    '9:16',
    '16:9',
    '21:9',
  ]);
  const safeRatio = allowedRatios.has(params.aspectRatio) ? params.aspectRatio : '16:9';
  const safeSize = ['1K', '2K', '4K'].includes(params.imageSize) ? params.imageSize : '1K';
  const model =
    params.qualityMode === 'studio'
      ? 'gemini-3-pro-image'
      : 'gemini-nano-banana-2.1';

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        {
          text: `Solarpunk ecological valley illustration of Thung Lũng Nắng Xanh: ${params.prompt}`,
        },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: safeRatio,
        imageSize: safeSize,
      },
    },
  });

  let imageUrl: string | null = null;
  let caption = '';

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      imageUrl = `data:${mime};base64,${part.inlineData.data}`;
    } else if (part.text) {
      caption += part.text;
    }
  }

  if (!imageUrl) {
    throw new Error('Mô hình không trả về dữ liệu ảnh. Hãy thử mô tả chi tiết hơn.');
  }

  return { imageUrl, caption: caption.trim(), model };
}

/**
 * Animate Uploaded Image into Video via Interactions API (gemini-omni-1.2-flash)
 */
export async function animatePhotoToVideo(params: {
  imageBase64: string;
  mimeType: string;
  motionPrompt: string;
  aspectRatio: '16:9' | '9:16';
}) {
  const ai = createClient();
  const safeAspect: '16:9' | '9:16' = params.aspectRatio === '9:16' ? '9:16' : '16:9';

  const interaction = await ai.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input: [
        {
          type: 'image',
          mime_type: params.mimeType || 'image/png',
          data: params.imageBase64,
        },
        {
          type: 'text',
          text: params.motionPrompt || 'Gentle camera glide over a serene sunlit Solarpunk valley with swaying trees and sparkling water.',
        },
      ],
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: safeAspect,
      },
    },
    { timeout: 300000 }
  );

  const videoPart = interaction.output_video;
  if (!videoPart || !videoPart.data) {
    throw new Error('Không nhận được dữ liệu video từ gemini-omni-1.2-flash.');
  }

  const mime = videoPart.mime_type || 'video/mp4';
  return {
    videoDataUrl: `data:${mime};base64,${videoPart.data}`,
  };
}

/**
 * Generate Music using Lyria (lyria-3-clip-preview or lyria-3-pro-preview)
 */
export async function generateValleyMusic(params: {
  prompt: string;
  mode: 'clip' | 'pro';
}) {
  const ai = createClient();
  const model =
    params.mode === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

  const response = await ai.models.generateContentStream({
    model,
    contents: params.prompt,
  });

  const audioChunks: Buffer[] = [];
  let lyrics = '';
  let mimeType = 'audio/mpeg';

  for await (const chunk of response) {
    const parts = chunk.candidates?.[0]?.content?.parts;
    if (!parts) continue;
    for (const part of parts) {
      if (part.inlineData?.data) {
        if (audioChunks.length === 0 && part.inlineData.mimeType) {
          mimeType = part.inlineData.mimeType;
        }
        audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
      }
      if (part.text) {
        lyrics += part.text;
      }
    }
  }

  if (audioChunks.length === 0) {
    throw new Error('Không nhận được dữ liệu âm thanh từ Lyria.');
  }

  const audioBase64 = Buffer.concat(audioChunks).toString('base64');
  return {
    audioDataUrl: `data:${mimeType};base64,${audioBase64}`,
    lyrics: lyrics.trim(),
    model,
  };
}
