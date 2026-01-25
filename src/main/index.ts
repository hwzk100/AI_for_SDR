/**
 * Electron 主进程入口
 */

// 设置控制台编码为 UTF-8 (修复 Windows 中文显示问题)
if (process.platform === 'win32') {
  try {
    process.stdout.setEncoding('utf8');
    process.stderr.setEncoding('utf8');
  } catch (e) {
    // 如果设置失败，忽略错误（某些终端可能不支持）
  }
}

import { app, BrowserWindow, ipcMain, session } from 'electron';
import * as path from 'path';
import { IPCManager } from './ipc';

let mainWindow: BrowserWindow | null = null;
let ipcManager: IPCManager | null = null;

/**
 * 创建主窗口
 */
function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      // 开发模式下禁用 webSecurity 以允许 webpack-dev-server 的热更新
      webSecurity: process.env.NODE_ENV !== 'development',
    },
    backgroundColor: '#f8fafc',
    show: false,
  });

  // 窗口准备好后显示
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // 加载页面
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    // 生产环境: 打包后 __dirname 是 app.asar/dist/main
    const rendererPath = path.join(__dirname, '../renderer/index.html');
    console.log('__dirname:', __dirname);
    console.log('Loading renderer from:', rendererPath);
    mainWindow.loadFile(rendererPath);
  }

  // 窗口关闭时
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * 应用就绪
 */
app.whenReady().then(() => {
  // 开发模式下放宽 CSP 限制，允许 webpack-dev-server 的热更新
  if (process.env.NODE_ENV === 'development') {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      const headers = { ...details.responseHeaders };
      // 删除原有的 CSP 头
      delete headers['Content-Security-Policy'];
      delete headers['content-security-policy'];

      callback({
        responseHeaders: {
          ...headers,
          'Content-Security-Policy': ["default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: http://localhost:* ws://localhost:*; script-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: http://localhost:* ws://localhost:*; connect-src 'self' http://localhost:* ws://localhost:*;"]
        }
      });
    });
  }

  createMainWindow();
  ipcManager = new IPCManager();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

/**
 * 所有窗口关闭时退出应用 (macOS 除外)
 */
app.on('window-all-closed', async () => {
  // 清理资源
  if (ipcManager) {
    await ipcManager.cleanup();
  }

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/**
 * 应用退出前清理
 */
app.on('before-quit', async () => {
  if (ipcManager) {
    await ipcManager.cleanup();
  }
});

/**
 * 处理任何未捕获的异常
 */
process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的 Promise 拒绝:', reason);
});
