// @vitest-environment jsdom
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
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  describe("in development mode", () => {
    async function getDevLogger() {
      vi.stubEnv("NODE_ENV", "development");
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
      vi.stubEnv("NODE_ENV", "production");
      const mod = await import("@/utils/logger");
      return mod;
    }

    it("logger.log does NOT call console.log", async () => {
      const { logger } = await getProdLogger();
      logger.log("hidden");
      expect(consoleSpy.log).not.toHaveBeenCalled();
    });

    it("logger.warn calls console.warn, so a production warning can be read", async () => {
      const { logger } = await getProdLogger();
      logger.warn("shown");
      expect(consoleSpy.warn).toHaveBeenCalledWith("shown");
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
      const existing = Array.from({ length: 100 }, (_, i) => ({
        name: `metric-${i}`,
        value: i,
        timestamp: Date.now(),
      }));
      localStorage.setItem("buffalo-metrics", JSON.stringify(existing));

      logger.metric("overflow", 999);

      const stored = JSON.parse(localStorage.getItem("buffalo-metrics")!);
      expect(stored).toHaveLength(100);
      expect(stored[stored.length - 1].name).toBe("overflow");
    });
  });
});
