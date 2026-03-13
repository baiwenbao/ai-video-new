import { init, RematchDispatch, RematchRootState } from '@rematch/core';
import updated, { ExtraModelsFromUpdated } from '@rematch/updated';
import loading, { ExtraModelsFromLoading } from '@rematch/loading';
import { models, RootModel } from './models';

type FullModel = ExtraModelsFromUpdated<RootModel, Date> &
  ExtraModelsFromLoading<RootModel>;

export const store = init<RootModel, FullModel>({
  models,
  plugins: [updated(), loading()],
  redux: {
    devtoolOptions: {
      disabled: process.env.NODE_ENV === 'production',
    },
  },
});

export type Store = typeof store;
export type Dispatch = RematchDispatch<RootModel>;
export type RootState = RematchRootState<RootModel, FullModel>;
