export function withProfileToken(path: string, token?: string): string {
  return token ? `${path}?token=${encodeURIComponent(token)}` : path;
}

export function projectUrl(
  siteUrl: string,
  handle: string,
  projectPath: string,
  token?: string,
) {
  return `${siteUrl}/b/${handle}/${projectPath}${
    token ? `?token=${encodeURIComponent(token)}` : ""
  }`;
}

export function projectOgImageUrl(
  siteUrl: string,
  handle: string,
  projectPath: string,
  token?: string,
) {
  return `${siteUrl}/api/og/project/${handle}/${projectPath}${
    token ? `?token=${encodeURIComponent(token)}` : ""
  }`;
}
