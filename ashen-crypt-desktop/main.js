// PROTOTYPE - NOT FOR PRODUCTION
// Desktop shell for Ashen Crypt: one window, full screen, no menu bar.
// F11 toggles full screen / window. The game itself is untouched (./game is a copy).
//
// GPU choice, on every PC:
//   1. a dedicated GPU (NVIDIA / AMD) when there is one,
//   2. otherwise the integrated GPU,
//   3. otherwise Chromium's own software (CPU) renderer, which it falls back to by itself.
// If forcing the dedicated GPU fails (no working driver, GPU process crash), the app restarts
// once with the default GPU, so it never ends up worse off than without the switch.
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const { spawn } = require('child_process');
const NO_DGPU = process.argv.includes('--ac-no-dgpu');
let dgpuForced = false;

// Linux GPU-selection variables. Chromium/ANGLE loads libEGL (and the glvnd vendor) before main.js runs,
// so setting them in process.env here is too late: the app has to be restarted ONCE with them in the
// environment. AC_DGPU=1 marks the restarted copy (and prevents a restart loop).
const PRIME_VARS = ['__NV_PRIME_RENDER_OFFLOAD', '__GLX_VENDOR_LIBRARY_NAME', '__EGL_VENDOR_LIBRARY_FILENAMES',
  '__VK_LAYER_NV_optimus', 'DRI_PRIME'];

// Start a fresh copy of this app (AppImage: the .AppImage itself) with the given env, then quit this one.
let exiting = false;
function reexec(env, extraArgs) {
  exiting = true;
  try { app.releaseSingleInstanceLock(); } catch (e) { /* not held yet */ }
  const exe = process.env.APPIMAGE || process.execPath;
  const args = process.argv.slice(1).concat(extraArgs || []);
  spawn(exe, args, { env, detached: true, stdio: 'ignore' }).unref();
  app.exit(0);
}

// ---- dedicated GPU selection (must run before Electron starts the GPU process)
if (!NO_DGPU) {
  // Windows / macOS: Chromium asks the OS for the high-performance adapter.
  app.commandLine.appendSwitch('force_high_performance_gpu');
  if (process.platform === 'win32' || process.platform === 'darwin') dgpuForced = true;

  if (process.platform === 'linux') {
    const exists = p => { try { fs.accessSync(p); return true; } catch (e) { return false; } };
    const nvEgl = ['/usr/share/glvnd/egl_vendor.d/10_nvidia.json', '/etc/glvnd/egl_vendor.d/10_nvidia.json',
      '/usr/local/share/glvnd/egl_vendor.d/10_nvidia.json'].find(exists);
    let cards = 0;
    try { cards = fs.readdirSync('/sys/class/drm').filter(n => /^card\d+$/.test(n)).length; } catch (e) { /* no drm */ }
    let want = null;
    if (exists('/proc/driver/nvidia/version') && nvEgl) {
      // NVIDIA PRIME render offload (hybrid laptops) — also harmless on NVIDIA-only desktops.
      want = { __NV_PRIME_RENDER_OFFLOAD: '1', __GLX_VENDOR_LIBRARY_NAME: 'nvidia',
        __EGL_VENDOR_LIBRARY_FILENAMES: nvEgl, __VK_LAYER_NV_optimus: 'NVIDIA_only' };
    } else if (cards > 1) {
      want = { DRI_PRIME: '1' }; // Mesa (AMD / Intel) hybrid: pick the non-default GPU
    }
    if (want) {
      dgpuForced = true;
      if (process.env.AC_DGPU !== '1') reexec(Object.assign({}, process.env, want, { AC_DGPU: '1' }));
    }
  }
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // music starts with the title
app.commandLine.appendSwitch('ignore-gpu-blocklist');                         // use the GPU even on listed drivers
app.commandLine.appendSwitch('enable-gpu-rasterization');

if (!restarting0() && !app.requestSingleInstanceLock()) app.quit();

// Restart once without the dedicated-GPU switch (keeps any other arguments).
let restarting = false;
function restarting0() { return process.platform === 'linux' && dgpuForced && process.env.AC_DGPU !== '1'; } // this copy is about to be replaced
function fallbackToDefaultGpu(reason) {
  if (!dgpuForced || NO_DGPU || restarting) return;
  restarting = true;
  console.warn('dedicated GPU unavailable (' + reason + '), restarting with the default GPU');
  const env = Object.assign({}, process.env);
  for (const k of PRIME_VARS) delete env[k]; // drop the offload variables so the default GPU is used
  delete env.AC_DGPU;
  reexec(env, ['--ac-no-dgpu']);
}

app.on('child-process-gone', (e, d) => { if (d.type === 'GPU' && d.reason !== 'clean-exit') fallbackToDefaultGpu('gpu ' + d.reason); });

function createWindow() {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540,
    fullscreen: true, backgroundColor: '#000000', title: 'Ashen Crypt', show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => {
    // The forced GPU loaded but Chromium could not use it: canvas/compositing fell to software.
    const st = app.getGPUFeatureStatus();
    if (dgpuForced && !String(st.gpu_compositing).startsWith('enabled')) return fallbackToDefaultGpu('compositing ' + st.gpu_compositing);
    win.show(); win.focus();
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.code === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.code === 'F4' && input.alt) win.close();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); // the game never opens links
  win.loadFile(path.join(__dirname, 'game', 'ashen-crypt-run.html'));
}

app.whenReady().then(() => { if (!exiting) createWindow(); });
app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
app.on('window-all-closed', () => app.quit());
