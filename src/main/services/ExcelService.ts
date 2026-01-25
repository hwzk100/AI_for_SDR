/**
 * Excel 服务
 * 负责生成入排标准和核对报告的Excel文件
 */

import ExcelJS from 'exceljs';
import * as path from 'path';
import * as fs from 'fs';
import {
  EligibilityCriteriaSet,
  SubjectCheckReport,
  CriteriaExportConfig,
  ReportExportConfig,
  CriteriaType,
  CheckResult,
  AppError,
  AppErrorCode,
} from '@shared/types';
import { EXCEL_HEADERS, EXCEL_STYLES, EXCEL_COLUMN_WIDTHS } from '@shared/constants';

export class ExcelService {
  /**
   * 导出入排标准到Excel
   */
  async exportCriteria(criteriaSet: EligibilityCriteriaSet, config: CriteriaExportConfig): Promise<string> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('入排标准');

    // 设置列宽
    worksheet.columns = [
      { header: '编号', key: 'number', width: EXCEL_COLUMN_WIDTHS.criteriaNumber },
      { header: '描述', key: 'description', width: EXCEL_COLUMN_WIDTHS.description },
    ];

    // 应用标题样式
    this.applyHeaderStyle(worksheet);

    // 添加入组标准
    let rowIndex = 2;
    worksheet.addRow(['入组标准', '']);
    worksheet.getRow(rowIndex).font = { bold: true, size: 14 };
    worksheet.mergeCells(rowIndex, 1, rowIndex, 2);
    rowIndex++;

    criteriaSet.inclusionCriteria.forEach(criteria => {
      worksheet.addRow({
        number: criteria.number,
        description: criteria.description,
      });
      rowIndex++;
    });

    // 添加排除标准
    rowIndex++;
    worksheet.addRow(['排除标准', '']);
    worksheet.getRow(rowIndex).font = { bold: true, size: 14 };
    worksheet.mergeCells(rowIndex, 1, rowIndex, 2);
    rowIndex++;

    if (config.includeExclusion !== false) {
      criteriaSet.exclusionCriteria.forEach(criteria => {
        worksheet.addRow({
          number: criteria.number,
          description: criteria.description,
        });
        rowIndex++;
      });
    }

    // 应用单元格样式
    this.applyCellStyle(worksheet, 2, rowIndex - 1);

    // 确保输出目录存在
    const outputDir = path.dirname(config.outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 保存文件
    await workbook.xlsx.writeFile(config.outputPath);
    return config.outputPath;
  }

  /**
   * 导出核对报告到Excel
   */
  async exportReport(report: SubjectCheckReport, config: ReportExportConfig): Promise<string> {
    const workbook = new ExcelJS.Workbook();

    // 创建入组标准结果工作表
    const inclusionSheet = workbook.addWorksheet('入组标准核对');
    this.createCriteriaSheet(inclusionSheet, report.inclusionResults, CriteriaType.INCLUSION);

    // 创建排除标准结果工作表
    const exclusionSheet = workbook.addWorksheet('排除标准核对');
    this.createCriteriaSheet(exclusionSheet, report.exclusionResults, CriteriaType.EXCLUSION);

    // 创建概要工作表
    const summarySheet = workbook.addWorksheet('核对概要');
    this.createSummarySheet(summarySheet, report);

    // 确保输出目录存在
    const outputDir = path.dirname(config.outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 保存文件
    await workbook.xlsx.writeFile(config.outputPath);
    return config.outputPath;
  }

  /**
   * 创建标准核对工作表
   */
  private createCriteriaSheet(
    worksheet: ExcelJS.Worksheet,
    results: any[],
    criteriaType: CriteriaType
  ): void {
    // 设置列
    worksheet.columns = [
      { header: '编号', key: 'number', width: EXCEL_COLUMN_WIDTHS.criteriaNumber },
      { header: '标准描述', key: 'description', width: EXCEL_COLUMN_WIDTHS.description },
      { header: '核对结果', key: 'result', width: EXCEL_COLUMN_WIDTHS.result },
      { header: '详细说明', key: 'details', width: EXCEL_COLUMN_WIDTHS.details },
    ];

    // 应用标题样式
    this.applyHeaderStyle(worksheet);

    // 添加数据行
    let rowIndex = 2;
    results.forEach((result, index) => {
      worksheet.addRow({
        number: index + 1,
        description: result.description,
        result: this.getCheckResultLabel(result.result),
        details: result.details,
      });

      // 根据结果设置行颜色
      const row = worksheet.getRow(rowIndex);
      if (result.result === CheckResult.MEETS) {
        row.eachCell(cell => {
          cell.fill = {
            type: 'pattern' as const,
            pattern: 'solid' as const,
            fgColor: { argb: 'FFD4EDDA' },
          };
        });
      } else if (result.result === CheckResult.DOES_NOT_MEET) {
        row.eachCell(cell => {
          cell.fill = {
            type: 'pattern' as const,
            pattern: 'solid' as const,
            fgColor: { argb: 'FFF8D7DA' },
          };
        });
      } else if (result.result === CheckResult.UNCERTAIN) {
        row.eachCell(cell => {
          cell.fill = {
            type: 'pattern' as const,
            pattern: 'solid' as const,
            fgColor: { argb: 'FFFFFE8D' },
          };
        });
      }

      rowIndex++;
    });

    // 应用单元格样式
    this.applyCellStyle(worksheet, 2, rowIndex - 1);
  }

  /**
   * 创建概要工作表
   */
  private createSummarySheet(worksheet: ExcelJS.Worksheet, report: SubjectCheckReport): void {
    worksheet.columns = [
      { header: '项目', key: 'item', width: 30 },
      { header: '内容', key: 'value', width: 50 },
    ];

    // 应用标题样式
    this.applyHeaderStyle(worksheet);

    let rowIndex = 2;

    // 基本信息
    worksheet.addRow(['受试者标识', report.subjectIdentifier]);
    rowIndex++;
    worksheet.addRow(['核对时间', report.generatedAt.toLocaleString('zh-CN')]);
    rowIndex++;
    worksheet.addRow(['使用文件数', report.subjectFileIds.length]);
    rowIndex++;

    // 入组标准统计
    const inclusionPassed = report.inclusionResults.filter(r => r.result === CheckResult.MEETS).length;
    const inclusionFailed = report.inclusionResults.filter(r => r.result === CheckResult.DOES_NOT_MEET).length;
    const inclusionUncertain = report.inclusionResults.filter(r => r.result === CheckResult.UNCERTAIN).length;

    rowIndex++;
    worksheet.addRow(['入组标准', '']);
    worksheet.getRow(rowIndex).font = { bold: true, size: 12 };
    worksheet.mergeCells(rowIndex, 1, rowIndex, 2);
    rowIndex++;

    worksheet.addRow(['符合', inclusionPassed]);
    rowIndex++;
    worksheet.addRow(['不符合', inclusionFailed]);
    rowIndex++;
    worksheet.addRow(['不确定', inclusionUncertain]);
    rowIndex++;
    worksheet.addRow(['总计', report.inclusionResults.length]);
    rowIndex++;

    // 排除标准统计
    const exclusionPassed = report.exclusionResults.filter(r => r.result === CheckResult.DOES_NOT_MEET).length;
    const exclusionTriggered = report.exclusionResults.filter(r => r.result === CheckResult.MEETS).length;
    const exclusionUncertain = report.exclusionResults.filter(r => r.result === CheckResult.UNCERTAIN).length;

    rowIndex++;
    worksheet.addRow(['排除标准', '']);
    worksheet.getRow(rowIndex).font = { bold: true, size: 12 };
    worksheet.mergeCells(rowIndex, 1, rowIndex, 2);
    rowIndex++;

    worksheet.addRow(['未触发', exclusionPassed]);
    rowIndex++;
    worksheet.addRow(['已触发', exclusionTriggered]);
    rowIndex++;
    worksheet.addRow(['不确定', exclusionUncertain]);
    rowIndex++;
    worksheet.addRow(['总计', report.exclusionResults.length]);
    rowIndex++;

    // 总体结论
    rowIndex++;
    worksheet.addRow(['总体结论', report.overallConclusion]);
    rowIndex++;
    worksheet.addRow(['是否符合入组条件', report.isEligible ? '是' : '否']);
    rowIndex++;

    // 应用样式
    this.applyCellStyle(worksheet, 2, rowIndex - 1);
  }

  /**
   * 应用标题行样式
   */
  private applyHeaderStyle(worksheet: ExcelJS.Worksheet): void {
    const headerRow = worksheet.getRow(1);
    headerRow.eachCell(cell => {
      cell.font = EXCEL_STYLES.header.font;
      cell.fill = EXCEL_STYLES.header.fill;
      cell.alignment = EXCEL_STYLES.header.alignment;
      cell.border = EXCEL_STYLES.header.border;
    });
  }

  /**
   * 应用数据单元格样式
   */
  private applyCellStyle(worksheet: ExcelJS.Worksheet, startRow: number, endRow: number): void {
    for (let i = startRow; i <= endRow; i++) {
      const row = worksheet.getRow(i);
      row.eachCell(cell => {
        cell.alignment = EXCEL_STYLES.cell.alignment;
        cell.border = EXCEL_STYLES.cell.border;
      });
    }
  }

  /**
   * 获取核对结果标签
   */
  private getCheckResultLabel(result: CheckResult): string {
    switch (result) {
      case CheckResult.MEETS:
        return '符合';
      case CheckResult.DOES_NOT_MEET:
        return '不符合';
      case CheckResult.UNCERTAIN:
        return '不确定';
      case CheckResult.NOT_CHECKED:
        return '未检查';
      default:
        return '未知';
    }
  }

  /**
   * 生成默认输出文件名
   */
  generateCriteriaFilename(criteriaSet: EligibilityCriteriaSet): string {
    const date = new Date().toISOString().slice(0, 10);
    return `入排标准_${date}.xlsx`;
  }

  /**
   * 生成报告文件名
   */
  generateReportFilename(report: SubjectCheckReport): string {
    const date = new Date().toISOString().slice(0, 10);
    const safeName = report.subjectIdentifier.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_');
    return `核对报告_${safeName}_${date}.xlsx`;
  }

  /**
   * 确保输出目录存在
   */
  ensureOutputDir(outputDir: string): void {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  }
}
