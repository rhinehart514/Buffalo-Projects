import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { projectTemplateTypes } from "@buffalo/projectmd";
import type { BuffaloConfig, CliOptions } from "./cliOptions.js";
import { serializeConfigToml } from "./cliOptions.js";
import { createHttpProjectReadRepository } from "./hostedRepositories.js";
import {
  displayUrl,
  loginRequiredMessage,
  ok,
  printJsonOr,
  printJson,
  printUsageError,
} from "./cliOutput.js";
import {
  configPath,
  loginBaseUrl,
  readAuthState,
  readAuthToken,
  readConfig,
  writeConfig,
  writeKeychainToken,
} from "./cliWorkspace.js";

const execFileAsync = promisify(execFile);

function cliLoginUrl(
  baseUrl: string,
  callbackUrl: string,
  state: string,
): string {
  const url = new URL("/cli/login", baseUrl);
  url.searchParams.set("callback", callbackUrl);
  url.searchParams.set("state", state);
  return url.toString();
}

async function openBrowser(url: string): Promise<boolean> {
  const command =
    process.platform === "darwin"
      ? "open"
      : process.platform === "win32"
        ? "cmd"
        : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  try {
    await execFileAsync(command, args);
    return true;
  } catch {
    return false;
  }
}

async function waitForBrowserLogin(options: {
  baseUrl: string;
  timeoutMs?: number;
  onManualLoginUrl?: (url: string) => void;
}): Promise<{ token: string; callbackUrl: string; loginUrl: string }> {
  const state = randomUUID();
  const timeoutMs = options.timeoutMs ?? 5 * 60 * 1000;

  return await new Promise((resolvePromise, reject) => {
    const server = createServer((request, response) => {
      const requestUrl = new URL(request.url ?? "/", "http://127.0.0.1");

      if (requestUrl.pathname !== "/callback") {
        response.writeHead(404, { "content-type": "text/plain" });
        response.end("Not found");
        return;
      }

      const returnedState = requestUrl.searchParams.get("state");
      const token = requestUrl.searchParams.get("token");
      const error = requestUrl.searchParams.get("error");

      if (returnedState !== state) {
        response.writeHead(400, { "content-type": "text/html" });
        response.end(
          "<h1>Buffalo login failed</h1><p>The login state did not match.</p>",
        );
        reject(new Error("Login failed because the callback state did not match."));
        server.close();
        return;
      }

      if (error || !token) {
        response.writeHead(400, { "content-type": "text/html" });
        response.end(
          "<h1>Buffalo login failed</h1><p>Return to the terminal and try again.</p>",
        );
        reject(new Error(error ?? "Login callback did not include a token."));
        server.close();
        return;
      }

      response.writeHead(200, { "content-type": "text/html" });
      response.end(
        "<h1>Buffalo CLI is connected.</h1><p>You can close this tab.</p>",
      );
      resolvePromise({
        token,
        callbackUrl: `http://127.0.0.1:${addressPort(server)}/callback`,
        loginUrl: cliLoginUrl(
          options.baseUrl,
          `http://127.0.0.1:${addressPort(server)}/callback`,
          state,
        ),
      });
      server.close();
    });

    const timer = setTimeout(() => {
      server.close();
      reject(new Error("Timed out waiting for browser login."));
    }, timeoutMs);

    server.once("close", () => clearTimeout(timer));
    server.once("error", reject);
    server.listen(0, "127.0.0.1", async () => {
      const callbackUrl = `http://127.0.0.1:${addressPort(server)}/callback`;
      const loginUrl = cliLoginUrl(options.baseUrl, callbackUrl, state);
      if (!(await openBrowser(loginUrl))) {
        options.onManualLoginUrl?.(loginUrl);
      }
    });
  });
}

function addressPort(server: ReturnType<typeof createServer>): number {
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Login callback server did not start.");
  }
  return address.port;
}

function coerceConfigValue(key: string, value: string): Partial<BuffaloConfig> {
  if (key === "defaultVisibility") {
    if (!["private", "link", "public"].includes(value)) {
      throw new Error("defaultVisibility must be private, link, or public.");
    }
    return { defaultVisibility: value as BuffaloConfig["defaultVisibility"] };
  }
  if (key === "defaultTemplate") {
    if (
      !projectTemplateTypes.includes(
        value as NonNullable<BuffaloConfig["defaultTemplate"]>,
      )
    ) {
      throw new Error(
        `defaultTemplate must be one of: ${projectTemplateTypes.join(", ")}.`,
      );
    }
    return {
      defaultTemplate: value as NonNullable<BuffaloConfig["defaultTemplate"]>,
    };
  }
  if (key === "editor") {
    return { editor: value };
  }
  if (key === "syncBaseUrl") {
    try {
      new URL(value);
    } catch {
      throw new Error("syncBaseUrl must be an absolute URL.");
    }
    return { syncBaseUrl: value };
  }
  throw new Error(
    "Supported config keys: defaultVisibility, defaultTemplate, editor, syncBaseUrl.",
  );
}

export async function configCommand(
  args: string[],
  options: CliOptions,
): Promise<number> {
  const [action, key, ...valueParts] = args;
  const config = await readConfig();

  if (!action) {
    const result = { ok: true, path: configPath(), config };
    printJsonOr(options, result, () =>
      console.log(serializeConfigToml(config).trim()),
    );
    return 0;
  }

  if (action === "get" && key) {
    const value = config[key as keyof BuffaloConfig];
    const result = { ok: value !== undefined, key, value };
    printJsonOr(options, result, () => console.log(value ?? ""));
    return value === undefined ? 1 : 0;
  }

  if (action === "set" && key && valueParts.length) {
    const nextConfig = { ...config, ...coerceConfigValue(key, valueParts.join(" ")) };
    await writeConfig(nextConfig);
    const result = { ok: true, changed: true, path: configPath(), config: nextConfig };
    printJsonOr(options, result, () => console.log(`Updated ${key}`));
    return 0;
  }

  printUsageError(options);
  return 1;
}

export async function loginCommand(options: CliOptions): Promise<number> {
  const envToken = process.env["BUFFALO_TOKEN"];
  const config = await readConfig();
  const baseUrl = loginBaseUrl(options, config);

  if (!envToken) {
    const existingToken = await readAuthToken(config);
    if (existingToken) {
      const result = {
        ok: true,
        changed: false,
        authState: "authenticated",
        storage: "existing-token",
        baseUrl,
        message: "Already logged in.",
      };
      printJsonOr(options, result, () => ok("already connected"));
      return 0;
    }
  }

  const login = envToken
    ? { token: envToken, callbackUrl: null, loginUrl: null }
    : await waitForBrowserLogin({
        baseUrl,
        onManualLoginUrl: options.json
          ? undefined
          : (url) => console.log(`Open this URL to finish login:\n${url}`),
      });
  const storedInKeychain = await writeKeychainToken(login.token);
  if (!storedInKeychain) {
    await writeConfig({ ...config, token: login.token });
  }

  const result = {
    ok: true,
    changed: true,
    authState: "authenticated",
    storage: storedInKeychain ? "os-keychain" : "config-fallback",
    baseUrl,
    callbackUrl: login.callbackUrl,
    loginUrl: login.loginUrl,
    message: envToken
      ? storedInKeychain
        ? "Stored BUFFALO_TOKEN in the OS keychain."
        : "Stored BUFFALO_TOKEN in local CLI config because the OS keychain was unavailable."
      : "Logged in through the browser.",
  };
  printJsonOr(options, result, () =>
    ok("connected", ['log your next ship: buffalo log "what you shipped"']),
  );
  return 0;
}

export async function authCommand(options: CliOptions): Promise<number> {
  const config = await readConfig();
  const baseUrl = loginBaseUrl(options, config).replace(/\/+$/g, "");
  const auth = await readAuthState(config);

  if (!auth.token) {
    const result = {
      ok: false,
      authenticated: false,
      baseUrl,
      tokenSource: auth.source,
      next: "Run `buffalo login` to connect this machine, or set BUFFALO_TOKEN for CI/MCP.",
    };
    if (options.json) {
      printJson(result);
    } else {
      console.error(`${loginRequiredMessage()}\nAccount page: ${baseUrl}/app/settings`);
    }
    return 1;
  }

  try {
    const projects = await createHttpProjectReadRepository({
      baseUrl,
      token: auth.token,
    }).list();
    const result = {
      ok: true,
      authenticated: true,
      baseUrl,
      tokenSource: auth.source,
      visibleProjectCount: projects.length,
      next: 'Log work with `buffalo log "what you shipped"` or scan this repo with `buffalo scan`.',
    };
    printJsonOr(options, result, () =>
      ok("connected", [
        `account: ${displayUrl(baseUrl)}`,
        `projects visible: ${projects.length}`,
        'next: buffalo log "what you shipped"',
      ]),
    );
    return 0;
  } catch (error) {
    const result = {
      ok: false,
      authenticated: false,
      baseUrl,
      tokenSource: auth.source,
      error: error instanceof Error ? error.message : "Auth check failed.",
      next: "Run `buffalo login` again, or create a fresh API key in Buffalo Projects settings.",
    };
    if (options.json) {
      printJson(result);
    } else {
      console.error(
        [
          "Buffalo found a token, but the hosted account check failed.",
          result.error,
          "Try: buffalo login",
          `Settings: ${baseUrl}/app/settings`,
        ].join("\n"),
      );
    }
    return 1;
  }
}
