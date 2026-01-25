/**
 * Excel 操作 IPC 处理器
 */

import { ipcMain, dialog } from 'electron';
import { IPCTChannel, EligibilityCriteriaSet, SubjectCheckReport, CriteriaExportConfig, ReportExportConfig } from '@shared/types';
import { ExcelService } from '../../services/ExcelService';
import { AppError, AppErrorCode } from '@shared/types';
import * as path from 'path';

export class ExcelHandler {
  private excelService: ExcelService;

  constructor() {
    this.excelService = new ExcelService();
    this.registerHandlers();
  }

  private registerHandlers(): void {
    // 导出入排标准
    ipcMain.handle(IPCTChannel.EXPORT_CRITERIA, async (_, criteriaSet: EligibilityCriteriaSet) => {
      try {
        // 让用户选择保存位置
        const result = await dialog.showSaveDialog({
          title: '导出入排标准',
          defaultPath: this.excelService.generateCriteriaFilename(criteriaSet),
          filters: [
            { name: 'Excel 文件', extensions: ['xlsx'] },
          ],
        });

        if (result.canceled || !result.filePath) {
          return { success: false, error: '用户取消操作' };
        }

        const config: CriteriaExportConfig = {
          outputPath: result.filePath,
          includeExclusion: true,
          includeSourceText: false,
        };

        const outputPath = await this.excelService.exportCriteria(criteriaSet, config);
        return { success: true, data: outputPath };
      } catch (error) {
        return this.handleError(error);
      }
    });

    // 导出核对报告
    ipcMain.handle(IPCTChannel.EXPORT_REPORT, async (_, report: SubjectCheckReport) => {
      try {
        // 让用户选择保存位置
        const result = await dialog.showSaveDialog({
          title: '导出核对报告',
          defaultPath: this.excelService.generateReportFilename(report),
          filters: [
            { name: 'Excel 文件', extensions: ['xlsx'] },
          ],
        });

        if (result.canceled || !result.filePath) {
          return { success: false, error: '用户取消操作' };
        }

        const config: ReportExportConfig = {
          outputPath: result.filePath,
          report,
        };

        const outputPath = await this.excelService.exportReport(report, config);
        return { success: true, data: outputPath };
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
}
