// client/src/lib/redux/store.ts
import { combineSlices, configureStore } from '@reduxjs/toolkit';
import { postsSlice } from './slices/postsSlice';

/**
 * Порожній інтерфейс для module augmentation (RTK 2 lazy slices).
 * Модулі адмінки в v1.1+ зможуть розширювати його у власному чанку
 * та підключати свої слайси/RTK Query API через `injectAdminSlice`,
 * не завантажуючи код адмінки у публічний бандл.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface LazyLoadedSlices {}

export const rootReducer =
  combineSlices(postsSlice).withLazyLoadedSlices<LazyLoadedSlices>();

export const store = configureStore({
  reducer: rootReducer,
});

export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;
