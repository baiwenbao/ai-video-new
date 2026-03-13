import { 
  VOICE_LIBRARY, 
  getDefaultNarrationVoice,
} from '@/lib/constants/voices';

export interface CharacterInfo {
  name: string;
  visualPrompt: string;
  voice: {
    voiceType: string;
    name: string;
    speed?: number;
    pitch?: number;
  };
}

interface SceneCharacter {
  name: string;
  dialogue?: string;
  voiceType?: string;
  voice?: {
    voiceType: string;
    name: string;
    speed?: number;
    pitch?: number;
  };
}

export function extractCharacters(scenes: Partial<{ characters?: SceneCharacter[] }>[]): CharacterInfo[] {
  const characterMap = new Map<string, CharacterInfo>();
  
  for (const scene of scenes) {
    if (!scene.characters) continue;
    
    for (const char of scene.characters) {
      if (!char.name || characterMap.has(char.name)) continue;
      
      const voiceType = char.voiceType || char.voice?.voiceType || VOICE_LIBRARY.male_youth_sunny.voiceType;
      const voiceConfig = Object.values(VOICE_LIBRARY).find(v => v.voiceType === voiceType);
      
      characterMap.set(char.name, {
        name: char.name,
        visualPrompt: '',
        voice: {
          voiceType: voiceType,
          name: voiceConfig?.name || '默认男声',
          speed: voiceConfig?.speed,
          pitch: voiceConfig?.pitch,
        },
      });
    }
  }
  
  return Array.from(characterMap.values());
}

export function getNarrationVoice(): { voiceType: string; name: string; speed: number; pitch: number } {
  const voice = getDefaultNarrationVoice();
  return {
    voiceType: voice.voiceType,
    name: voice.name,
    speed: voice.speed,
    pitch: voice.pitch,
  };
}
