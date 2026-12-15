import fs from 'fs';
import path from 'path';

export interface StoreAiChatConfig {
  storeId: string;
  enabled: boolean;
  conciergeName: string;
  conciergeTitle: string;
  avatarIcon: string;
  greetingMessage: string;
  personaTone: 'regal-curator' | 'modern-artisan' | 'warm-concierge';
  systemPrompt?: string;
  quickQuestions: string[];
  enableVoice: boolean;
  speechRate?: number;
  speechPitch?: number;
  enableMediaUpload: boolean;
  handoverWhatsapp: string;
  handoverEmail: string;
  announcePromos: boolean;
  updatedAt: string;
}

const FALLBACK_FILE = path.join(process.cwd(), 'lib', 'data', 'fallback', 'ai-chat-config.json');

const DEFAULT_CONFIGS: Record<string, StoreAiChatConfig> = {
  artisancrafts: {
    storeId: 'artisancrafts',
    enabled: true,
    conciergeName: 'Aria',
    conciergeTitle: 'Senior Atelier Curator & GI Specialist',
    avatarIcon: '✨',
    greetingMessage:
      'Namaste & Welcome! I am Aria, your personal artisan concierge. Ask me anything regarding authentic GI craft certifications, custom temple bells, wedding heirlooms, or current store privileges.',
    personaTone: 'regal-curator',
    quickQuestions: [
      '🏷️ Current Store Offers & Discount Codes',
      '🏺 How to verify GI Brassware authenticity?',
      '🚚 Transit insurance & delivery timeline',
      '🎁 Recommend handcrafted wedding heirlooms',
      '💬 Connect with Master Artisan directly',
    ],
    enableVoice: true,
    speechRate: 0.89,
    speechPitch: 1.03,
    enableMediaUpload: true,
    handoverWhatsapp: '+91 91234 56789',
    handoverEmail: 'concierge@artisancrafts.in',
    announcePromos: true,
    updatedAt: new Date().toISOString(),
  },
};

function loadAllConfigs(): Record<string, StoreAiChatConfig> {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const data = fs.readFileSync(FALLBACK_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (typeof parsed === 'object' && parsed !== null) {
        return { ...DEFAULT_CONFIGS, ...parsed };
      }
    }
  } catch (err) {
    console.warn('[aiChatConfigService] Could not read config file:', err);
  }
  return { ...DEFAULT_CONFIGS };
}

function saveAllConfigs(configs: Record<string, StoreAiChatConfig>): void {
  try {
    const dir = path.dirname(FALLBACK_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(configs, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[aiChatConfigService] Could not save config file:', err);
  }
}

export const aiChatConfigService = {
  async getConfig(storeId: string = 'artisancrafts'): Promise<StoreAiChatConfig> {
    const all = loadAllConfigs();
    const isArtisan = storeId === 'artisancrafts' || storeId === 'store_artisan_01' || storeId === 'store_artisan_crafts';
    const baseDefault: StoreAiChatConfig = isArtisan
      ? DEFAULT_CONFIGS.artisancrafts
      : {
          storeId,
          enabled: true,
          conciergeName: 'Live Support',
          conciergeTitle: 'Customer Care',
          avatarIcon: '💬',
          greetingMessage:
            'Hello! Welcome to Live Support. Ask anything about tracking your orders, active offers, or product details.',
          personaTone: 'warm-concierge',
          quickQuestions: [
            '🏷️ Current Store Offers & Discount Codes',
            '🚚 Shipping & delivery timeline',
            '🔄 Return & warranty policy',
            '💬 Connect with Store Support',
          ],
          enableVoice: true,
          speechRate: 0.92,
          speechPitch: 1.0,
          enableMediaUpload: true,
          handoverWhatsapp: '',
          handoverEmail: '',
          announcePromos: true,
          updatedAt: new Date().toISOString(),
        };
    const existing = all[storeId] || baseDefault;
    return {
      ...baseDefault,
      ...existing,
      speechRate: existing.speechRate ?? baseDefault.speechRate ?? 0.89,
      speechPitch: existing.speechPitch ?? baseDefault.speechPitch ?? 1.03,
    };
  },

  async updateConfig(storeId: string, partial: Partial<StoreAiChatConfig>): Promise<StoreAiChatConfig> {
    const all = loadAllConfigs();
    const existing = all[storeId] || {
      ...DEFAULT_CONFIGS.artisancrafts,
      storeId,
    };
    const updated: StoreAiChatConfig = {
      ...existing,
      ...partial,
      storeId,
      updatedAt: new Date().toISOString(),
    };
    all[storeId] = updated;
    saveAllConfigs(all);
    return updated;
  },
};

export const getConfig = aiChatConfigService.getConfig.bind(aiChatConfigService);
export const updateConfig = aiChatConfigService.updateConfig.bind(aiChatConfigService);
