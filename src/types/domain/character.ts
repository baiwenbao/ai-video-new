export type CharacterType = 'protagonist' | 'major' | 'minor' | 'narrator';

export interface VoiceConfig {
  voiceType: string;
  name: string;
  speed?: number;
  pitch?: number;
}

export interface Character {
  name: string;
  visualPrompt: string;
  voice?: VoiceConfig;
  baseImage?: string;
}

export interface SceneCharacterRef {
  name: string;
  dialogue?: string;
  expression?: string;
  pose?: string;
  audio?: {
    path?: string;
    duration?: number;
  };
}

export interface SceneCharacter {
  name: string;
  dialogue?: string;
  baseImage?: string;
  voice?: VoiceConfig;
}

export interface CharacterPiece {
  name: string;
  path: string;
  duration: number;        // 时长 (秒)
  startTime: number;       // 在场景中的开始时间 (ms)
}

export interface CharacterProfile {
  name: string;
  visual: CharacterVisual;
  voice: VoiceConfig;
  metadata: CharacterMetadata;
}

export interface CharacterVisual {
  basePrompt: string;
  traits: VisualTraits;
  referenceImages: CharacterReferenceImage[];
  outfits: CharacterOutfit[];
}

export interface VisualTraits {
  appearance: string;
  ageApparent: string;
  distinctiveFeatures: string[];
  temperament: string;
}

export interface CharacterReferenceImage {
  id: string;
  source: 'generated' | 'uploaded';
  url: string;
  isPrimary: boolean;
  description?: string;
  seed?: number;
  createdAt: Date;
}

export interface CharacterOutfit {
  name: string;
  description: string;
  referenceImage?: string;
}

export interface CharacterMetadata {
  firstAppearance: number;
  appearanceCount: number;
  type: CharacterType;
  notes?: string;
}

export interface ArtStyle {
  name: string;
  modifiers: string[];
}
