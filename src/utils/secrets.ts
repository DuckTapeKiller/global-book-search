import { App, requireApiVersion } from "obsidian";

// API keys are stored with Obsidian's SecretStorage when available (1.11.4 and
// later): the plugin setting then holds the secret's NAME, not its value.
// resolveSecret turns whatever is stored into the usable value, and when
// SecretStorage is missing or the stored string is not a known secret name, it
// treats the stored string AS the value. That keeps existing plaintext entries
// and already-configured tokens working.
export function resolveSecret(app: App, stored: string): Promise<string> {
  const ref = (stored || "").trim();
  if (!ref) return Promise.resolve("");
  if (requireApiVersion("1.11.4")) {
    try {
      const value = app.secretStorage.getSecret(ref);
      if (value) return Promise.resolve(value.trim());
    } catch {
      // fall through to treating `ref` as the raw value
    }
  }
  return Promise.resolve(ref);
}

/** A secret's ID as Obsidian names them: lowercase letters, digits, dashes. */
const SECRET_ID = /^[a-z0-9-]+$/;

/**
 * Whether the setting links to a secret that this device's Keychain does not
 * have. Obsidian keeps secrets with the app on each device, not in the vault,
 * so a vault opened on another device (synced, or a second copy of Obsidian)
 * carries the link but not the token. `resolveSecret` then sends the stored
 * text itself, which the service refuses; this is how the plugin can say why.
 */
export function isMissingSecret(app: App, stored: string): boolean {
  const ref = (stored || "").trim();
  if (!ref || !SECRET_ID.test(ref)) return false;
  if (requireApiVersion("1.11.4")) {
    try {
      return !app.secretStorage.listSecrets().includes(ref);
    } catch {
      return false;
    }
  }
  return false;
}
