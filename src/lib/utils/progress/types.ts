export type ProcessingStep = 'parseChapter' | 'generateCharacterReferences' | 'generateAudio' | 'processScene' | 'computeTimeline';

export interface ProcessProgress {
  currentScene: number;
  totalScenes: number;
  currentStep?: ProcessingStep;
  startedAt?: Date;
  lastUpdatedAt?: Date;
}
