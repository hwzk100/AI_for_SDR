/**
 * Electron 预加载脚本
 * 暴露安全的 API 给渲染进程
 */

import { contextBridge, ipcRenderer } from 'electron';
import { IPCTChannel, StorageZone } from '@shared/types';

/**
 * 暴露给渲染进程的 API
 */
const electronAPI = {
  // 文件操作
  uploadFiles: (filePaths: string[], zone: StorageZone) =>
    ipcRenderer.invoke(IPCTChannel.UPLOAD_FILES, filePaths, zone),
  deleteFile: (fileId: string) =>
    ipcRenderer.invoke(IPCTChannel.DELETE_FILE, fileId),
  getFiles: (zone: StorageZone) =>
    ipcRenderer.invoke(IPCTChannel.GET_FILES, zone),
  extractText: (fileIds: string[]) =>
    ipcRenderer.invoke(IPCTChannel.EXTRACT_TEXT, fileIds),
  exportText: (fileId: string) =>
    ipcRenderer.invoke(IPCTChannel.EXPORT_TEXT, fileId),
  clearStorageZone: (zone: StorageZone) =>
    ipcRenderer.invoke(IPCTChannel.CLEAR_STORAGE_ZONE, zone),

  // AI 操作
  extractCriteria: (fileIds: string[]) =>
    ipcRenderer.invoke(IPCTChannel.EXTRACT_CRITERIA, fileIds),
  checkEligibility: (criteriaSetId: string, subjectFileIds: string[]) =>
    ipcRenderer.invoke(IPCTChannel.CHECK_ELIGIBILITY, criteriaSetId, subjectFileIds),
  sendChatMessage: (message: string) =>
    ipcRenderer.invoke(IPCTChannel.SEND_CHAT_MESSAGE, message),
  setApiKey: (apiKey: string) =>
    ipcRenderer.invoke('ai:set-api-key', apiKey),

  // Excel 操作
  exportCriteria: (criteriaSet: any) =>
    ipcRenderer.invoke(IPCTChannel.EXPORT_CRITERIA, criteriaSet),
  exportReport: (report: any) =>
    ipcRenderer.invoke(IPCTChannel.EXPORT_REPORT, report),

  // 系统操作
  getAppVersion: () =>
    ipcRenderer.invoke(IPCTChannel.GET_APP_VERSION),
  openExternal: (url: string) =>
    ipcRenderer.invoke(IPCTChannel.OPEN_EXTERNAL, url),

  // 对话框
  selectFiles: () =>
    ipcRenderer.invoke('dialog:select-files'),
  selectFolder: () =>
    ipcRenderer.invoke('dialog:select-folder'),
  saveFile: (defaultName: string, filters: any[]) =>
    ipcRenderer.invoke('dialog:save-file', defaultName, filters),

  // 事件监听
  onOCRProgress: (callback: (data: { current: number; total: number; file: string }) => void) => {
    ipcRenderer.on('ocr:progress', (_, data) => callback(data));
  },

  // 移除监听器
  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
  },
};

// 通过 contextBridge 暴露 API
contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// TypeScript 类型声明
declare global {
  interface Window {
    electronAPI: typeof electronAPI;
  }
}
