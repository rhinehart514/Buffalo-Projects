/**
 * How repeated titles at one employer are told apart: case and spacing
 * ignored. An employer's answer about a role is kept under this key.
 */
export const roleTitleKey = (title: string) =>
  title.toLowerCase().replace(/\s+/gu, " ").trim();
