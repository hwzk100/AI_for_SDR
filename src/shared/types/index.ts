// ============================================
// 核心类型定义
// ============================================

/** 存储区类型 */
export enum StorageZone {
  /** 存储区A - 临床试验方案文件 */
  PROTOCOL = 'protocol',
  /** 存储区B - 受试者文件 */
  SUBJECT = 'subject',
}

/** 文件类型 */
export enum FileType {
  /** PDF文档 */
  PDF = 'pdf',
  /** 图片文件 (用于OCR) */
  IMAGE = 'image',
  /** 压缩包 */
  ARCHIVE = 'archive',
  /** 文本文件 */
  TEXT = 'text',
  /** 未知类型 */
  UNKNOWN = 'unknown',
}

/** 支持的图片格式 */
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.tiff', '.webp'] as const;
/** 支持的PDF格式 */
export const PDF_EXTENSIONS = ['.pdf'] as const;
/** 支持的压缩包格式 */
export const ARCHIVE_EXTENSIONS = ['.zip', '.rar', '.7z'] as const;

/** 文件信息 */
export interface FileInfo {
  /** 唯一标识 */
  id: string;
  /** 原始文件名 */
  name: string;
  /** 文件路径 */
  path: string;
  /** 文件类型 */
  fileType: FileType;
  /** 文件大小 (字节) */
  size: number;
  /** 上传时间 */
  uploadTime: Date;
  /** 所属存储区 */
  zone: StorageZone;
  /** 处理状态 */
  status: FileStatus;
  /** 提取的文本内容 */
  extractedText?: string;
  /** OCR结果 (如果是图片) */
  ocrResult?: string;
}

/** 文件处理状态 */
export enum FileStatus {
  /** 等待处理 */
  PENDING = 'pending',
  /** 处理中 */
  PROCESSING = 'processing',
  /** 处理完成 */
  COMPLETED = 'completed',
  /** 处理失败 */
  FAILED = 'failed',
}

// ============================================
// 入排标准相关类型
// ============================================

/** 入排标准条目 */
export interface EligibilityCriteria {
  /** 唯一标识 */
  id: string;
  /** 类型: 入组标准 或 排除标准 */
  type: CriteriaType;
  /** 标准编号 */
  number: string;
  /** 标准描述 */
  description: string;
  /** 关键词 (用于AI匹配) */
  keywords?: string[];
  /** 从方案文件中提取的原始文本 */
  sourceText?: string;
}

/** 入排标准类型 */
export enum CriteriaType {
  /** 入组标准 */
  INCLUSION = 'inclusion',
  /** 排除标准 */
  EXCLUSION = 'exclusion',
}

/** 完整的入排标准集合 */
export interface EligibilityCriteriaSet {
  /** 条件集合ID */
  id: string;
  /** 来源方案文件ID */
  sourceFileId: string;
  /** 入组标准列表 */
  inclusionCriteria: EligibilityCriteria[];
  /** 排除标准列表 */
  exclusionCriteria: EligibilityCriteria[];
  /** 提取时间 */
  extractedAt: Date;
  /** AI处理的原始响应 */
  rawResponse?: string;
}

// ============================================
// 核对结果相关类型
// ============================================

/** 单个标准的核对结果 */
export interface CriteriaCheckResult {
  /** 条目ID */
  criteriaId: string;
  /** 条目类型 */
  type: CriteriaType;
  /** 条目描述 */
  description: string;
  /** 核对结果: 符合/不符合/不确定 */
  result: CheckResult;
  /** 详细说明 */
  details: string;
  /** 依据的受试者文件ID */
  subjectFileIds: string[];
  /** AI分析的原始文本 */
  rawAnalysis?: string;
}

/** 核对结果状态 */
export enum CheckResult {
  /** 符合标准 */
  MEETS = 'meets',
  /** 不符合标准 */
  DOES_NOT_MEET = 'does_not_meet',
  /** 无法确定/信息不足 */
  UNCERTAIN = 'uncertain',
  /** 未检查 */
  NOT_CHECKED = 'not_checked',
}

/** 受试者核对报告 */
export interface SubjectCheckReport {
  /** 报告ID */
  id: string;
  /** 受试者标识 (姓名或编号) */
  subjectIdentifier: string;
  /** 使用的入排标准集合ID */
  criteriaSetId: string;
  /** 受试者文件ID列表 */
  subjectFileIds: string[];
  /** 入组标准核对结果 */
  inclusionResults: CriteriaCheckResult[];
  /** 排除标准核对结果 */
  exclusionResults: CriteriaCheckResult[];
  /** 总体结论 */
  overallConclusion: string;
  /** 生成时间 */
  generatedAt: Date;
  /** 是否符合入组条件 */
  isEligible: boolean;
}

// ============================================
// IPC 通信相关类型
// ============================================

/** IPC 通道名称 */
export enum IPCTChannel {
  // 文件操作
  UPLOAD_FILES = 'file:upload',
  DELETE_FILE = 'file:delete',
  GET_FILES = 'file:get',
  EXTRACT_TEXT = 'file:extract',
  EXPORT_TEXT = 'file:export-text',

  // AI 操作
  EXTRACT_CRITERIA = 'ai:extract-criteria',
  CHECK_ELIGIBILITY = 'ai:check-eligibility',
  SEND_CHAT_MESSAGE = 'ai:chat',

  // Excel 操作
  EXPORT_CRITERIA = 'excel:export-criteria',
  EXPORT_REPORT = 'excel:export-report',

  // 存储区操作
  GET_STORAGE_ZONE = 'storage:get',
  CLEAR_STORAGE_ZONE = 'storage:clear',

  // 系统操作
  GET_APP_VERSION = 'app:version',
  OPEN_EXTERNAL = 'app:open-external',
}

/** IPC 请求基础类型 */
export interface IPCRequest<T = any> {
  id: string;
  channel: IPCTChannel;
  payload?: T;
}

/** IPC 响应基础类型 */
export interface IPCResponse<T = any> {
  id: string;
  success: boolean;
  data?: T;
  error?: string;
}

// ============================================
// Excel 导出相关类型
// ============================================

/** 入排标准 Excel 导出配置 */
export interface CriteriaExportConfig {
  /** 输出文件路径 */
  outputPath: string;
  /** 是否包含排除标准 */
  includeExclusion: boolean;
  /** 是否包含原始文本 */
  includeSourceText: boolean;
}

/** 核对报告 Excel 导出配置 */
export interface ReportExportConfig {
  /** 输出文件路径 */
  outputPath: string;
  /** 报告数据 */
  report: SubjectCheckReport;
}

// ============================================
// 聊天界面相关类型
// ============================================

/** 聊天消息类型 */
export enum ChatMessageType {
  /** 用户消息 */
  USER = 'user',
  /** AI回复 */
  ASSISTANT = 'assistant',
  /** 系统通知 */
  SYSTEM = 'system',
}

/** 聊天消息 */
export interface ChatMessage {
  id: string;
  type: ChatMessageType;
  content: string;
  timestamp: Date;
  /** 是否包含Markdown */
  isMarkdown?: boolean;
  /** 关联的任务ID (如果有) */
  relatedTaskId?: string;
}

// ============================================
// AI 服务配置类型
// ============================================

/** GLM-4 API 配置 */
export interface GLMConfig {
  /** API密钥 */
  apiKey: string;
  /** 模型名称 */
  model: string;
  /** API基础URL */
  baseURL?: string;
  /** 最大重试次数 */
  maxRetries?: number;
  /** 超时时间 (毫秒) */
  timeout?: number;
}

/** 默认GLM配置 */
export const DEFAULT_GLM_CONFIG: GLMConfig = {
  apiKey: '07b90939b67f4170bc77dc79038bff91.DAZoHzF7duEhH3NM',
  model: 'glm-4',
  baseURL: 'https://open.bigmodel.cn/api/paas/v4/',
  maxRetries: 3,
  timeout: 60000,
};

// ============================================
// 应用状态类型
// ============================================

/** 应用全局状态 */
export interface AppState {
  /** 存储区A的文件 */
  protocolFiles: FileInfo[];
  /** 存储区B的文件 */
  subjectFiles: FileInfo[];
  /** 当前入排标准集合 */
  currentCriteriaSet: EligibilityCriteriaSet | null;
  /** 当前核对报告 */
  currentReport: SubjectCheckReport | null;
  /** 聊天消息历史 */
  chatMessages: ChatMessage[];
  /** AI处理状态 */
  isProcessing: boolean;
  /** 配置 */
  config: {
    glm: GLMConfig;
    outputDirectory: string;
  };
}

// ============================================
// 错误类型
// ============================================

/** 应用错误类型 */
export enum AppErrorCode {
  /** 文件处理错误 */
  FILE_ERROR = 'FILE_ERROR',
  /** OCR处理错误 */
  OCR_ERROR = 'OCR_ERROR',
  /** PDF解析错误 */
  PDF_ERROR = 'PDF_ERROR',
  /** AI API错误 */
  AI_ERROR = 'AI_ERROR',
  /** Excel生成错误 */
  EXCEL_ERROR = 'EXCEL_ERROR',
  /** 验证错误 */
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  /** 网络错误 */
  NETWORK_ERROR = 'NETWORK_ERROR',
}

/** 应用错误 */
export class AppError extends Error {
  constructor(
    public code: AppErrorCode,
    message: string,
    public details?: any
  ) {
    super(message);
    this.name = 'AppError';
  }
}
