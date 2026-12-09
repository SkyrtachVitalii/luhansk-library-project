import React from "react";
import { fireEvent, render } from "@testing-library/react";
import PostEditorCanvas from "./PostEditorCanvas";

interface MockChain {
  focus: jest.Mock<MockChain, [position?: string]>;
  insertContentAt: jest.Mock<MockChain, [pos: number, content: unknown]>;
  run: jest.Mock<boolean, []>;
}

const runMock = jest.fn<boolean, []>(() => true);
const chainObj: MockChain = {} as MockChain;
const focusMock = jest.fn<MockChain, [position?: string]>(() => chainObj);
const insertContentAtMock = jest.fn<MockChain, [pos: number, content: unknown]>(
  () => chainObj,
);
chainObj.focus = focusMock;
chainObj.insertContentAt = insertContentAtMock;
chainObj.run = runMock;

const chainMock = jest.fn(() => chainObj);

const mockEditor = {
  state: {
    doc: {
      lastChild: { isTextblock: true },
      content: { size: 10 },
    },
    selection: {
      $from: {
        parent: { textContent: "" },
        start: () => 0,
        end: () => 0,
      },
    },
  },
  storage: {
    characterCount: {
      characters: () => 0,
      words: () => 0,
    },
  },
  isActive: () => false,
  getAttributes: () => ({}),
  chain: chainMock,
  can: () => ({
    undo: () => false,
    redo: () => false,
  }),
};

jest.mock("@tiptap/react", () => ({
  useEditor: () => mockEditor,
  EditorContent: () => <div data-testid="tiptap-editor-content" />,
}));

jest.mock("@/components/PostSlider/PostSlider", () => {
  return function MockPostSlider() {
    return <div data-testid="mock-post-slider" />;
  };
});

jest.mock("./EditorToolbar", () => {
  return function MockEditorToolbar() {
    return <div data-testid="editor-toolbar" />;
  };
});

describe("PostEditorCanvas", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEditor.state.doc.lastChild = { isTextblock: true };
  });

  it("focuses the editor at the end when clicking empty editorArea space", () => {
    const { container } = render(
      <PostEditorCanvas onChange={jest.fn()} />,
    );

    const editorArea = container.querySelector(".editorArea") as HTMLElement;
    expect(editorArea).toBeInTheDocument();

    fireEvent.click(editorArea);

    expect(chainMock).toHaveBeenCalledTimes(1);
    expect(focusMock).toHaveBeenCalledWith("end");
    expect(insertContentAtMock).not.toHaveBeenCalled();
    expect(runMock).toHaveBeenCalledTimes(1);
  });

  it("appends a paragraph when clicking empty editorArea space after a non-textblock node", () => {
    mockEditor.state.doc.lastChild = { isTextblock: false };

    const { container } = render(
      <PostEditorCanvas onChange={jest.fn()} />,
    );

    const editorArea = container.querySelector(".editorArea") as HTMLElement;
    fireEvent.click(editorArea);

    expect(insertContentAtMock).toHaveBeenCalledWith(10, { type: "paragraph" });
    expect(runMock).toHaveBeenCalledTimes(1);
  });
});
