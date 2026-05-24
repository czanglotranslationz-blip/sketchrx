/** Local development — bypass usage limits and show dev tools. Never enable in production. */
export function isDeveloperMode(): boolean {
  return process.env.NEXT_PUBLIC_DEVELOPER_MODE === "true";
}
