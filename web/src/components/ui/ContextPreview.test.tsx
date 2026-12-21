import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ContextPreview } from "./ContextPreview";
import { useLongPressMenu } from "./use-long-press-menu";

/** A row that opens the preview with a long press, like a row of the history of an exercise */
function Row({ onAction, onUseSets = () => {} }: { onAction: () => void; onUseSets?: () => void }) {
  const [open, setOpen] = useState(false);
  const longPress = useLongPressMenu(() => setOpen(true));
  return (
    <>
      <p {...longPress}>Row</p>
      <ContextPreview
        open={open}
        onClose={() => setOpen(false)}
        label="Workout"
        actions={[
          { label: "Show workout", onSelect: onAction },
          { label: "Use these sets", onSelect: onUseSets },
        ]}
      >
        <p>Recap</p>
      </ContextPreview>
    </>
  );
}

describe("ContextPreview", () => {
  beforeEach(() => {
    // jsdom has none, the preview only uses it to fade out a cut off end
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("opens with a long press and stays open when the finger is lifted", () => {
    vi.useFakeTimers();
    const onAction = vi.fn();
    render(<Row onAction={onAction} />);

    fireEvent.pointerDown(screen.getByText("Row"));
    act(() => vi.advanceTimersByTime(499));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("dialog", { name: "Workout" })).toBeTruthy();

    // the click of lifting the finger (detail 1, a keyboard's has 0) lands on whatever is below it now
    fireEvent.click(screen.getByRole("button", { name: "Show workout" }), { detail: 1 });
    fireEvent.click(screen.getByRole("dialog"), { detail: 1 });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(onAction).not.toHaveBeenCalled();
  });

  it("doesn't open when the press ends early", () => {
    vi.useFakeTimers();
    render(<Row onAction={vi.fn()} />);

    fireEvent.pointerDown(screen.getByText("Row"));
    act(() => vi.advanceTimersByTime(300));
    fireEvent.pointerUp(screen.getByText("Row"));
    act(() => vi.advanceTimersByTime(500));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes and runs the action with a tap on the preview", async () => {
    const onAction = vi.fn();
    render(<Row onAction={onAction} />);
    fireEvent.contextMenu(screen.getByText("Row"));

    await userEvent.setup().click(screen.getByText("Recap"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("runs the chosen action of the menu", async () => {
    const onAction = vi.fn();
    const onUseSets = vi.fn();
    render(<Row onAction={onAction} onUseSets={onUseSets} />);
    fireEvent.contextMenu(screen.getByText("Row"));

    await userEvent.setup().click(screen.getByRole("menuitem", { name: "Use these sets" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onUseSets).toHaveBeenCalledTimes(1);
    expect(onAction).not.toHaveBeenCalled();
  });

  it("closes without the action with a tap next to the preview or Escape", async () => {
    const onAction = vi.fn();
    render(<Row onAction={onAction} />);
    const user = userEvent.setup();

    fireEvent.contextMenu(screen.getByText("Row"));
    await user.click(screen.getByRole("dialog"));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.contextMenu(screen.getByText("Row"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onAction).not.toHaveBeenCalled();
  });
});
