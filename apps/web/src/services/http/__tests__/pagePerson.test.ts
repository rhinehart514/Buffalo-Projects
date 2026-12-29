// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTH_STORAGE_KEY,
  createPagePerson,
  LEFT_IN_BROWSER,
  type SignedIn,
} from "@/services/http/pagePerson";

const person = (uid: string): SignedIn => ({
  uid,
  email: `${uid}@example.test`,
  displayName: null,
  photoURL: null,
  emailVerified: true,
});
const ana = person("ana");
const bo = person("bo");

const page = () => {
  const reload = vi.fn();
  return { ...createPagePerson(reload), reload };
};
const isBlank = () => document.body.style.display === "none";
const { doorEmail, doorSaid, addTo, fundingFit, sellPlan, wholeApp } =
  LEFT_IN_BROWSER;

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("whose page this is", () => {
  it("stays put for a first sign-in, a refreshed token and the same person again", () => {
    const here = page();
    here.signedOut();
    expect(here.isFor(ana)).toBe(true);
    expect(here.isFor({ ...ana, displayName: "Ana" })).toBe(true);
    here.signedOut();
    expect(here.isFor(ana)).toBe(true);
    expect(here.reload).not.toHaveBeenCalled();
    expect(isBlank()).toBe(false);
  });

  it("goes blank and loads again, once, when somebody else is signed in", () => {
    const here = page();
    here.isFor(ana);
    here.reload.mockImplementation(() => expect(isBlank()).toBe(true));
    expect(here.isFor(bo)).toBe(false);
    expect(here.isFor(bo)).toBe(false);
    expect(here.isFor(ana)).toBe(false);
    expect(here.reload).toHaveBeenCalledOnce();
  });

  it("does the same when the last person signed out first", () => {
    const here = page();
    here.isFor(ana);
    here.signedOut();
    expect(here.reload).not.toHaveBeenCalled();
    expect(here.isFor(bo)).toBe(false);
    expect(here.reload).toHaveBeenCalledOnce();
  });

  it("does the same when only this browser's memory had the last person", () => {
    const here = page();
    here.remember("ana");
    expect(here.isFor(bo)).toBe(false);
    expect(here.reload).toHaveBeenCalledOnce();
  });

  it("never loops: the next page starts from the new person, whatever the old one writes", () => {
    const here = page();
    here.isFor(ana);
    here.isFor(bo);
    window.localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ state: { user: ana }, version: 0 }),
    );
    window.dispatchEvent(new Event("pagehide"));
    const stored = JSON.parse(
      window.localStorage.getItem(AUTH_STORAGE_KEY) ?? "null",
    );
    expect(stored).toEqual({ state: { user: bo }, version: 0 });

    const next = page();
    next.remember(stored.state.user.uid);
    expect(next.isFor(bo)).toBe(true);
    expect(next.reload).not.toHaveBeenCalled();
  });

  it("never loops when storage is full: the next page remembers nobody", () => {
    window.localStorage.setItem(AUTH_STORAGE_KEY, "ana's");
    const full = vi
      .spyOn(window.localStorage, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Full", "QuotaExceededError");
      });
    const here = page();
    here.isFor(ana);
    here.isFor(bo);
    full.mockRestore();
    expect(here.reload).toHaveBeenCalledOnce();
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it("loads again when Back brings up a page whose person has left", () => {
    const record = (user: SignedIn | null) =>
      window.localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ state: { user }, version: 0 }),
      );
    const here = page();
    here.isFor(ana);
    record(ana);
    here.cameBack();
    expect(here.reload).not.toHaveBeenCalled();
    record(bo);
    here.cameBack();
    expect(here.reload).toHaveBeenCalledOnce();
    expect(isBlank()).toBe(true);
  });
});

describe("a load that never comes", () => {
  const help = () =>
    [...document.querySelectorAll("button")].find(
      (button) => button.textContent === "Load the page",
    );

  beforeEach(() => {
    vi.useFakeTimers();
    help()?.parentElement?.remove();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("offers a button once the page has stayed empty, outside what is hidden", () => {
    const here = page();
    here.isFor(ana);
    here.isFor(bo);
    expect(help()).toBeUndefined();
    vi.advanceTimersByTime(5_000);
    expect(document.body.contains(help()!)).toBe(false);
    help()!.click();
    expect(here.reload).toHaveBeenCalledTimes(2);
  });

  it("stops loading by itself when a tab keeps switching, and still shows nothing", () => {
    const pages = Array.from({ length: 6 }, page);
    for (const here of pages) {
      here.remember("ana");
      expect(here.isFor(bo)).toBe(false);
    }
    expect(pages.map((here) => here.reload.mock.calls.length)).toEqual([
      1, 1, 1, 1, 1, 0,
    ]);
    expect(isBlank()).toBe(true);
    vi.advanceTimersByTime(0);
    help()!.click();
    expect(pages[5]!.reload).toHaveBeenCalledOnce();
    // A minute on, it is a person again.
    vi.advanceTimersByTime(61_000);
    const later = page();
    later.isFor(ana);
    later.isFor(bo);
    expect(later.reload).toHaveBeenCalledOnce();
  });
});

describe("what a browser keeps across the load", () => {
  const leave = () => {
    window.localStorage.setItem(doorEmail, "ana@example.test");
    window.localStorage.setItem(addTo, "anas-kiln");
    window.localStorage.setItem(fundingFit, '{"place":"buffalo"}');
    window.localStorage.setItem(sellPlan, '{"product":"sauce"}');
    window.localStorage.setItem(wholeApp, '{"things":[]}');
    window.sessionStorage.setItem(doorSaid, "We asked Ana's employer.");
  };

  it("keeps nothing of the last person's, and says unsaved work is gone", () => {
    leave();
    const here = page();
    here.isFor(ana);
    here.isFor(bo);
    expect(window.localStorage.getItem(doorEmail)).toBeNull();
    expect(window.localStorage.getItem(addTo)).toBeNull();
    expect(window.localStorage.getItem(fundingFit)).toBeNull();
    expect(window.localStorage.getItem(sellPlan)).toBeNull();
    expect(window.localStorage.getItem(wholeApp)).toBeNull();
    expect(window.sessionStorage.getItem(doorSaid)).toBe(
      "Signed in as bo@example.test. Anything the last account hadn’t saved wasn’t kept.",
    );
  });

  it("forgets at sign-out, then keeps what a visitor typed before signing in", () => {
    leave();
    const here = page();
    here.isFor(ana);
    here.signedOut();
    expect(window.localStorage.getItem(fundingFit)).toBeNull();
    window.localStorage.setItem(fundingFit, '{"place":"erie"}');
    window.localStorage.setItem(doorEmail, "bo@example.test");
    here.isFor(bo);
    expect(window.localStorage.getItem(fundingFit)).toBe('{"place":"erie"}');
    expect(window.localStorage.getItem(doorEmail)).toBe("bo@example.test");
    expect(window.sessionStorage.getItem(doorSaid)).toBeNull();
  });
});
