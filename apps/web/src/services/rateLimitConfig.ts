import "server-only";

export function getRateLimitConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const readEnv = (key: string) => env[key];
  const redisUrl = readEnv("UPSTASH_REDIS_REST_URL") || "";
  const redisToken = readEnv("UPSTASH_REDIS_REST_TOKEN") || "";
  const prefix = readEnv("RATE_LIMIT_PREFIX") || "bp::rl";
  const windowRaw = readEnv("RATE_LIMIT_WINDOW") || "1m";

  const parseWindowToMs = (
    value: string | number | boolean | null | undefined,
  ): number => {
    const normalized = String(value ?? "")
      .trim()
      .toLowerCase();
    const match = normalized.match(
      /^(\d+(?:\.\d+)?)(?:\s*(ms|milliseconds?|s|sec|seconds?|m|min|minutes?|h|hr|hours?))?$/,
    );

    if (!match) {
      return 60_000;
    }

    const amount = Number.parseFloat(match[1] ?? "0");
    const unit = match[2];

    if (!Number.isFinite(amount) || amount <= 0) {
      return 60_000;
    }

    switch (unit) {
      case "ms":
      case "millisecond":
      case "milliseconds":
        return amount;
      case "s":
      case "sec":
      case "second":
      case "seconds":
        return amount * 1_000;
      case "m":
      case "min":
      case "minute":
      case "minutes":
        return amount * 60_000;
      case "h":
      case "hr":
      case "hour":
      case "hours":
        return amount * 3_600_000;
      default:
        return amount;
    }
  };

  const windowMs = parseWindowToMs(windowRaw);

  const parsedLimit = Number.parseInt(
    readEnv("RATE_LIMIT_MAX_REQUESTS") ?? "",
    10,
  );
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10;

  return {
    enabled: Boolean(redisUrl && redisToken),
    redisUrl,
    redisToken,
    prefix,
    window: windowRaw,
    windowMs,
    limit,
  };
}
