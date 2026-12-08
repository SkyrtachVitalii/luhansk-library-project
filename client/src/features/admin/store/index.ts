import { rootReducer } from "@/lib/redux/store";

/**
 * Реєструє адмінський Redux-слайс у спільному store лише в момент
 * завантаження відповідного чанка адмін-панелі (RTK 2 combineSlices).
 *
 * У v1.1+ кожен новий адмін-слайс або RTK Query API має:
 * 1) розширити `LazyLoadedSlices` через `declare module '@/lib/redux/store'`,
 * 2) зареєструвати себе викликом `injectAdminSlice(slice)`.
 */
export const injectAdminSlice = rootReducer.inject.bind(rootReducer);
