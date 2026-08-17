// Filesystem and git scanning lives in its own Node-only package so the core
// domain package remains free of process and filesystem I/O.
export * from "./scan.js";
