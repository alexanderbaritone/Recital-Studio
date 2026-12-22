/* Script put into the Recital Studio page before it loads, inside the app. It gives the page window.RSNative,
   which the web app checks for: saving files through the share sheet, reminders as notifications on this phone,
   and Continue with Google in the phone's browser. Everything the page asks for goes through postMessage, and
   the app answers by calling RSNative._reply. */
export const bridge = (platform: string, version: string) => `(function(){
if (window.RSNative) return;
var n = 0, waiting = {};
function call(type, data) {
  return new Promise(function (resolve, reject) {
    var id = ++n; waiting[id] = { resolve: resolve, reject: reject };
    window.ReactNativeWebView.postMessage(JSON.stringify({ id: id, type: type, data: data || null }));
  });
}
function save(name, blob) {
  return new Promise(function (resolve, reject) {
    var r = new FileReader();
    r.onload = function () { call('save', { name: String(name || 'file'), mime: blob.type || 'application/octet-stream', b64: String(r.result).split(',')[1] || '' }).then(resolve, reject); };
    r.onerror = function () { reject(r.error); };
    r.readAsDataURL(blob);
  });
}
window.RSNative = {
  platform: ${JSON.stringify(platform)}, version: ${JSON.stringify(version)}, call: call, save: save,
  _reply: function (id, ok, value) { var w = waiting[id]; if (!w) return; delete waiting[id]; ok ? w.resolve(value) : w.reject(new Error(value || 'failed')); }
};
// links that download a file the page made (recovery codes, exports, recordings): through the share sheet instead,
// because the app's web view can't save files itself
function grab(a) {
  if (!a || !a.hasAttribute('download') || !/^(blob:|data:)/.test(a.href)) return false;
  var name = a.getAttribute('download') || 'file';
  fetch(a.href).then(function (r) { return r.blob(); }).then(function (b) { return save(name, b); }).catch(function () {});
  return true;
}
var click = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () { if (grab(this)) return; return click.call(this); };
document.addEventListener('click', function (e) {
  var a = e.target && e.target.closest ? e.target.closest('a[download]') : null;
  if (a && grab(a)) e.preventDefault();
}, true);
})(); true;`;
