import { access } from "node:fs/promises";

await access(new URL("../README.md", import.meta.url));
