import { act, renderHook, waitFor } from "@testing-library/react";
import { useSelectedRecords } from "./useSelectedRecords";

describe("useSelectedRecords", () => {
  beforeEach(() => {
    window.localStorage.clear();
    jest.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("loads stored IDs, toggles, adds batch, removes, and clears", async () => {
    window.localStorage.setItem(
      "luhansk-catalog-selected-ids",
      JSON.stringify([10, 20]),
    );

    const { result } = renderHook(() => useSelectedRecords());

    await waitFor(() => {
      expect(result.current.selectedIds).toEqual([10, 20]);
    });

    act(() => {
      result.current.toggle(30);
    });
    expect(result.current.isSelected(30)).toBe(true);
    expect(result.current.count).toBe(3);

    act(() => {
      result.current.toggle(10);
    });
    expect(result.current.isSelected(10)).toBe(false);

    act(() => {
      result.current.addMany([20, 40, 50]);
    });
    expect(result.current.selectedIds).toEqual([30, 20, 40, 50]);

    act(() => {
      result.current.remove(40);
    });
    expect(result.current.isSelected(40)).toBe(false);

    act(() => {
      result.current.clear();
    });
    expect(result.current.count).toBe(0);
  });
});
