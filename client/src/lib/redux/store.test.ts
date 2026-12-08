import { combineSlices, configureStore, createSlice } from '@reduxjs/toolkit';
import { postsSlice } from './slices/postsSlice';
import { store as appStore } from './store';

describe('Redux store lazy slice architecture', () => {
  it('initializes root store with only public slices', () => {
    const state = appStore.getState();
    expect(Object.keys(state)).toEqual(['posts']);
  });

  it('supports runtime injection of admin slices via combineSlices', () => {
    const mockAdminSlice = createSlice({
      name: 'adminDraft',
      initialState: { title: 'initial' },
      reducers: {
        setTitle(state, action: { payload: string }) {
          state.title = action.payload;
        },
      },
    });

    interface TestLazySlices {
      adminDraft?: ReturnType<typeof mockAdminSlice.reducer>;
    }

    const testRootReducer =
      combineSlices(postsSlice).withLazyLoadedSlices<TestLazySlices>();
    const testStore = configureStore({ reducer: testRootReducer });

    expect(testStore.getState().adminDraft).toBeUndefined();

    testRootReducer.inject(mockAdminSlice);
    testStore.dispatch(mockAdminSlice.actions.setTitle('updated'));

    expect(testStore.getState().adminDraft).toEqual({ title: 'updated' });
  });
});
