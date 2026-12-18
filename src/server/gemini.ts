import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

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
  if (status === 503 || /UNAVAILABLE|high demand/i.test(raw)) {
    return {
      status: 503,
      message: 'Máy chủ Gemini AI đang tạm quá tải trong giây lát. Bạn hãy bấm thử lại sau vài giây nhé.',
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

const VALID_LANDMARKS = [
  'plaza',
  'farm',
  'market',
  'lab',
  'school',
  'clinic',
  'homes_west',
  'homes_east',
] as const;

export type ValidLandmarkId = (typeof VALID_LANDMARKS)[number];

/**
 * Independent AI mind reasoning for a citizen (gemini-4-hydrogen, structured JSON).
 * Gives a citizen genuine autonomous thought, intention, destination choice, and spoken remark
 * shaped by their personality traits, emotion, weather, memories, and current valley context.
 */
export async function generateCitizenAutonomousThought(params: {
  citizenName: string;
  age: number;
  stage: string;
  job: string;
  civicOfficeTitle?: string | null;
  personality: string;
  traits: { extraversion: number; optimism: number; ambition: number };
  emotion: { label: string; intensity: number; cause: string };
  weather: string;
  season: string;
  day: number;
  timeLabel: string;
  homeName: string;
  wealth: number;
  economicTier: string;
  relationshipStatus: string;
  partnerName?: string | null;
  petSummary?: string | null;
  currentActivity: string;
  recentActivities: string[];
  recentMilestones: string[];
  activeLaws: string[];
  electionTitle?: string | null;
}) {
  const ai = createClient();

  const extDesc =
    params.traits.extraversion >= 65
      ? `Hướng ngoại (${params.traits.extraversion}/100)`
      : params.traits.extraversion <= 35
        ? `Hướng nội (${params.traits.extraversion}/100)`
        : `Cân bằng hướng nội/ngoại (${params.traits.extraversion}/100)`;
  const optDesc =
    params.traits.optimism >= 65
      ? `Lạc quan (${params.traits.optimism}/100)`
      : params.traits.optimism <= 35
        ? `Thận trọng/Bi quan (${params.traits.optimism}/100)`
        : `Thực tế (${params.traits.optimism}/100)`;
  const ambDesc =
    params.traits.ambition >= 65
      ? `Tham vọng (${params.traits.ambition}/100)`
      : params.traits.ambition <= 35
        ? `Thỏa mãn/An nhiên (${params.traits.ambition}/100)`
        : `Cầu tiến vừa phải (${params.traits.ambition}/100)`;

  const prompt = [
    `Hãy suy luận hoàn toàn ĐỘC LẬP với tư cách là cư dân "${params.citizenName}" (${params.age} tuổi, ${params.stage}, nghề: ${params.job}${params.civicOfficeTitle ? `, chức vụ dân bầu: ${params.civicOfficeTitle}` : ''}) sống tự do tại Thung Lũng Nắng Xanh.`,
    `Tính cách & chỉ số tâm lý: ${params.personality} | ${extDesc} | ${optDesc} | ${ambDesc}.`,
    `Hoàn cảnh hiện tại: Ngày ${params.day} (${params.timeLabel}, Mùa ${params.season}, thời tiết: ${params.weather}), sống tại ${params.homeName}, tài chính ${params.wealth} Đồng Nắng (${params.economicTier}), tình cảm: ${params.relationshipStatus}${params.partnerName ? ` với ${params.partnerName}` : ''}${params.petSummary ? `, thú cưng: ${params.petSummary}` : ''}.`,
    `Cảm xúc hiện tại: ${params.emotion.label} (${params.emotion.intensity}%) — ${params.emotion.cause}.`,
    `Đang làm: ${params.currentActivity}.`,
    params.recentActivities.length > 0
      ? `Các hoạt động gần đây hôm nay: ${params.recentActivities.slice(0, 4).join(' ; ')}.`
      : '',
    params.recentMilestones.length > 0
      ? `Ký ức nổi bật trong đời: ${params.recentMilestones.slice(-3).join(' ; ')}.`
      : '',
    params.activeLaws.length > 0
      ? `Luật hiện hành tôn trọng: ${params.activeLaws.slice(0, 3).join(' ; ')}.`
      : '',
    params.electionTitle && params.age >= 15 ? `Kỳ bầu cử đang mở: ${params.electionTitle}.` : '',
    params.age <= 1
      ? `LƯU Ý ĐỘ TUỔI: Đây là EM BÉ SƠ SINH (${params.age} tuổi), chưa biết nói sõi hay đi làm. Hãy viết cảm nhận giác quan ngây thơ, hồn nhiên của bé (hơi ấm cha mẹ, mùi sữa, ánh nắng, tiếng hát ru) và CHỈ chọn địa điểm ở nhà (homes_west hoặc homes_east).`
      : params.age <= 3
        ? `LƯU Ý ĐỘ TUỔI: Đây là BÉ TẬP ĐI (${params.age} tuổi), nói bi bô ngây ngô, luôn quanh quẩn bên cha mẹ ở nhà, không đi làm hay bàn chuyện người lớn. Chọn địa điểm ở nhà (homes_west hoặc homes_east).`
        : `Hãy tự suy nghĩ như một con người thật (không hề biết mình đang ở trong mô phỏng), viết hoàn toàn bằng tiếng Việt tự nhiên, chân thật, giàu cảm xúc riêng phù hợp với bộ chỉ số tính cách ở trên.`,
    `Chọn 1 địa điểm phù hợp nhất trong danh sách: plaza (Quảng trường & Hòm phiếu), farm (Nhà kính & Nông trại), market (Chợ ven sông), lab (Viện sáng chế), school (Trường học rừng), clinic (Trạm y tế thảo mộc), homes_west (Khu nhà đồi tây), homes_east (Khu nhà ven sông đông).`,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Bạn là dòng suy nghĩ nội tâm độc lập của một cư dân sống tại Thung Lũng Nắng Xanh. Luôn trả về JSON hợp lệ theo schema. Giọng văn tự nhiên, đời thường, không dùng markdown hay ký tự thừa. Suy nghĩ nội tâm tối đa 2 câu ngắn; hoạt động tối đa 10 từ; lời nói thành tiếng tối đa 16 từ.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          innerThought: {
            type: Type.STRING,
            description: 'Suy nghĩ nội tâm ngôi thứ nhất (1-2 câu tiếng Việt chân thật).',
          },
          dailyIntention: {
            type: Type.STRING,
            description: 'Dự định cá nhân ngắn gọn trong ngày (1 câu ngắn).',
          },
          chosenActivity: {
            type: Type.STRING,
            description: 'Hành động cụ thể cư dân tự quyết định làm tiếp theo (4-10 từ).',
          },
          chosenLandmark: {
            type: Type.STRING,
            description:
              'Một trong: plaza, farm, market, lab, school, clinic, homes_west, homes_east.',
          },
          spokenLine: {
            type: Type.STRING,
            description: 'Một câu nói tự nhiên buột miệng hoặc nói với hàng xóm (tối đa 16 từ).',
          },
        },
        required: [
          'innerThought',
          'dailyIntention',
          'chosenActivity',
          'chosenLandmark',
          'spokenLine',
        ],
      },
    },
  });

  const raw = (response.text ?? '').trim();
  const parsed = JSON.parse(raw) as {
    innerThought?: string;
    dailyIntention?: string;
    chosenActivity?: string;
    chosenLandmark?: string;
    spokenLine?: string;
  };

  const landmark = VALID_LANDMARKS.includes(parsed.chosenLandmark as ValidLandmarkId)
    ? (parsed.chosenLandmark as ValidLandmarkId)
    : 'plaza';

  return {
    innerThought: String(parsed.innerThought || '').trim().slice(0, 280),
    dailyIntention: String(parsed.dailyIntention || '').trim().slice(0, 200),
    chosenActivity: String(parsed.chosenActivity || '').trim().slice(0, 100),
    chosenLandmark: landmark,
    spokenLine: String(parsed.spokenLine || '').trim().slice(0, 140),
  };
}

/**
 * Daily 1-sentence AI personal diary reflection synthesized from a citizen's milestones,
 * daily events, personality traits, and current emotion (gemini-4-hydrogen).
 */
export async function generateCitizenDailyDiary(params: {
  citizenName: string;
  age: number;
  job: string;
  personality: string;
  traits: { extraversion: number; optimism: number; ambition: number };
  emotion: { label: string; intensity: number; cause: string };
  day: number;
  season: string;
  weather: string;
  dayActivities: string[];
  milestones: string[];
  recentMemories: string[];
  partnerName?: string | null;
  petSummary?: string | null;
}) {
  const ai = createClient();

  const prompt = [
    `Hãy viết một dòng nhật ký cá nhân của cư dân "${params.citizenName}" (${params.age} tuổi, nghề ${params.job}, tính cách: ${params.personality}) vào Ngày ${params.day}, Mùa ${params.season} (thời tiết: ${params.weather}).`,
    `Chỉ số tính cách: Hướng ngoại ${params.traits.extraversion}/100, Lạc quan ${params.traits.optimism}/100, Tham vọng ${params.traits.ambition}/100.`,
    `Cảm xúc nổi bật hôm nay: ${params.emotion.label} (${params.emotion.intensity}%) — ${params.emotion.cause}.`,
    params.partnerName ? `Bạn đời/Người yêu: ${params.partnerName}.` : '',
    params.petSummary ? `Thú cưng: ${params.petSummary}.` : '',
    params.dayActivities.length > 0
      ? `Hoạt động đã làm trong ngày: ${params.dayActivities.slice(0, 6).join(' ; ')}.`
      : 'Hoạt động trong ngày: Sinh hoạt thường nhật quanh thung lũng.',
    params.milestones.length > 0
      ? `Các cột mốc (milestones) quan trọng trong đời: ${params.milestones.slice(-4).join(' ; ')}.`
      : '',
    params.recentMemories.length > 0
      ? `Ký ức gần đây: ${params.recentMemories.slice(0, 4).join(' ; ')}.`
      : '',
    params.age <= 1
      ? `Yêu cầu: Vì bé mới ${params.age} tuổi (sơ sinh), hãy viết ĐÚNG 1 câu ngắn dễ thương như sổ tay cha mẹ ghi hộ hoặc cảm nhận ngây thơ đầu đời của bé về hơi ấm gia đình, giấc ngủ ngoan hoặc tiếng hát ru trong ngày.`
      : params.age <= 3
        ? `Yêu cầu: Vì bé mới ${params.age} tuổi (tập đi), hãy viết ĐÚNG 1 câu ngắn hồn nhiên, trong trẻo về những bước chập chững, niềm vui chơi đồ gỗ hay vòng tay cha mẹ hôm nay.`
        : `Yêu cầu: Viết ĐÚNG 1 câu ngắn giàu cảm xúc, sâu sắc, ngôi thứ nhất ("Mình..." hoặc "Hôm nay..."), thể hiện rõ tính cách (${params.traits.optimism < 40 ? 'hơi trầm tư/thận trọng' : params.traits.optimism > 65 ? 'tươi sáng/lạc quan' : 'chân thành'}, ${params.traits.extraversion < 40 ? 'hướng nội, sâu lắng' : params.traits.extraversion > 65 ? 'cởi mở, gắn kết cộng đồng' : 'hài hòa'}) và phản ánh sự kiện hoặc cột mốc nổi bật nhất trong ngày.`,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Bạn viết nhật ký cá nhân cho cư dân Thung Lũng Nắng Xanh. Trả về JSON đúng schema. Trường sentence PHẢI là đúng 1 câu tiếng Việt ngắn gọn, tự nhiên, sâu lắng (15-35 từ), không ngoặc kép thừa, không markdown.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Tiêu đề ngắn 4-8 từ cho dòng nhật ký hôm nay.',
          },
          sentence: {
            type: Type.STRING,
            description: 'Đúng 1 câu tiếng Việt ngắn gọn ghi lại cảm xúc hoặc sự kiện nổi bật nhất trong ngày.',
          },
          category: {
            type: Type.STRING,
            description: 'Một trong: daily, love, achievement, setback, pet, culture, milestone.',
          },
        },
        required: ['title', 'sentence', 'category'],
      },
    },
  });

  const raw = (response.text ?? '').trim();
  const parsed = JSON.parse(raw) as {
    title?: string;
    sentence?: string;
    category?: string;
  };

  const allowedCats = new Set([
    'daily',
    'love',
    'achievement',
    'setback',
    'pet',
    'culture',
    'milestone',
  ]);
  const category = allowedCats.has(parsed.category || '')
    ? (parsed.category as 'daily' | 'love' | 'achievement' | 'setback' | 'pet' | 'culture' | 'milestone')
    : 'daily';

  return {
    title: String(parsed.title || `Ghi chép Ngày ${params.day}`).trim().slice(0, 90),
    sentence: String(parsed.sentence || '').trim().slice(0, 260),
    category,
  };
}
