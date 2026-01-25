/**
 * 压缩包服务
 * 负责解压各种压缩包格式
 */

import * as fs from 'fs';
import * as path from 'path';
import AdmZip from 'adm-zip';
import { AppError, AppErrorCode } from '@shared/types';

export class ArchiveService {
  /**
   * 解压ZIP文件
   * @param zipPath ZIP文件路径
   * @param outputDir 输出目录
   * @returns 解压后的文件列表
   */
  async unzip(zipPath: string, outputDir?: string): Promise<string[]> {
    try {
      const targetDir = outputDir || this.createTempDir();

      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const zip = new AdmZip(zipPath);
      const zipEntries = zip.getEntries();

      const extractedFiles: string[] = [];

      zipEntries.forEach(entry => {
        const entryPath = path.join(targetDir, entry.entryName);
        const fullPath = path.resolve(entryPath);

        // 安全检查：确保解压路径在目标目录内
        if (!fullPath.startsWith(path.resolve(targetDir))) {
          throw new AppError(
            AppErrorCode.FILE_ERROR,
            '不安全的解压路径'
          );
        }

        if (!entry.isDirectory) {
          extractedFiles.push(fullPath);
        }
      });

      zip.extractAllTo(targetDir, true);

      return extractedFiles;
    } catch (error) {
      throw new AppError(
        AppErrorCode.FILE_ERROR,
        `解压失败: ${zipPath}`,
        error
      );
    }
  }

  /**
   * 解压并过滤特定文件类型
   * @param zipPath ZIP文件路径
   * @param extensions 允许的文件扩展名数组
   * @param outputDir 输出目录
   * @returns 解压后的文件列表（仅包含指定扩展名）
   */
  async unzipWithFilter(
    zipPath: string,
    extensions: string[],
    outputDir?: string
  ): Promise<string[]> {
    const allFiles = await this.unzip(zipPath, outputDir);

    const normalizedExtensions = extensions.map(ext =>
      ext.toLowerCase().startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`
    );

    return allFiles.filter(file => {
      const ext = path.extname(file).toLowerCase();
      return normalizedExtensions.includes(ext);
    });
  }

  /**
   * 读取压缩包中的文件列表（不解压）
   * @param zipPath ZIP文件路径
   * @returns 文件列表
   */
  listFiles(zipPath: string): string[] {
    try {
      const zip = new AdmZip(zipPath);
      const entries = zip.getEntries();

      return entries
        .filter(entry => !entry.isDirectory)
        .map(entry => entry.entryName);
    } catch (error) {
      throw new AppError(
        AppErrorCode.FILE_ERROR,
        `读取压缩包失败: ${zipPath}`,
        error
      );
    }
  }

  /**
   * 创建临时目录
   */
  private createTempDir(): string {
    const tempDir = path.join(process.env.TEMP || '/tmp', `archive-${Date.now()}`);
    fs.mkdirSync(tempDir, { recursive: true });
    return tempDir;
  }

  /**
   * 清理临时目录
   */
  cleanupTempDir(dir: string): void {
    try {
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    } catch (error) {
      console.warn(`清理临时目录失败: ${dir}`, error);
    }
  }

  /**
   * 解压RAR文件（需要额外工具支持）
   * 注意：adm-zip不支持RAR，这里提供接口但需要外部工具
   */
  async unzipRar(rarPath: string, outputDir?: string): Promise<string[]> {
    throw new AppError(
      AppErrorCode.FILE_ERROR,
      'RAR格式暂不支持，请使用ZIP格式'
    );
  }

  /**
   * 解压7z文件（需要额外工具支持）
   */
  async unzip7z(archivePath: string, outputDir?: string): Promise<string[]> {
    throw new AppError(
      AppErrorCode.FILE_ERROR,
      '7z格式暂不支持，请使用ZIP格式'
    );
  }
}
