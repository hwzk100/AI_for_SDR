/**
 * IPC 通信 Hook
 * 提供类型安全的 IPC 调用
 */

import { useState, useCallback } from 'react';
import { StorageZone, FileInfo, EligibilityCriteriaSet, SubjectCheckReport } from '@shared/types';

// 检查是否在 Electron 环境中
const isElectron = () => {
  return typeof window !== 'undefined' && window.electronAPI;
};

// 获取 electronAPI
const getAPI = () => {
  if (!isElectron()) {
    throw new Error('不在 Electron 环境中');
  }
  return window.electronAPI;
};

/**
 * 文件操作 Hook
 */
export function useFileOperations() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadFiles = useCallback(async (filePaths: string[], zone: StorageZone) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.uploadFiles(filePaths, zone);
      if (!result.success) {
        throw new Error(result.error || '上传失败');
      }
      // 确保返回的是数组
      const data = result.data as FileInfo[] | undefined;
      if (!Array.isArray(data)) {
        console.error('uploadFiles 返回的不是数组:', data);
        return [];
      }
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const getFiles = useCallback(async (zone: StorageZone) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.getFiles(zone);
      if (!result.success) {
        throw new Error(result.error || '获取文件列表失败');
      }
      // 确保返回的是数组
      const data = result.data as FileInfo[] | undefined;
      if (!Array.isArray(data)) {
        console.error('getFiles 返回的不是数组:', data);
        return [];
      }
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteFile = useCallback(async (fileId: string) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.deleteFile(fileId);
      if (!result.success) {
        throw new Error(result.error || '删除失败');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const extractText = useCallback(async (fileIds: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.extractText(fileIds);
      if (!result.success) {
        throw new Error(result.error || '提取文本失败');
      }
      return result.data;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const exportText = useCallback(async (fileId: string) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.exportText(fileId);
      if (!result.success) {
        throw new Error(result.error || '导出文本失败');
      }
      return result.data as string;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearZone = useCallback(async (zone: StorageZone) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.clearStorageZone(zone);
      if (!result.success) {
        throw new Error(result.error || '清空存储区失败');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    uploadFiles,
    getFiles,
    deleteFile,
    extractText,
    exportText,
    clearZone,
  };
}

/**
 * AI 操作 Hook
 */
export function useAIOperations() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extractCriteria = useCallback(async (fileIds: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.extractCriteria(fileIds);
      if (!result.success) {
        throw new Error(result.error || '提取入排标准失败');
      }
      return result.data as EligibilityCriteriaSet;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const checkEligibility = useCallback(async (criteriaSetId: string, subjectFileIds: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.checkEligibility(criteriaSetId, subjectFileIds);
      if (!result.success) {
        throw new Error(result.error || '核对入排标准失败');
      }
      return result.data as SubjectCheckReport;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const sendChatMessage = useCallback(async (message: string) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.sendChatMessage(message);
      if (!result.success) {
        throw new Error(result.error || '发送消息失败');
      }
      return result.data as string;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    extractCriteria,
    checkEligibility,
    sendChatMessage,
  };
}

/**
 * Excel 操作 Hook
 */
export function useExcelOperations() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportCriteria = useCallback(async (criteriaSet: EligibilityCriteriaSet) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.exportCriteria(criteriaSet);
      if (!result.success) {
        throw new Error(result.error || '导出失败');
      }
      return result.data as string;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const exportReport = useCallback(async (report: SubjectCheckReport) => {
    setLoading(true);
    setError(null);
    try {
      const api = getAPI();
      const result = await api.exportReport(report);
      if (!result.success) {
        throw new Error(result.error || '导出失败');
      }
      return result.data as string;
    } catch (err) {
      const message = err instanceof Error ? err.message : '未知错误';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    exportCriteria,
    exportReport,
  };
}

/**
 * 对话框 Hook
 */
export function useDialog() {
  const selectFiles = useCallback(async () => {
    try {
      const api = getAPI();
      const result = await api.selectFiles();
      if (result.canceled) {
        return null;
      }
      return result.filePaths;
    } catch (err) {
      console.error('选择文件失败:', err);
      return null;
    }
  }, []);

  const saveFile = useCallback(async (defaultName: string, filters: any[]) => {
    try {
      const api = getAPI();
      const result = await api.saveFile(defaultName, filters);
      if (result.canceled || !result.filePath) {
        return null;
      }
      return result.filePath;
    } catch (err) {
      console.error('保存文件失败:', err);
      return null;
    }
  }, []);

  const getAppVersion = useCallback(async () => {
    try {
      const api = getAPI();
      return await api.getAppVersion();
    } catch (err) {
      console.error('获取版本失败:', err);
      return null;
    }
  }, []);

  return {
    selectFiles,
    saveFile,
    getAppVersion,
  };
}
