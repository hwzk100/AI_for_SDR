/**
 * 存储区组件
 * 用于显示和管理存储区A/B的文件
 */

import React, { useState } from 'react';
import { StorageZone as ZoneType, FileInfo, EligibilityCriteriaSet, SubjectCheckReport } from '@shared/types';
import { useFileOperations, useExcelOperations } from '../../hooks/useIPC';
import { STORAGE_ZONE_CONFIG, ZONE_COLORS } from '@shared/constants';

interface StorageZoneProps {
  zone: ZoneType;
  files: FileInfo[];
  onFilesChange: (files: FileInfo[]) => void;
  criteriaSet?: EligibilityCriteriaSet | null;
  report?: SubjectCheckReport | null;
  onExtractCriteria?: (fileIds: string[]) => Promise<EligibilityCriteriaSet>;
  onCheckEligibility?: (criteriaSetId: string, fileIds: string[]) => Promise<SubjectCheckReport>;
  isProcessing?: boolean;
}

export function StorageZone({
  zone,
  files,
  onFilesChange,
  criteriaSet,
  report,
  onExtractCriteria,
  onCheckEligibility,
  isProcessing = false,
}: StorageZoneProps) {
  const { uploadFiles, deleteFile, extractText, exportText, clearZone, getFiles } = useFileOperations();
  const { exportCriteria, exportReport } = useExcelOperations();
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());

  const config = STORAGE_ZONE_CONFIG[zone];
  const zoneColor = ZONE_COLORS[zone];

  const handleSelectFiles = async () => {
    if (!window.electronAPI) return;

    const result = await window.electronAPI.selectFiles();
    console.log('selectFiles result:', result);

    // result 是 { canceled: boolean, filePaths: string[] }
    if (result && !result.canceled && result.filePaths && result.filePaths.length > 0) {
      try {
        const uploadedFiles = await uploadFiles(result.filePaths, zone);
        console.log('uploadedFiles:', uploadedFiles);

        // 确保是数组
        if (Array.isArray(uploadedFiles) && uploadedFiles.length > 0) {
          onFilesChange([...files, ...uploadedFiles]);
        } else {
          console.warn('uploadedFiles 不是数组或为空:', uploadedFiles);
        }
      } catch (error) {
        console.error('上传文件错误:', error);
        alert(`上传文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
      }
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    try {
      await deleteFile(fileId);
      onFilesChange(files.filter(f => f.id !== fileId));
      setSelectedFiles(new Set([...selectedFiles].filter(id => id !== fileId)));
    } catch (error) {
      alert(`删除文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const handleClearZone = async () => {
    if (confirm(`确定要清空${config.name}吗？`)) {
      try {
        await clearZone(zone);
        onFilesChange([]);
        setSelectedFiles(new Set());
      } catch (error) {
        alert(`清空失败: ${error instanceof Error ? error.message : '未知错误'}`);
      }
    }
  };

  const handleExtractText = async () => {
    console.log('handleExtractText called, selectedFiles:', Array.from(selectedFiles));

    if (selectedFiles.size === 0) {
      alert('请先选择文件');
      return;
    }

    try {
      const fileIds = Array.from(selectedFiles);
      console.log('开始提取文本，文件ID:', fileIds);

      await extractText(fileIds);
      console.log('文本提取完成');

      alert('文本提取完成');
      // 刷新文件列表以获取更新状态
      const updatedFiles = await getFiles(zone);
      console.log('更新后的文件列表:', updatedFiles);

      if (Array.isArray(updatedFiles)) {
        onFilesChange(updatedFiles);
      }
    } catch (error) {
      console.error('提取文本失败:', error);
      alert(`提取文本失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const handleExtractCriteria = async () => {
    if (!onExtractCriteria) return;
    const fileIds = files.filter(f => f.status === 'completed').map(f => f.id);
    if (fileIds.length === 0) {
      alert('请先提取文件文本内容');
      return;
    }
    try {
      await onExtractCriteria(fileIds);
      alert('入排标准提取完成');
    } catch (error) {
      alert(`提取入排标准失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const handleCheckEligibility = async () => {
    if (!onCheckEligibility || !criteriaSet) {
      alert('请先提取入排标准');
      return;
    }
    const fileIds = files.filter(f => f.status === 'completed').map(f => f.id);
    if (fileIds.length === 0) {
      alert('请先提取受试者文件内容');
      return;
    }
    try {
      await onCheckEligibility(criteriaSet.id, fileIds);
      alert('核对完成');
    } catch (error) {
      alert(`核对失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const handleExportCriteria = async () => {
    if (!criteriaSet) {
      alert('没有可导出的入排标准');
      return;
    }
    try {
      await exportCriteria(criteriaSet);
    } catch (error) {
      alert(`导出失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const handleExportReport = async () => {
    if (!report) {
      alert('没有可导出的报告');
      return;
    }
    try {
      await exportReport(report);
    } catch (error) {
      alert(`导出失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const toggleFileSelection = (fileId: string) => {
    const newSelected = new Set(selectedFiles);
    if (newSelected.has(fileId)) {
      newSelected.delete(fileId);
    } else {
      newSelected.add(fileId);
    }
    setSelectedFiles(newSelected);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <span className="text-green-500">✓</span>;
      case 'processing':
        return <span className="text-blue-500 animate-pulse">⋯</span>;
      case 'failed':
        return <span className="text-red-500">✗</span>;
      default:
        return <span className="text-gray-400">○</span>;
    }
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* 标题栏 */}
      <div className="px-4 py-3 border-b border-gray-200" style={{ backgroundColor: `${zoneColor}10` }}>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold" style={{ color: zoneColor }}>
            {config.name}
          </h2>
          <span className="text-sm text-gray-500">{files.length} 个文件</span>
        </div>
        <p className="text-sm text-gray-600">{config.description}</p>
      </div>

      {/* 操作按钮 */}
      <div className="px-4 py-2 border-b border-gray-200 flex flex-wrap gap-2">
        <button
          onClick={handleSelectFiles}
          className="px-3 py-1.5 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
          disabled={isProcessing}
        >
          添加文件
        </button>
        {selectedFiles.size > 0 && (
          <>
            <button
              onClick={handleExtractText}
              className="px-3 py-1.5 text-sm bg-gray-500 text-white rounded hover:bg-gray-600 disabled:opacity-50"
              disabled={isProcessing}
            >
              提取文本
            </button>
            <button
              onClick={() => {
                selectedFiles.forEach(id => handleDeleteFile(id));
                setSelectedFiles(new Set());
              }}
              className="px-3 py-1.5 text-sm bg-red-500 text-white rounded hover:bg-red-600 disabled:opacity-50"
              disabled={isProcessing}
            >
              删除选中
            </button>
          </>
        )}
        {files.length > 0 && (
          <button
            onClick={handleClearZone}
            className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50 disabled:opacity-50"
            disabled={isProcessing}
          >
            清空
          </button>
        )}
      </div>

      {/* 存储区A特定操作 */}
      {zone === ZoneType.PROTOCOL && onExtractCriteria && (
        <div className="px-4 py-2 border-b border-gray-200">
          <button
            onClick={handleExtractCriteria}
            className="px-4 py-2 text-sm bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
            disabled={isProcessing || files.filter(f => f.status === 'completed').length === 0}
          >
            {isProcessing ? '处理中...' : '提取入排标准'}
          </button>
          {criteriaSet && (
            <button
              onClick={handleExportCriteria}
              className="ml-2 px-4 py-2 text-sm border border-green-500 text-green-600 rounded hover:bg-green-50 disabled:opacity-50"
              disabled={isProcessing}
            >
              导出Excel
            </button>
          )}
        </div>
      )}

      {/* 存储区B特定操作 */}
      {zone === ZoneType.SUBJECT && onCheckEligibility && (
        <div className="px-4 py-2 border-b border-gray-200">
          <button
            onClick={handleCheckEligibility}
            className="px-4 py-2 text-sm bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
            disabled={isProcessing || !criteriaSet}
          >
            {isProcessing ? '核对中...' : '核对入排标准'}
          </button>
          {report && (
            <button
              onClick={handleExportReport}
              className="ml-2 px-4 py-2 text-sm border border-green-500 text-green-600 rounded hover:bg-green-50 disabled:opacity-50"
              disabled={isProcessing}
            >
              导出报告
            </button>
          )}
        </div>
      )}

      {/* 文件列表 */}
      <div className="flex-1 overflow-y-auto p-4">
        {files.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p>暂无文件</p>
            <p className="text-sm mt-2">点击"添加文件"开始</p>
          </div>
        ) : (
          <div className="space-y-2">
            {files.map(file => (
              <div
                key={file.id}
                className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                  selectedFiles.has(file.id)
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => toggleFileSelection(file.id)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedFiles.has(file.id)}
                      onChange={() => toggleFileSelection(file.id)}
                      className="mt-1"
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-800 truncate">{file.name}</p>
                      <p className="text-sm text-gray-500">
                        {(file.size / 1024).toFixed(1)} KB · {file.fileType}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {getStatusIcon(file.status)}
                    {/* 导出文本按钮 - 仅在文本提取完成后显示 */}
                    {(file.extractedText || file.ocrResult) && (
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await exportText(file.id);
                            alert('文本导出成功');
                          } catch (error) {
                            alert(`导出失败: ${error instanceof Error ? error.message : '未知错误'}`);
                          }
                        }}
                        className="p-1 text-gray-400 hover:text-green-500"
                        title="导出文本"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteFile(file.id);
                      }}
                      className="p-1 text-gray-400 hover:text-red-500"
                      title="删除文件"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
