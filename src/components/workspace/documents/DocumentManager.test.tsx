import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  act,
  waitFor,
} from "@testing-library/react";
import React from "react";

// Mocks
vi.mock("@/services/firebase", () => ({
  isFirebaseConfigured: false,
}));

vi.mock("@/services/firebaseAuth", () => ({
  authService: { isAuthenticated: () => false },
}));

const mocks = vi.hoisted(() => ({
  uploadDocument: vi.fn(),
  deleteDocument: vi.fn(),
}));
vi.mock("@/services/firebaseDatabase", () => ({
  firebaseDatabase: {
    uploadDocument: (...a: unknown[]) => mocks.uploadDocument(...a),
    deleteDocument: (...a: unknown[]) => mocks.deleteDocument(...a),
  },
}));

import { DocumentManager } from "./DocumentManager";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DocumentManager", () => {
  it("adds a local image and calls onDocumentsChange", async () => {
    const onDocumentsChange = vi.fn();
    render(
      <DocumentManager
        documents={[]}
        onDocumentsChange={onDocumentsChange}
        workspaceCode="ws-1"
      />,
    );

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File([new Uint8Array([0, 1, 2])], "image.png", {
      type: "image/png",
    });
    const fileList = {
      0: file,
      length: 1,
      item: (i: number) => (i === 0 ? file : null),
      [Symbol.iterator]: function* () {
        yield file;
      },
    } as unknown as FileList;

    act(() => {
      Object.defineProperty(input, "files", { value: fileList });
      fireEvent.change(input);
    });

    await waitFor(() => {
      expect(onDocumentsChange).toHaveBeenCalled();
    });
    expect(onDocumentsChange.mock.calls.length).toBeGreaterThan(0);
    const firstCall = onDocumentsChange.mock.calls.at(0)!;
    const docs = (firstCall && firstCall[0]) as any[];
    expect(docs.length).toBe(1);
    expect(docs[0].name).toBe("image.png");
  });

  it("removes a document locally and does not call firebase delete when offline", () => {
    const doc = {
      id: "d1",
      name: "file.pdf",
      type: "pdf",
      size: 10,
      uploadedAt: new Date().toISOString(),
    } as any;

    const onDocumentsChange = vi.fn();
    render(
      <DocumentManager
        documents={[doc]}
        onDocumentsChange={onDocumentsChange}
        workspaceCode="ws-1"
      />,
    );

    const remove = screen.getByRole("button", { name: /remove/i });
    act(() => {
      fireEvent.click(remove);
    });

    expect(onDocumentsChange).toHaveBeenCalled();
    const docs = onDocumentsChange.mock.calls.at(-1)![0] as any[];
    expect(docs.length).toBe(0);
    expect(mocks.deleteDocument).not.toHaveBeenCalled();
  });
});
