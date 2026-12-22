/* What the app does for the page: notifications, saving files, Continue with Google. */
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as WebBrowser from "expo-web-browser";
import * as Sharing from "expo-sharing";
import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";

export const SCHEME = "recitalstudio";
const CHANNEL = "reminders";

// While the app is open the page shows its own reminders, so a notification that's due then stays quiet.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: true }),
});

async function channel() {
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Practice reminders", importance: Notifications.AndroidImportance.DEFAULT });
}

export async function allowNotifications(): Promise<boolean> {
  await channel();
  const now = await Notifications.getPermissionsAsync();
  if (now.granted || now.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  if (!now.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted || asked.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

type Item = { at: number; tag: string; url: string; body: string };
// iOS keeps at most 64 scheduled notifications for an app; the page sends the coming week, soonest first
const MAX = 60;
export async function schedule(items: Item[]) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!items.length) return 0;
  if (!(await Notifications.getPermissionsAsync()).granted) return 0;
  await channel();
  const now = Date.now();
  const list = items.filter((i) => typeof i.at === "number" && i.at > now + 30e3 && typeof i.body === "string").slice(0, MAX);
  for (const i of list)
    await Notifications.scheduleNotificationAsync({
      identifier: String(i.tag).slice(0, 100),
      content: { title: "Recital Studio", body: i.body.slice(0, 300), data: { url: String(i.url || "") } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: i.at, channelId: CHANNEL },
    });
  return list.length;
}

// the part of a reminder's link the page understands: #streak, #plan…
export const hashOf = (url: unknown) => {
  const m = typeof url === "string" ? url.match(/#[\w-]{1,40}$/) : null;
  return m ? m[0] : "";
};

export async function saveFile(name: string, mime: string, b64: string) {
  const safe = name.replace(/[^\w .()-]+/g, "_").replace(/^\.+/, "").slice(0, 120) || "file";
  const f = new File(Paths.cache, safe);
  if (f.exists) f.delete();
  f.create();
  f.write(b64, { encoding: "base64" });
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing isn't available on this device.");
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: safe });
}

// React Native's URL support is partial, so links are read by hand
const query = (url: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const part of (url.split("#")[0].split("?")[1] || "").split("&")) {
    const i = part.indexOf("=");
    if (i > 0) try { out[decodeURIComponent(part.slice(0, i))] = decodeURIComponent(part.slice(i + 1).replace(/\+/g, " ")); } catch {}
  }
  return out;
};
const b64url = (s: string) => s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/* Continue with Google in the phone's browser (Google doesn't allow it inside an app's web view). The server
   sends the browser back to recitalstudio://auth with a one-time code; the page then signs in with that code and
   the secret made here. Returns the address the web view should open next, or null if the person closed it. */
export async function googleSignIn(site: string): Promise<string | null> {
  const bytes = Crypto.getRandomBytes(32);
  const secret = b64url(btoa(String.fromCharCode(...bytes)));
  const challenge = b64url(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, secret, { encoding: Crypto.CryptoEncoding.BASE64 }));
  const r = await WebBrowser.openAuthSessionAsync(`${site}/api/auth/google?app=${challenge}`, `${SCHEME}://auth`);
  if (r.type !== "success") return null;
  const q = query(r.url), code = q.code, error = q.error;
  if (code) return `${site}/api/auth/handoff?code=${encodeURIComponent(code)}&secret=${encodeURIComponent(secret)}`;
  return `${site}/#signin-error=${encodeURIComponent(error || "google")}`;
}
