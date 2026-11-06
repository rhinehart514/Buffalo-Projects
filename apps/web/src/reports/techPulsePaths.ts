export function techPulsePath(value: { edition: string }): string {
  return `/reports/tech-hiring-pulse/${value.edition}`;
}
