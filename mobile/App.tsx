/* Recital Studio for iPhone and Android: the web app from this repository (public/), served by the deployed site
   and shown full screen, with what a phone app adds: notifications for practice reminders, saving files through
   the share sheet, Continue with Google in the phone's browser, the Android back button, and a retry screen when
   the site can't be reached. Set the site's address in app.json (expo.extra.siteUrl) or EXPO_PUBLIC_SITE_URL. */
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { bridge } from "./src/bridge";
import { allowNotifications, googleSignIn, hashOf, saveFile, schedule } from "./src/native";

const SITE = String(process.env.EXPO_PUBLIC_SITE_URL || Constants.expoConfig?.extra?.siteUrl || "").replace(/\/+$/, "");
const VERSION = Constants.expoConfig?.version || "1.0.0";
const VEL = "#5e0b1f", CREAM = "#fbeff2";
const INJECT = bridge(Platform.OS, VERSION);

// only pages from the site may talk to the app; links anywhere else open in the phone's browser
const ours = (url: string) => !!SITE && (url === SITE || [SITE + "/", SITE + "?", SITE + "#"].some((p) => url.startsWith(p)));
const isGoogleStart = (url: string) => ours(url) && /^\/api\/auth\/google(\?|$)/.test(url.slice(SITE.length));

// the Android back button: close an open sheet, else go back a page, else leave the app
const BACK = `(function(){
var d = Array.prototype.slice.call(document.querySelectorAll('dialog[open]')).pop();
if (d) { d.close(); return; }
if (history.length > 1 && location.hash && location.hash !== '#home') { history.back(); return; }
window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'exit' }));
})(); true;`;

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {SITE ? <Studio /> : <Message title="Almost there" text="Set the address of your Recital Studio site in mobile/app.json (expo.extra.siteUrl), then start the app again." />}
    </SafeAreaProvider>
  );
}

function Studio() {
  // WebView<object>: the library defaults its extra props to undefined, which newer TypeScript reads as "no props"
  const web = useRef<WebView<object>>(null);
  const insets = useSafeAreaInsets(), dark = useColorScheme() === "dark";
  // opened by tapping a reminder: start on that reminder's page
  const [uri, setUri] = useState(() => {
    const h = hashOf(Notifications.getLastNotificationResponse()?.notification.request.content.data?.url);
    if (h) Notifications.clearLastNotificationResponse();
    return SITE + "/" + h;
  });
  const [key, setKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const open = useCallback((url: string) => { setFailed(false); setLoading(true); setUri(url); setKey((k) => k + 1); }, []);
  const run = (js: string) => web.current?.injectJavaScript(js);

  // a reminder tapped while the app is running
  useEffect(() => {
    const s = Notifications.addNotificationResponseReceivedListener((r) => {
      const h = hashOf(r.notification.request.content.data?.url);
      Notifications.clearLastNotificationResponse();
      if (h) run(`location.hash = ${JSON.stringify(h)}; true;`);
    });
    return () => s.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const s = BackHandler.addEventListener("hardwareBackPress", () => { run(BACK); return true; });
    return () => s.remove();
  }, []);

  const google = useCallback(() => {
    googleSignIn(SITE).then((next) => { if (next) open(next); }).catch(() => open(SITE + "/#signin-error=google"));
  }, [open]);

  async function onMessage(e: WebViewMessageEvent) {
    if (!ours(e.nativeEvent.url)) return;
    let m: { id?: number; type?: string; data?: Record<string, unknown> | null };
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    const reply = (ok: boolean, value: unknown) => {
      if (typeof m.id === "number") run(`window.RSNative && RSNative._reply(${m.id}, ${ok}, ${JSON.stringify(value ?? null)}); true;`);
    };
    const d = m.data || {};
    try {
      switch (m.type) {
        case "exit": BackHandler.exitApp(); return;
        case "notify-permission": return reply(true, await allowNotifications());
        case "schedule": return reply(true, await schedule(Array.isArray(d.items) ? d.items : []));
        case "save": await saveFile(String(d.name || "file"), String(d.mime || ""), String(d.b64 || "")); return reply(true, null);
        case "google": google(); return reply(true, null);
        default: return reply(false, "Unknown request.");
      }
    } catch (err) { reply(false, String((err as Error)?.message || err)); }
  }

  function onNav(r: ShouldStartLoadRequest) {
    const u = r.url;
    if (/^(about|blob|data):/.test(u)) return true;
    if (isGoogleStart(u)) { google(); return false; }
    if (ours(u)) return true;
    if (r.isTopFrame === false) return false;
    Linking.openURL(u).catch(() => {});
    return false;
  }

  return (
    <View style={[s.fill, { backgroundColor: VEL }]}>
      {/* on Android the page doesn't know the size of the status and navigation bars, so the app leaves room for them */}
      {Platform.OS === "android" && <View style={{ height: insets.top, backgroundColor: VEL }} />}
      <View style={s.fill}>
        <WebView<object>
          ref={web}
          key={key}
          source={{ uri }}
          style={[s.fill, { backgroundColor: VEL }]}
          injectedJavaScriptBeforeContentLoaded={INJECT}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={onNav}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
          allowsBackForwardNavigationGestures
          contentInsetAdjustmentBehavior="never"
          setSupportMultipleWindows={false}
          allowFileAccess={false}
          textZoom={100}
          bounces={false}
          overScrollMode="never"
          applicationNameForUserAgent={`RecitalStudioApp/${VERSION}`}
          webviewDebuggingEnabled={__DEV__}
          onLoadEnd={() => setLoading(false)}
          onError={() => { setFailed(true); setLoading(false); }}
          onContentProcessDidTerminate={() => web.current?.reload()}
          onRenderProcessGone={() => setKey((k) => k + 1)}
        />
        {loading && !failed && (
          <View style={[StyleSheet.absoluteFill, s.center, { backgroundColor: VEL }]} pointerEvents="none">
            <Text style={s.brand}>Recital Studio</Text>
            <ActivityIndicator color={CREAM} />
          </View>
        )}
        {failed && <Message title="Can't reach Recital Studio" text="Check your internet connection, then try again." action="Try again" onPress={() => open(uri)} />}
      </View>
      {Platform.OS === "android" && <View style={{ height: insets.bottom, backgroundColor: dark ? "#160d10" : "#ffffff" }} />}
    </View>
  );
}

function Message({ title, text, action, onPress }: { title: string; text: string; action?: string; onPress?: () => void }) {
  return (
    <View style={[StyleSheet.absoluteFill, s.center, { backgroundColor: VEL, padding: 32 }]}>
      <Text style={s.brand}>{title}</Text>
      <Text style={s.text}>{text}</Text>
      {action && (
        <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.btn, pressed && { opacity: 0.8 }]}>
          <Text style={s.btnText}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", gap: 16 },
  brand: { color: CREAM, fontSize: 28, fontWeight: "700", textAlign: "center", fontFamily: Platform.select({ ios: "Georgia", default: "serif" }) },
  text: { color: CREAM, opacity: 0.85, fontSize: 16, lineHeight: 23, textAlign: "center", maxWidth: 360 },
  btn: { marginTop: 8, backgroundColor: CREAM, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 28, minHeight: 48 },
  btnText: { color: VEL, fontSize: 16, fontWeight: "700" },
});
