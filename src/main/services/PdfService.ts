/**
 * PDF 服务
 * 负责PDF文件解析和文本提取
 */

import * as fs from 'fs';
import pdfParse from 'pdf-parse';
import { AppError, AppErrorCode } from '@shared/types';

export class PdfService {
  /**
   * 解析PDF文件并提取文本
   * @param pdfPath PDF文件路径
   * @returns 提取的文本内容
   */
  async extractText(pdfPath: string): Promise<string> {
    try {
      const dataBuffer = fs.readFileSync(pdfPath);
      const data = await pdfParse(dataBuffer);

      return data.text;
    } catch (error) {
      throw new AppError(
        AppErrorCode.PDF_ERROR,
        `PDF解析失败: ${pdfPath}`,
        error
      );
    }
  }

  /**
   * 解析PDF文件并返回详细信息
   * @param pdfPath PDF文件路径
   * @returns PDF详细信息
   */
  async extractWithDetails(pdfPath: string): Promise<{
    text: string;
    pages: number;
    info: any;
  }> {
    try {
      const dataBuffer = fs.readFileSync(pdfPath);
      const data = await pdfParse(dataBuffer);

      return {
        text: data.text,
        pages: data.numpages,
        info: data.info,
      };
    } catch (error) {
      throw new AppError(
        AppErrorCode.PDF_ERROR,
        `PDF解析失败: ${pdfPath}`,
        error
      );
    }
  }

  /**
   * 批量提取PDF文本
   * @param pdfPaths PDF文件路径数组
   * @param onProgress 进度回调
   * @returns 提取结果数组
   */
  async extractBatch(
    pdfPaths: string[],
    onProgress?: (current: number, total: number, file: string) => void
  ): Promise<Array<{ path: string; text: string; pages?: number; error?: string }>> {
    const results: Array<{ path: string; text: string; pages?: number; error?: string }> = [];

    for (let i = 0; i < pdfPaths.length; i++) {
      const pdfPath = pdfPaths[i];
      if (onProgress) {
        onProgress(i + 1, pdfPaths.length, pdfPath);
      }

      try {
        const data = await this.extractWithDetails(pdfPath);
        results.push({
          path: pdfPath,
          text: data.text,
          pages: data.pages,
        });
      } catch (error) {
        results.push({
          path: pdfPath,
          text: '',
          error: error instanceof Error ? error.message : '未知错误',
        });
      }
    }

    return results;
  }

  /**
   * 从PDF中提取特定页面的文本
   * 注意: pdf-parse 不支持单页提取，这是占位实现
   * 如需此功能，可考虑使用 pdf-lib 或 pdf2json
   */
  async extractPageText(pdfPath: string, pageNumber: number): Promise<string> {
    try {
      const data = await this.extractWithDetails(pdfPath);
      // pdf-parse 返回全部文本，无法按页分割
      // 如需按页提取，需要使用其他库
      return data.text;
    } catch (error) {
      throw new AppError(
        AppErrorCode.PDF_ERROR,
        `PDF页面提取失败: ${pdfPath}`,
        error
      );
    }
  }

  /**
   * 获取PDF元信息
   */
  async getMetadata(pdfPath: string): Promise<{
    pages: number;
    info: any;
  }> {
    try {
      const dataBuffer = fs.readFileSync(pdfPath);
      const data = await pdfParse(dataBuffer);

      return {
        pages: data.numpages,
        info: data.info,
      };
    } catch (error) {
      throw new AppError(
        AppErrorCode.PDF_ERROR,
        `PDF元信息获取失败: ${pdfPath}`,
        error
      );
    }
  }

  /**
   * 检查文件是否为有效的PDF
   */
  async isValidPdf(pdfPath: string): Promise<boolean> {
    try {
      await this.getMetadata(pdfPath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 合并多个PDF的文本内容
   * @param pdfPaths PDF文件路径数组
   * @param separator 分隔符
   * @returns 合并后的文本
   */
  async mergeTexts(pdfPaths: string[], separator: string = '\n\n---\n\n'): Promise<string> {
    const results = await this.extractBatch(pdfPaths);
    return results
      .filter(r => !r.error)
      .map(r => r.text)
      .join(separator);
  }
}
