// client/src/lib/redux/store.ts
import { configureStore } from '@reduxjs/toolkit';
import postsReducer from './slices/postsSlice';

/**
 * RTK Query більше не підключений: єдиний ендпоінт (`postsApi.getPosts`)
 * обслуговував сторінки сайту, які тепер завантажують дані на сервері через
 * `@/api/posts.server`. Адмінка, коли дійде до мутацій, оголосить власний API
 * і додасть його reducer та middleware сюди.
 */
export const store = configureStore({
  reducer: {
    posts: postsReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
