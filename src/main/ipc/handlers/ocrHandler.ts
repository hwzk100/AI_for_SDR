/**
 * OCR 操作 IPC 处理器
 */

import { ipcMain } from 'electron';
import { OcrService } from '../../services/OcrService';
import { AppError, AppErrorCode } from '@shared/types';

export class OcrHandler {
  private ocrService: OcrService;

  constructor() {
    this.ocrService = new OcrService();
    this.registerHandlers();
  }

  private registerHandlers(): void {
    // 初始化 OCR
    ipcMain.handle('ocr:initialize', async () => {
      try {
        await this.ocrService.initialize();
        return { success: true };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 识别单张图片
    ipcMain.handle('ocr:recognize', async (_, imagePath: string) => {
      try {
        const text = await this.ocrService.recognizeText(imagePath);
        return { success: true, data: text };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 批量识别
    ipcMain.handle('ocr:recognize-batch', async (_, imagePaths: string[]) => {
      try {
        const results = await this.ocrService.recognizeBatch(
          imagePaths,
          (current, total, file) => {
            // 发送进度事件
            ipcMain.emit('ocr:progress', { current, total, file });
          }
        );
        return { success: true, data: results };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 识别并返回详细信息
    ipcMain.handle('ocr:recognize-details', async (_, imagePath: string) => {
      try {
        const details = await this.ocrService.recognizeWithDetails(imagePath);
        return { success: true, data: details };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 终止 OCR
    ipcMain.handle('ocr:terminate', async () => {
      try {
        await this.ocrService.terminate();
        return { success: true };
      } catch (error) {
        return this.handleError(error);
      }
    });
  }

  private handleError(error: unknown) {
    if (error instanceof AppError) {
      return { success: false, error: error.message, code: error.code };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : '未知错误',
    };
  }

  public getOcrService(): OcrService {
    return this.ocrService;
  }
}
