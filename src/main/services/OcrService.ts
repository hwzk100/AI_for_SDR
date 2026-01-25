/**
 * OCR 服务
 * 使用 Tesseract.js 进行图片文字识别（支持中文）
 */

import Tesseract from 'tesseract.js';
import { AppError, AppErrorCode } from '@shared/types';
import { DEFAULT_OCR_LANG } from '@shared/constants';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

export class OcrService {
  private initialized = false;
  private worker: Tesseract.Worker | null = null;
  private ocrAvailable = false;

  /**
   * 初始化 OCR - 初始化 Tesseract Worker
   * 添加超时保护，避免阻塞 IPC 通信
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      console.log('初始化 Tesseract OCR...');

      // 设置本地缓存路径，加速初始化
      const cachePath = path.join(os.homedir(), '.tesseractjs-cache');

      // 获取 tesseract.js 的 worker 脚本路径
      // 使用 process.cwd() 获取项目根目录，然后构建绝对路径
      const projectRoot = process.cwd();
      const workerPath = path.join(
        projectRoot,
        'node_modules',
        'tesseract.js',
        'src',
        'worker-script',
        'node',
        'index.js'
      );

      console.log(`Worker 路径: ${workerPath}`);

      // 创建 Tesseract Worker
      const workerPromise = Tesseract.createWorker(
        'chi_sim+eng', // 语言：中文简体 + 英文
        Tesseract.OEM.DEFAULT, // OCR 引擎模式
        {
          // 明确设置 worker 路径（Electron 环境必须）
          workerPath,
          // 设置语言包路径（直接指向本地文件）
          langPath: cachePath,
          // 设置本地缓存路径
          cachePath,
          // 禁用 gzip（使用本地已解压的 .traineddata 文件）
          gzip: false,
          // 详细的日志
          logger: (m: Tesseract.LoggerMessage) => {
            const progress = Math.round(m.progress * 100);
            console.log(`Tesseract [${m.status}]: ${progress}%`);
            if (m.status === 'loading tesseract core') {
              console.log('正在加载 Tesseract 核心组件...');
            } else if (m.status === 'initializing tesseract') {
              console.log('正在初始化 Tesseract...');
            } else if (m.status === 'initializing api') {
              console.log('正在加载语言包...');
            } else if (m.status === 'recognizing text') {
              console.log(`识别进度: ${progress}%`);
            }
          },
        }
      );

      // 添加 5 分钟超时保护（首次下载中文语言包需要较长时间）
      const timeoutPromise = new Promise<Tesseract.Worker>((_, reject) =>
        setTimeout(() => reject(new Error('Tesseract 初始化超时（300秒）')), 300000)
      );

      this.worker = await Promise.race([workerPromise, timeoutPromise]) as Tesseract.Worker;

      this.ocrAvailable = true;
      console.log('✅ Tesseract OCR 初始化成功');
    } catch (error) {
      console.warn('⚠️ Tesseract OCR 初始化失败:', error);
      console.warn('图片 OCR 功能将不可用');
      this.ocrAvailable = false;
      // 确保 worker 被清理
      this.worker = null;
    }

    this.initialized = true;
  }

  /**
   * 识别图片中的文字
   * @param imagePath 图片文件路径
   * @returns 识别出的文字
   */
  async recognizeText(imagePath: string): Promise<string> {
    await this.initialize();

    if (!this.ocrAvailable || !this.worker) {
      console.warn(`OCR 功能不可用，跳过图片识别: ${imagePath}`);
      return '';
    }

    try {
      console.log(`开始OCR识别: ${imagePath}`);

      // 检查文件是否存在
      if (!fs.existsSync(imagePath)) {
        throw new Error(`文件不存在: ${imagePath}`);
      }

      // 使用 Tesseract 识别图片
      const result = await this.worker.recognize(imagePath);
      const text = result.data.text.trim();

      console.log(`✅ OCR识别完成: ${imagePath}, 文本长度: ${text.length}`);
      return text;
    } catch (error) {
      console.error(`❌ OCR识别失败: ${imagePath}`, error);
      // 不抛出错误，返回空字符串
      return '';
    }
  }

  /**
   * 批量识别图片
   * @param imagePaths 图片文件路径数组
   * @param onProgress 进度回调
   * @returns 识别结果数组
   */
  async recognizeBatch(
    imagePaths: string[],
    onProgress?: (current: number, total: number, file: string) => void
  ): Promise<Array<{ path: string; text: string; error?: string }>> {
    const results: Array<{ path: string; text: string; error?: string }> = [];

    for (let i = 0; i < imagePaths.length; i++) {
      const imagePath = imagePaths[i];
      if (onProgress) {
        onProgress(i + 1, imagePaths.length, imagePath);
      }

      try {
        const text = await this.recognizeText(imagePath);
        results.push({ path: imagePath, text });
      } catch (error) {
        results.push({
          path: imagePath,
          text: '',
          error: error instanceof Error ? error.message : '未知错误',
        });
      }
    }

    return results;
  }

  /**
   * 识别图片并返回详细信息
   * @param imagePath 图片文件路径
   * @returns 识别结果详情
   */
  async recognizeWithDetails(imagePath: string): Promise<{
    text: string;
    confidence: number;
    lines: Array<{ text: string; confidence: number; bbox: number[] }>;
  }> {
    await this.initialize();

    if (!this.ocrAvailable || !this.worker) {
      console.warn(`OCR 功能不可用，跳过图片识别: ${imagePath}`);
      return {
        text: '',
        confidence: 0,
        lines: [],
      };
    }

    try {
      console.log(`开始OCR详细识别: ${imagePath}`);

      const result = await this.worker.recognize(imagePath);
      const text = result.data.text.trim();

      // 提取每行文本及其置信度
      const lines = result.data.lines.map((line: any) => ({
        text: line.text.trim(),
        confidence: line.confidence,
        bbox: [
          line.bbox.x0,
          line.bbox.y0,
          line.bbox.x1,
          line.bbox.y1,
        ],
      }));

      return {
        text,
        confidence: result.data.confidence,
        lines,
      };
    } catch (error) {
      console.error(`❌ OCR详细识别失败: ${imagePath}`, error);
      return {
        text: '',
        confidence: 0,
        lines: [],
      };
    }
  }

  /**
   * 销毁 OCR（清理 Tesseract Worker 资源）
   */
  async terminate(): Promise<void> {
    if (this.worker && this.ocrAvailable) {
      try {
        await this.worker.terminate();
      } catch (e) {
        console.warn('Tesseract Worker 清理时出错:', e);
      }
      this.worker = null;
    }
    this.initialized = false;
    this.ocrAvailable = false;
  }

  /**
   * 检查是否已初始化
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * 检查 OCR 是否可用
   */
  isAvailable(): boolean {
    return this.ocrAvailable;
  }
}
