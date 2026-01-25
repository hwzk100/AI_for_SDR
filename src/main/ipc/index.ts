/**
 * IPC 通信管理中心
 * 统一管理所有 IPC 处理器
 */

import { ipcMain, app } from 'electron';
import { IPCTChannel } from '@shared/types';
import { FileHandler } from './handlers/fileHandler';
import { AIHandler } from './handlers/aiHandler';
import { ExcelHandler } from './handlers/excelHandler';
import { OcrHandler } from './handlers/ocrHandler';
import { APP_INFO } from '@shared/constants';

export class IPCManager {
  private fileHandler: FileHandler;
  private aiHandler: AIHandler;
  private excelHandler: ExcelHandler;
  private ocrHandler: OcrHandler;

  constructor() {
    this.fileHandler = new FileHandler();
    this.aiHandler = new AIHandler();
    this.excelHandler = new ExcelHandler();
    this.ocrHandler = new OcrHandler();

    // 让 AIHandler 能够访问文件服务
    this.aiHandler.setFileGetter((fileId: string) => this.fileHandler.getFile(fileId));

    // 让 FileHandler 能够访问 AI 服务
    this.fileHandler.setGLMServiceGetter(() => this.aiHandler.getGLMService());

    this.registerSystemHandlers();
  }

  /**
   * 注册系统级处理器
   */
  private registerSystemHandlers(): void {
    // 获取应用版本
    ipcMain.handle(IPCTChannel.GET_APP_VERSION, async () => {
      return {
        success: true,
        data: {
          version: APP_INFO.version,
          name: APP_INFO.name,
        },
      };
    });

    // 设置 AI API 密钥
    ipcMain.handle('ai:set-api-key', async (_, apiKey: string) => {
      this.aiHandler.updateApiKey(apiKey);
      return { success: true };
    });

    // 打开外部链接
    ipcMain.handle(IPCTChannel.OPEN_EXTERNAL, async (_, url: string) => {
      const { shell } = require('electron');
      await shell.openExternal(url);
      return { success: true };
    });

    // 选择文件对话框
    ipcMain.handle('dialog:select-files', async () => {
      const { dialog } = require('electron');
      const result = await dialog.showOpenDialog({
        properties: ['openFile', 'multiSelections'],
        filters: [
          { name: '支持的文件', extensions: ['pdf', 'png', 'jpg', 'jpeg', 'zip'] },
          { name: 'PDF 文件', extensions: ['pdf'] },
          { name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff'] },
          { name: '压缩包', extensions: ['zip'] },
          { name: '所有文件', extensions: ['*'] },
        ],
      });
      return result;
    });

    // 选择文件夹对话框
    ipcMain.handle('dialog:select-folder', async () => {
      const { dialog } = require('electron');
      const result = await dialog.showOpenDialog({
        properties: ['openDirectory'],
      });
      return result;
    });

    // 选择保存位置对话框
    ipcMain.handle('dialog:save-file', async (_, defaultName: string, filters: any[]) => {
      const { dialog } = require('electron');
      const result = await dialog.showSaveDialog({
        defaultPath: defaultName,
        filters,
      });
      return result;
    });
  }

  /**
   * 更新 AI API 密钥
   */
  updateApiKey(apiKey: string): void {
    this.aiHandler.updateApiKey(apiKey);
  }

  /**
   * 获取文件服务
   */
  getFileHandler(): FileHandler {
    return this.fileHandler;
  }

  /**
   * 获取 AI 服务
   */
  getAIHandler(): AIHandler {
    return this.aiHandler;
  }

  /**
   * 获取 Excel 服务
   */
  getExcelHandler(): ExcelHandler {
    return this.excelHandler;
  }

  /**
   * 获取 OCR 服务
   */
  getOcrHandler(): OcrHandler {
    return this.ocrHandler;
  }

  /**
   * 清理所有资源
   */
  async cleanup(): Promise<void> {
    // 清理 OCR 资源
    const ocrService = this.ocrHandler.getOcrService();
    if (ocrService && ocrService.isInitialized()) {
      await ocrService.terminate();
    }
  }
}
