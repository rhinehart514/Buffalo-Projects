import { expect, it, vi } from "vitest";

import { watchSignedIn } from "../clientAuth";

it("never attaches for a control that left before Firebase loaded", async () => {
  const heard = vi.fn();
  const listen = vi.fn(() => () => undefined);
  const loaded = Promise.resolve(listen);
  watchSignedIn(heard, () => loaded)();
  await loaded;
  expect(listen).not.toHaveBeenCalled();
  expect(heard).not.toHaveBeenCalled();
});

it("stops listening when asked", async () => {
  const detach = vi.fn();
  const loaded = Promise.resolve(() => detach);
  const stop = watchSignedIn(vi.fn(), () => loaded);
  await loaded;
  expect(detach).not.toHaveBeenCalled();
  stop();
  expect(detach).toHaveBeenCalledOnce();
});

it("says nobody is signed in when Firebase isn't set up or doesn't load", async () => {
  for (const load of [
    () => Promise.resolve(null),
    () => Promise.reject(new Error("offline")),
  ]) {
    const heard = vi.fn();
    watchSignedIn(heard, load);
    await vi.waitFor(() => expect(heard).toHaveBeenCalledExactlyOnceWith(null));
  }
});
