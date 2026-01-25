/**
 * 全局状态管理 Store
 * 使用 Zustand
 */

import { create } from 'zustand';
import { FileInfo, StorageZone, EligibilityCriteriaSet, SubjectCheckReport, ChatMessage, ChatMessageType } from '@shared/types';

interface AppStore {
  // 存储区A - 方案文件
  protocolFiles: FileInfo[];
  setProtocolFiles: (files: FileInfo[]) => void;
  addProtocolFile: (file: FileInfo) => void;
  removeProtocolFile: (fileId: string) => void;

  // 存储区B - 受试者文件
  subjectFiles: FileInfo[];
  setSubjectFiles: (files: FileInfo[]) => void;
  addSubjectFile: (file: FileInfo) => void;
  removeSubjectFile: (fileId: string) => void;

  // 当前入排标准
  currentCriteriaSet: EligibilityCriteriaSet | null;
  setCurrentCriteriaSet: (criteria: EligibilityCriteriaSet | null) => void;

  // 当前核对报告
  currentReport: SubjectCheckReport | null;
  setCurrentReport: (report: SubjectCheckReport | null) => void;

  // 聊天消息
  chatMessages: ChatMessage[];
  addChatMessage: (message: ChatMessage) => void;
  clearChatMessages: () => void;

  // 处理状态
  isProcessing: boolean;
  setIsProcessing: (processing: boolean) => void;

  // 配置
  apiKey: string;
  setApiKey: (key: string) => void;

  // 重置
  reset: () => void;
}

export const useStore = create<AppStore>((set) => ({
  // 初始状态
  protocolFiles: [],
  subjectFiles: [],
  currentCriteriaSet: null,
  currentReport: null,
  chatMessages: [],
  isProcessing: false,
  apiKey: '',

  // 存储区A 操作
  setProtocolFiles: (files) => set({ protocolFiles: files }),
  addProtocolFile: (file) => set((state) => ({
    protocolFiles: [...state.protocolFiles, file],
  })),
  removeProtocolFile: (fileId) => set((state) => ({
    protocolFiles: state.protocolFiles.filter(f => f.id !== fileId),
  })),

  // 存储区B 操作
  setSubjectFiles: (files) => set({ subjectFiles: files }),
  addSubjectFile: (file) => set((state) => ({
    subjectFiles: [...state.subjectFiles, file],
  })),
  removeSubjectFile: (fileId) => set((state) => ({
    subjectFiles: state.subjectFiles.filter(f => f.id !== fileId),
  })),

  // 入排标准操作
  setCurrentCriteriaSet: (criteria) => set({ currentCriteriaSet: criteria }),

  // 核对报告操作
  setCurrentReport: (report) => set({ currentReport: report }),

  // 聊天消息操作
  addChatMessage: (message) => set((state) => ({
    chatMessages: [...state.chatMessages, message],
  })),
  clearChatMessages: () => set({ chatMessages: [] }),

  // 处理状态
  setIsProcessing: (processing) => set({ isProcessing: processing }),

  // 配置
  setApiKey: (key) => set({ apiKey: key }),

  // 重置所有状态
  reset: () => set({
    protocolFiles: [],
    subjectFiles: [],
    currentCriteriaSet: null,
    currentReport: null,
    chatMessages: [],
    isProcessing: false,
  }),
}));
