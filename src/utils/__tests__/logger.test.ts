import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// logger.ts captures isDevelopment() at module load time.
// We need fresh imports to test dev vs prod behavior.

describe("logger", () => {
  let consoleSpy: {
    log: ReturnType<typeof vi.spyOn>;
    error: ReturnType<typeof vi.spyOn>;
    warn: ReturnType<typeof vi.spyOn>;
    info: ReturnType<typeof vi.spyOn>;
    debug: ReturnType<typeof vi.spyOn>;
  };

  beforeEach(() => {
    vi.resetModules();
    consoleSpy = {
      log: vi.spyOn(console, "log").mockImplementation(() => {}),
      error: vi.spyOn(console, "error").mockImplementation(() => {}),
      warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
      info: vi.spyOn(console, "info").mockImplementation(() => {}),
      debug: vi.spyOn(console, "debug").mockImplementation(() => {}),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("in development mode", () => {
    async function getDevLogger() {
      process.env["NODE_ENV"] = "development";
      const mod = await import("@/utils/logger");
      return mod.logger;
    }

    it("logger.log calls console.log", async () => {
      const logger = await getDevLogger();
      logger.log("test message");
      expect(consoleSpy.log).toHaveBeenCalledWith("test message");
    });

    it("logger.warn calls console.warn", async () => {
      const logger = await getDevLogger();
      logger.warn("warning");
      expect(consoleSpy.warn).toHaveBeenCalledWith("warning");
    });

    it("logger.info calls console.info", async () => {
      const logger = await getDevLogger();
      logger.info("info");
      expect(consoleSpy.info).toHaveBeenCalledWith("info");
    });

    it("logger.debug calls console.debug", async () => {
      const logger = await getDevLogger();
      logger.debug("debug");
      expect(consoleSpy.debug).toHaveBeenCalledWith("debug");
    });

    it("logger.error calls console.error", async () => {
      const logger = await getDevLogger();
      logger.error("error");
      expect(consoleSpy.error).toHaveBeenCalledWith("error");
    });

    it("logger.metric logs to console in dev", async () => {
      const logger = await getDevLogger();
      logger.metric("pageLoad", 150);
      expect(consoleSpy.log).toHaveBeenCalledWith(
        "[Metric] pageLoad:",
        150,
        undefined,
      );
    });

    it("logger.metric logs metadata in dev", async () => {
      const logger = await getDevLogger();
      const meta = { page: "/home" };
      logger.metric("pageLoad", 150, meta);
      expect(consoleSpy.log).toHaveBeenCalledWith(
        "[Metric] pageLoad:",
        150,
        meta,
      );
    });
  });

  describe("in production mode", () => {
    async function getProdLogger() {
      process.env["NODE_ENV"] = "production";
      const mod = await import("@/utils/logger");
      return mod;
    }

    it("logger.log does NOT call console.log", async () => {
      const { logger } = await getProdLogger();
      logger.log("hidden");
      expect(consoleSpy.log).not.toHaveBeenCalled();
    });

    it("logger.warn does NOT call console.warn", async () => {
      const { logger } = await getProdLogger();
      logger.warn("hidden");
      expect(consoleSpy.warn).not.toHaveBeenCalled();
    });

    it("logger.info does NOT call console.info", async () => {
      const { logger } = await getProdLogger();
      logger.info("hidden");
      expect(consoleSpy.info).not.toHaveBeenCalled();
    });

    it("logger.debug does NOT call console.debug", async () => {
      const { logger } = await getProdLogger();
      logger.debug("hidden");
      expect(consoleSpy.debug).not.toHaveBeenCalled();
    });

    it("logger.error always calls console.error", async () => {
      const { logger } = await getProdLogger();
      logger.error("critical");
      expect(consoleSpy.error).toHaveBeenCalledWith("critical");
    });

    it("logger.metric stores to localStorage in prod", async () => {
      const { logger } = await getProdLogger();
      logger.metric("render", 42);
      const stored = localStorage.getItem("buffalo-metrics");
      expect(stored).toBeTruthy();
      const parsed = JSON.parse(stored!);
      expect(parsed).toHaveLength(1);
      expect(parsed[0].name).toBe("render");
      expect(parsed[0].value).toBe(42);
    });

    it("logger.metric caps at 100 entries", async () => {
      const { logger } = await getProdLogger();
      // Pre-fill with 100 entries
      const existing = Array.from({ length: 100 }, (_, i) => ({
        name: `metric-${i}`,
        value: i,
        timestamp: Date.now(),
      }));
      localStorage.setItem("buffalo-metrics", JSON.stringify(existing));

      logger.metric("overflow", 999);

      const stored = JSON.parse(localStorage.getItem("buffalo-metrics")!);
      expect(stored).toHaveLength(100);
      // Oldest was shifted out, newest is present
      expect(stored[stored.length - 1].name).toBe("overflow");
    });
  });

  describe("setErrorReporter", () => {
    it("calls reporter on error in production", async () => {
      process.env["NODE_ENV"] = "production";
      const { logger, setErrorReporter } = await import("@/utils/logger");
      const reporter = vi.fn();
      setErrorReporter(reporter);

      logger.error("test error");

      expect(reporter).toHaveBeenCalledTimes(1);
      expect(reporter).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "test error",
          environment: "production",
          timestamp: expect.any(String),
        }),
      );
    });

    it("includes Error stack in report", async () => {
      process.env["NODE_ENV"] = "production";
      const { logger, setErrorReporter } = await import("@/utils/logger");
      const reporter = vi.fn();
      setErrorReporter(reporter);

      const err = new Error("boom");
      logger.error(err);

      expect(reporter).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "boom",
          stack: expect.stringContaining("boom"),
        }),
      );
    });

    it("includes metadata objects in report", async () => {
      process.env["NODE_ENV"] = "production";
      const { logger, setErrorReporter } = await import("@/utils/logger");
      const reporter = vi.fn();
      setErrorReporter(reporter);

      logger.error("fail", { userId: "123" });

      expect(reporter).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: { userId: "123" },
        }),
      );
    });

    it("handles async reporter errors gracefully", async () => {
      process.env["NODE_ENV"] = "production";
      const { logger, setErrorReporter } = await import("@/utils/logger");
      const reporter = vi.fn().mockRejectedValue(new Error("reporter down"));
      setErrorReporter(reporter);

      // Should not throw
      expect(() => logger.error("test")).not.toThrow();
    });

    it("handles sync reporter errors gracefully", async () => {
      process.env["NODE_ENV"] = "production";
      const { logger, setErrorReporter } = await import("@/utils/logger");
      const reporter = vi.fn().mockImplementation(() => {
        throw new Error("reporter crashed");
      });
      setErrorReporter(reporter);

      expect(() => logger.error("test")).not.toThrow();
    });
  });
});
