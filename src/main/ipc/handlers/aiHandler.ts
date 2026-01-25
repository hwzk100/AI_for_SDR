/**
 * AI 操作 IPC 处理器
 */

import { ipcMain } from 'electron';
import { IPCTChannel, EligibilityCriteriaSet, CriteriaCheckResult, SubjectCheckReport, CheckResult, FileInfo } from '@shared/types';
import { GLMService } from '../../services/GLMService';
import { DEFAULT_GLM_CONFIG } from '@shared/types';
import { AppError, AppErrorCode } from '@shared/types';

export class AIHandler {
  private glmService: GLMService;
  private conversationHistory: Array<{ role: string; content: string }> = [];
  private getFile: (fileId: string) => FileInfo | undefined;
  private latestCriteriaSet: EligibilityCriteriaSet | null = null; // 存储最近提取的标准集

  constructor(apiKey?: string, getFile?: (fileId: string) => FileInfo | undefined) {
    const config = { ...DEFAULT_GLM_CONFIG };
    if (apiKey) {
      config.apiKey = apiKey;
    }
    this.glmService = new GLMService(config);
    this.getFile = getFile || (() => undefined);
    this.registerHandlers();
  }

  /** 设置文件获取函数 */
  setFileGetter(getFile: (fileId: string) => FileInfo | undefined): void {
    this.getFile = getFile;
  }

  private registerHandlers(): void {
    // 提取入排标准
    ipcMain.handle(IPCTChannel.EXTRACT_CRITERIA, async (_, fileIds: string[]) => {
      try {
        console.log('EXTRACT_CRITERIA: 开始处理, fileIds:', fileIds);

        // 获取所有文件内容
        const filesContent: string[] = [];
        for (const fileId of fileIds) {
          const file = this.getFile(fileId);
          if (!file) {
            console.warn(`文件不存在: ${fileId}`);
            continue;
          }
          // 使用提取的文本内容
          const content = file.extractedText || file.ocrResult || '';
          console.log(`文件 ${fileId}: 内容长度 = ${content.length}`);
          if (content) {
            filesContent.push(content);
          }
        }

        if (filesContent.length === 0) {
          throw new Error('没有可用的文件内容，请先提取文件文本');
        }

        // 合并所有文件内容
        const combinedContent = filesContent.join('\n\n---\n\n');
        console.log('合并后内容总长度:', combinedContent.length);
        console.log('内容预览:', combinedContent.substring(0, 200));

        // 调用 AI 提取入排标准
        console.log('开始调用 AI API...');
        const criteriaSet = await this.glmService.extractCriteria(combinedContent);
        console.log('AI 提取完成, 入组标准数:', criteriaSet.inclusionCriteria.length, '排除标准数:', criteriaSet.exclusionCriteria.length);

        // 保存标准集以便后续核对使用
        this.latestCriteriaSet = criteriaSet;

        return { success: true, data: criteriaSet };
      } catch (error) {
        console.error('EXTRACT_CRITERIA 错误:', error);
        return this.handleError(error);
      }
    });

    // 核对入排标准
    ipcMain.handle(IPCTChannel.CHECK_ELIGIBILITY, async (_, criteriaSetId: string, subjectFileIds: string[]) => {
      try {
        console.log('CHECK_ELIGIBILITY: 开始处理, criteriaSetId:', criteriaSetId, 'subjectFileIds:', subjectFileIds);

        // 使用最近提取的标准集
        if (!this.latestCriteriaSet) {
          throw new Error('请先提取入排标准，然后再进行核对');
        }

        // 获取受试者文件内容
        const subjectContent: string[] = [];
        for (const fileId of subjectFileIds) {
          const file = this.getFile(fileId);
          if (!file) {
            console.warn(`文件不存在: ${fileId}`);
            continue;
          }
          const content = file.extractedText || file.ocrResult || '';
          console.log(`受试者文件 ${fileId}: 内容长度 = ${content.length}`);
          if (content) {
            subjectContent.push(content);
          }
        }

        if (subjectContent.length === 0) {
          throw new Error('没有可用的受试者文件内容，请先提取文件文本');
        }

        // 合并所有受试者文件内容
        const combinedSubjectContent = subjectContent.join('\n\n---\n\n');
        console.log('受试者内容总长度:', combinedSubjectContent.length);

        // 调用 AI 核对入排标准
        console.log('开始核对入排标准...');
        const results = await this.glmService.checkEligibility(this.latestCriteriaSet, combinedSubjectContent);

        // 将结果转换为 SubjectCheckReport 格式
        const inclusionResults = results.filter(r => r.type === 'inclusion');
        const exclusionResults = results.filter(r => r.type === 'exclusion');

        // 判断是否符合入组条件
        const inclusionPassed = inclusionResults.every(r => r.result === CheckResult.MEETS);
        const exclusionTriggered = exclusionResults.some(r => r.result === CheckResult.MEETS);

        const isEligible = inclusionPassed && !exclusionTriggered;

        let overallConclusion = '';
        if (isEligible) {
          overallConclusion = '受试者符合入组条件。所有入组标准均已满足，且未触发任何排除标准。';
        } else {
          const issues: string[] = [];
          if (!inclusionPassed) {
            const failed = inclusionResults.filter(r => r.result !== CheckResult.MEETS);
            issues.push(`${failed.length}项入组标准未完全符合`);
          }
          if (exclusionTriggered) {
            const triggered = exclusionResults.filter(r => r.result === CheckResult.MEETS);
            issues.push(`${triggered.length}项排除标准被触发`);
          }
          overallConclusion = `受试者不符合入组条件：${issues.join('，')}。`;
        }

        const report: SubjectCheckReport = {
          id: `report-${Date.now()}`,
          subjectIdentifier: `受试者-${Date.now()}`,
          criteriaSetId: this.latestCriteriaSet.id,
          subjectFileIds: subjectFileIds,
          generatedAt: new Date(),
          isEligible,
          overallConclusion,
          inclusionResults,
          exclusionResults,
        };

        return { success: true, data: report };
      } catch (error) {
        console.error('CHECK_ELIGIBILITY 错误:', error);
        return this.handleError(error);
      }
    });

    // 聊天消息
    ipcMain.handle(IPCTChannel.SEND_CHAT_MESSAGE, async (_, message: string) => {
      try {
        this.conversationHistory.push({ role: 'user', content: message });

        const response = await this.glmService.chat(message, this.conversationHistory);

        this.conversationHistory.push({ role: 'assistant', content: response });

        // 限制历史记录长度
        if (this.conversationHistory.length > 20) {
          this.conversationHistory = this.conversationHistory.slice(-20);
        }

        return { success: true, data: response };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 清空对话历史
    ipcMain.handle('ai:clear-history', async () => {
      this.conversationHistory = [];
      return { success: true };
    });
  }

  /**
   * 提取入排标准
   */
  async extractCriteria(protocolContent: string): Promise<EligibilityCriteriaSet> {
    return await this.glmService.extractCriteria(protocolContent);
  }

  /**
   * 核对受试者入排标准
   */
  async checkEligibility(
    criteriaSet: EligibilityCriteriaSet,
    subjectData: string
  ): Promise<{
    inclusionResults: CriteriaCheckResult[];
    exclusionResults: CriteriaCheckResult[];
    overallConclusion: string;
    isEligible: boolean;
  }> {
    const results = await this.glmService.checkEligibility(criteriaSet, subjectData);

    const inclusionResults = results.filter(r => r.type === 'inclusion');
    const exclusionResults = results.filter(r => r.type === 'exclusion');

    // 判断是否符合入组条件
    const inclusionPassed = inclusionResults.every(r => r.result === CheckResult.MEETS);
    const exclusionTriggered = exclusionResults.some(r => r.result === CheckResult.MEETS);

    const isEligible = inclusionPassed && !exclusionTriggered;

    let overallConclusion = '';
    if (isEligible) {
      overallConclusion = '受试者符合入组条件。所有入组标准均已满足，且未触发任何排除标准。';
    } else {
      const issues: string[] = [];
      if (!inclusionPassed) {
        const failed = inclusionResults.filter(r => r.result !== CheckResult.MEETS);
        issues.push(`${failed.length}项入组标准未完全符合`);
      }
      if (exclusionTriggered) {
        const triggered = exclusionResults.filter(r => r.result === CheckResult.MEETS);
        issues.push(`${triggered.length}项排除标准被触发`);
      }
      overallConclusion = `受试者不符合入组条件：${issues.join('，')}。`;
    }

    return {
      inclusionResults,
      exclusionResults,
      overallConclusion,
      isEligible,
    };
  }

  /**
   * 更新 API 密钥
   */
  updateApiKey(apiKey: string): void {
    this.glmService.updateConfig({ apiKey });
  }

  /**
   * 获取 GLMService 实例
   */
  getGLMService(): GLMService {
    return this.glmService;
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
}
