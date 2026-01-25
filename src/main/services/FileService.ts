/**
 * 文件服务
 * 负责文件管理、验证、存储等操作
 */

import * as fs from 'fs';
import * as path from 'path';
import { FileInfo, FileType, StorageZone, FileStatus, AppError, AppErrorCode } from '@shared/types';
import { EXTENSION_MAP, MAX_FILE_SIZE, STORAGE_ZONE_CONFIG } from '@shared/constants';

export class FileService {
  private storage: Map<string, FileInfo> = new Map();

  /**
   * 检测文件类型
   */
  detectFileType(filePath: string): FileType {
    const ext = path.extname(filePath).toLowerCase();
    return EXTENSION_MAP[ext] || FileType.UNKNOWN;
  }

  /**
   * 验证文件
   */
  validateFile(filePath: string, zone: StorageZone): { valid: boolean; error?: string } {
    // 检查文件是否存在
    if (!fs.existsSync(filePath)) {
      return { valid: false, error: '文件不存在' };
    }

    // 检查文件大小
    const stats = fs.statSync(filePath);
    if (stats.size > MAX_FILE_SIZE) {
      return { valid: false, error: `文件大小超过限制 (最大 ${MAX_FILE_SIZE / 1024 / 1024}MB)` };
    }

    // 检查文件类型
    const fileType = this.detectFileType(filePath);
    if (fileType === FileType.UNKNOWN) {
      return { valid: false, error: '不支持的文件类型' };
    }

    // 检查存储区是否支持该类型
    const zoneConfig = STORAGE_ZONE_CONFIG[zone];
    if (!zoneConfig.allowedTypes.includes(fileType)) {
      return { valid: false, error: `${zoneConfig.name}不支持该文件类型` };
    }

    return { valid: true };
  }

  /**
   * 添加文件到存储
   */
  async addFile(filePath: string, zone: StorageZone): Promise<FileInfo> {
    const validation = this.validateFile(filePath, zone);
    if (!validation.valid) {
      throw new AppError(AppErrorCode.VALIDATION_ERROR, validation.error || '未知验证错误');
    }

    const stats = fs.statSync(filePath);
    const fileType = this.detectFileType(filePath);

    const fileInfo: FileInfo = {
      id: `${zone}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: path.basename(filePath),
      path: filePath,
      fileType,
      size: stats.size,
      uploadTime: new Date(),
      zone,
      status: FileStatus.PENDING,
    };

    this.storage.set(fileInfo.id, fileInfo);
    return fileInfo;
  }

  /**
   * 批量添加文件
   */
  async addFiles(filePaths: string[], zone: StorageZone): Promise<FileInfo[]> {
    const results: FileInfo[] = [];
    const errors: Array<{ path: string; error: string }> = [];

    for (const filePath of filePaths) {
      try {
        const fileInfo = await this.addFile(filePath, zone);
        results.push(fileInfo);
      } catch (error) {
        errors.push({
          path: filePath,
          error: error instanceof Error ? error.message : '未知错误',
        });
      }
    }

    if (errors.length > 0) {
      console.warn('部分文件添加失败:', errors);
    }

    return results;
  }

  /**
   * 获取文件信息
   */
  getFile(id: string): FileInfo | undefined {
    return this.storage.get(id);
  }

  /**
   * 获取存储区所有文件
   */
  getFilesByZone(zone: StorageZone): FileInfo[] {
    return Array.from(this.storage.values()).filter(f => f.zone === zone);
  }

  /**
   * 删除文件
   */
  deleteFile(id: string): boolean {
    return this.storage.delete(id);
  }

  /**
   * 清空存储区
   */
  clearZone(zone: StorageZone): void {
    const files = this.getFilesByZone(zone);
    files.forEach(f => this.storage.delete(f.id));
  }

  /**
   * 更新文件状态
   */
  updateFileStatus(id: string, status: FileStatus): void {
    const file = this.storage.get(id);
    if (file) {
      file.status = status;
    }
  }

  /**
   * 更新文件提取的文本
   */
  updateFileText(id: string, text: string): void {
    const file = this.storage.get(id);
    if (file) {
      file.extractedText = text;
    }
  }

  /**
   * 更新文件OCR结果
   */
  updateFileOcrResult(id: string, result: string): void {
    const file = this.storage.get(id);
    if (file) {
      file.ocrResult = result;
    }
  }

  /**
   * 读取文件内容
   */
  readFile(filePath: string): Buffer {
    return fs.readFileSync(filePath);
  }

  /**
   * 检查文件是否存在
   */
  exists(filePath: string): boolean {
    return fs.existsSync(filePath);
  }

  /**
   * 获取文件统计信息
   */
  getFileStats(filePath: string): { size: number; modifiedTime: Date } {
    const stats = fs.statSync(filePath);
    return {
      size: stats.size,
      modifiedTime: stats.mtime,
    };
  }

  /**
   * 获取所有文件
   */
  getAllFiles(): FileInfo[] {
    return Array.from(this.storage.values());
  }

  /**
   * 导出存储状态
   */
  exportState(): Array<{ id: string; name: string; zone: StorageZone; status: FileStatus }> {
    return this.getAllFiles().map(f => ({
      id: f.id,
      name: f.name,
      zone: f.zone,
      status: f.status,
    }));
  }
}
