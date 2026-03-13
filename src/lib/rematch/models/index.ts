import { Models } from '@rematch/core';
import { project } from './project';
import { scene } from './scene';
import { ui } from './ui';

export interface RootModel extends Models<RootModel> {
  project: typeof project;
  scene: typeof scene;
  ui: typeof ui;
}

export const models: RootModel = {
  project,
  scene,
  ui,
};

export { project, scene, ui };
