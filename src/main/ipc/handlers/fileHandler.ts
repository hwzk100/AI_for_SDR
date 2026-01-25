/**
 * 文件操作 IPC 处理器
 */

import { ipcMain } from 'electron';
import { IPCTChannel, FileInfo, StorageZone } from '@shared/types';
import { FileService } from '../../services/FileService';
import { PdfService } from '../../services/PdfService';
import { OcrService } from '../../services/OcrService';
import { ArchiveService } from '../../services/ArchiveService';
import { GLMService } from '../../services/GLMService';
import { AppError, AppErrorCode, FileStatus } from '@shared/types';
import { IMAGE_EXTENSIONS, PDF_EXTENSIONS } from '@shared/types';

export class FileHandler {
  private fileService: FileService;
  private pdfService: PdfService;
  private ocrService: OcrService;
  private archiveService: ArchiveService;
  private glmService: GLMService;
  private getGLMService: () => GLMService | null = () => null;

  constructor() {
    this.fileService = new FileService();
    this.pdfService = new PdfService();
    this.ocrService = new OcrService();
    this.archiveService = new ArchiveService();
    this.glmService = new GLMService(require('@shared/types').DEFAULT_GLM_CONFIG);
    this.registerHandlers();
  }

  /** 设置 GLMService 获取函数 */
  setGLMServiceGetter(getter: () => GLMService | null): void {
    this.getGLMService = getter;
  }

  private getGLM(): GLMService {
    const service = this.getGLMService();
    if (!service) {
      return this.glmService;
    }
    return service;
  }

  private registerHandlers(): void {
    // 上传文件
    ipcMain.handle(IPCTChannel.UPLOAD_FILES, async (_, filePaths: string[], zone: StorageZone) => {
      try {
        const files = await this.fileService.addFiles(filePaths, zone);
        return { success: true, data: files };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 删除文件
    ipcMain.handle(IPCTChannel.DELETE_FILE, async (_, fileId: string) => {
      try {
        this.fileService.deleteFile(fileId);
        return { success: true };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 获取存储区文件
    ipcMain.handle(IPCTChannel.GET_FILES, async (_, zone: StorageZone) => {
      try {
        const files = this.fileService.getFilesByZone(zone);
        return { success: true, data: files };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 提取文件文本
    ipcMain.handle(IPCTChannel.EXTRACT_TEXT, async (_, fileIds: string[]) => {
      try {
        const results = await this.extractFilesText(fileIds);
        return { success: true, data: results };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 导出文件文本
    ipcMain.handle(IPCTChannel.EXPORT_TEXT, async (_, fileId: string) => {
      try {
        const result = await this.exportFileText(fileId);
        return { success: true, data: result };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 清空存储区
    ipcMain.handle(IPCTChannel.CLEAR_STORAGE_ZONE, async (_, zone: StorageZone) => {
      try {
        this.fileService.clearZone(zone);
        return { success: true };
      } catch (error) {
        return this.handleError(error);
      }
    });
  }

  /**
   * 提取多个文件的文本内容
   */
  private async extractFilesText(fileIds: string[]): Promise<Array<{ fileId: string; text: string; error?: string }>> {
    const results: Array<{ fileId: string; text: string; error?: string }> = [];

    try {
      // 初始化 OCR (OcrService 内部已有120秒超时)
      console.log('开始初始化OCR服务...');
      await this.ocrService.initialize();
      console.log('OCR服务初始化完成');
    } catch (error) {
      console.warn('OCR初始化失败，将跳过图片识别:', error);
    }

    for (const fileId of fileIds) {
      const file = this.fileService.getFile(fileId);
      if (!file) {
        results.push({ fileId, text: '', error: '文件不存在' });
        continue;
      }

      try {
        this.fileService.updateFileStatus(fileId, FileStatus.PROCESSING);

        let text = '';

        switch (file.fileType) {
          case 'pdf':
            try {
              // PDF提取带超时保护
              const pdfPromise = this.pdfService.extractText(file.path);
              const timeoutPromise = new Promise<string>((_, reject) =>
                setTimeout(() => reject(new Error('PDF提取超时')), 60000)
              );
              text = await Promise.race([pdfPromise, timeoutPromise]) as string;
              this.fileService.updateFileText(fileId, text);
            } catch (pdfError) {
              console.error('PDF提取失败:', pdfError);
              throw pdfError;
            }
            break;

          case 'image':
            try {
              // OCR识别带超时保护
              const ocrPromise = this.ocrService.recognizeText(file.path);
              const timeoutPromise = new Promise<string>((_, reject) =>
                setTimeout(() => reject(new Error('OCR识别超时')), 120000)
              );
              text = await Promise.race([ocrPromise, timeoutPromise]) as string;
            } catch (ocrError) {
              console.error('OCR识别失败:', ocrError);
              text = '';
            }
            this.fileService.updateFileOcrResult(fileId, text);
            break;

          case 'archive':
            try {
              // 解压并处理
              const extractedFiles = await this.archiveService.unzipWithFilter(
                file.path,
                [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS]
              );

              // 递归提取所有文本
              const subResults = await Promise.all(
                extractedFiles.map(async (filePath) => {
                  try {
                    if (PDF_EXTENSIONS.includes(filePath.substring(filePath.lastIndexOf('.')) as any)) {
                      return await this.pdfService.extractText(filePath);
                    } else if (IMAGE_EXTENSIONS.includes(filePath.substring(filePath.lastIndexOf('.')) as any)) {
                      return await this.ocrService.recognizeText(filePath);
                    }
                  } catch (err) {
                    console.error('提取文件文本失败:', filePath, err);
                    return '';
                  }
                  return '';
                })
              );

              text = subResults.filter(t => t).join('\n\n---\n\n');
            } catch (archiveError) {
              console.error('解压文件失败:', archiveError);
              text = '';
            }
            this.fileService.updateFileText(fileId, text);
            break;

          case 'text':
            // 文本文件直接读取
            const fs = require('fs');
            text = fs.readFileSync(file.path, 'utf-8');
            this.fileService.updateFileText(fileId, text);
            break;

          default:
            // 不支持的文件类型
            results.push({ fileId, text: '', error: `不支持的文件类型: ${file.fileType}` });
            this.fileService.updateFileStatus(fileId, FileStatus.FAILED);
            continue;
        }

        // 受试者文件直接使用原始提取的文本，不进行AI结构化提取
        // AI将在核对入排标准时直接分析原始文本
        console.log(`文件提取完成: ${file.name}, zone=${file.zone}, 文本长度=${text.length}`);

        this.fileService.updateFileStatus(fileId, FileStatus.COMPLETED);
        results.push({ fileId, text });
      } catch (error) {
        this.fileService.updateFileStatus(fileId, FileStatus.FAILED);
        results.push({
          fileId,
          text: '',
          error: error instanceof Error ? error.message : '未知错误',
        });
      }
    }

    // 清理 OCR 资源 (带超时保护)
    try {
      const terminatePromise = this.ocrService.terminate();
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('OCR清理超时')), 10000)
      );
      await Promise.race([terminatePromise, timeoutPromise]);
    } catch (error) {
      console.warn('OCR清理失败:', error);
    }

    return results;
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

  /**
   * 导出文件文本
   */
  private async exportFileText(fileId: string): Promise<string> {
    const file = this.fileService.getFile(fileId);
    if (!file) {
      throw new Error('文件不存在');
    }

    // 获取提取的文本
    const text = file.extractedText || file.ocrResult || '';
    if (!text) {
      throw new Error('文件没有提取的文本内容');
    }

    // 使用 dialog 让用户选择保存位置
    const { dialog } = require('electron');
    const fs = require('fs');
    const path = require('path');

    // 生成默认文件名
    const baseName = file.name.replace(/\.[^/.]+$/, ''); // 移除扩展名
    const defaultName = `${baseName}_提取文本.txt`;

    const result = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [
        { name: '文本文件', extensions: ['txt'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    });

    if (result.canceled || !result.filePath) {
      throw new Error('用户取消保存');
    }

    // 写入文件
    fs.writeFileSync(result.filePath, text, 'utf-8');

    return result.filePath;
  }

  public getFileService(): FileService {
    return this.fileService;
  }

  public getFile(id: string) {
    return this.fileService.getFile(id);
  }
}
