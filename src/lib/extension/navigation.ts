import { EXTENSION_ID_PATTERN } from "./constants";

export const EXTENSION_AUTHORIZE_PATH = "/extension/authorize";
const STATE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

export type ExtensionAuthorizeQuery = { client: string; state: string };

/** Validates the query the extension appends when it opens /extension/authorize. */
export function parseExtensionAuthorizeQuery(params: Record<string, string | string[] | undefined>): ExtensionAuthorizeQuery | null {
  const client = params.client, state = params.state;
  if (typeof client !== "string" || !EXTENSION_ID_PATTERN.test(client)) return null;
  if (typeof state !== "string" || !STATE_PATTERN.test(state)) return null;
  return { client, state };
}

export function extensionAuthorizePath(query: ExtensionAuthorizeQuery) {
  return `${EXTENSION_AUTHORIZE_PATH}?${new URLSearchParams({ client: query.client, state: query.state })}`;
}

/** True for a return destination that is this site's authorize page with a valid query. */
export function isExtensionAuthorizePath(value: string) {
  if (!value.startsWith(EXTENSION_AUTHORIZE_PATH + "?")) return false;
  try {
    const url = new URL(value, "https://authorize.invalid");
    return parseExtensionAuthorizeQuery(Object.fromEntries(url.searchParams)) !== null;
  } catch { return false; }
}
