import { StorageZone, FileType } from '../types';

// ============================================
// 文件类型常量
// ============================================

/** 支持的文件MIME类型映射 */
export const MIME_TYPE_MAP: Record<string, FileType> = {
  'application/pdf': FileType.PDF,
  'image/png': FileType.IMAGE,
  'image/jpeg': FileType.IMAGE,
  'image/jpg': FileType.IMAGE,
  'image/gif': FileType.IMAGE,
  'image/bmp': FileType.IMAGE,
  'image/tiff': FileType.IMAGE,
  'image/webp': FileType.IMAGE,
  'application/zip': FileType.ARCHIVE,
  'application/x-zip-compressed': FileType.ARCHIVE,
  'application/x-rar-compressed': FileType.ARCHIVE,
  'application/x-7z-compressed': FileType.ARCHIVE,
};

/** 文件扩展名映射 */
export const EXTENSION_MAP: Record<string, FileType> = {
  '.pdf': FileType.PDF,
  '.png': FileType.IMAGE,
  '.jpg': FileType.IMAGE,
  '.jpeg': FileType.IMAGE,
  '.gif': FileType.IMAGE,
  '.bmp': FileType.IMAGE,
  '.tiff': FileType.IMAGE,
  '.webp': FileType.IMAGE,
  '.zip': FileType.ARCHIVE,
  '.rar': FileType.ARCHIVE,
  '.7z': FileType.ARCHIVE,
  '.txt': FileType.TEXT,
};

// ============================================
// 存储区配置
// ============================================

/** 存储区配置 */
export const STORAGE_ZONE_CONFIG = {
  [StorageZone.PROTOCOL]: {
    name: '存储区A',
    description: '临床试验方案文件及扫描件',
    allowedTypes: [FileType.PDF, FileType.IMAGE, FileType.ARCHIVE],
    maxFiles: 100,
  },
  [StorageZone.SUBJECT]: {
    name: '存储区B',
    description: '受试者文件 (病历、检查报告等)',
    allowedTypes: [FileType.PDF, FileType.IMAGE, FileType.ARCHIVE, FileType.TEXT],
    maxFiles: 500,
  },
};

// ============================================
// AI Prompt 模板
// ============================================

/** 入排标准提取Prompt */
export const EXTRACT_CRITERIA_PROMPT = `你是一个专业的临床试验研究助理。请仔细阅读以下临床试验方案文件内容，提取所有入排标准。

**要求:**
1. 识别并提取所有"入组标准"(Inclusion Criteria)
2. 识别并提取所有"排除标准"(Exclusion Criteria)
3. 对每条标准进行编号
4. 保持标准描述的准确性和完整性

**输出格式(JSON):**
\`\`\`json
{
  "inclusionCriteria": [
    {
      "number": "1",
      "description": "标准描述",
      "keywords": ["关键词1", "关键词2"]
    }
  ],
  "exclusionCriteria": [
    {
      "number": "1",
      "description": "标准描述",
      "keywords": ["关键词1", "关键词2"]
    }
  ]
}
\`\`\`

**方案内容:**
{content}

请严格按照JSON格式输出,不要包含其他说明文字。`;

/** 入排标准核对Prompt */
export const CHECK_ELIGIBILITY_PROMPT = `你是一个专业的临床试验研究助理。请根据以下入排标准，核对受试者是否符合入组条件。

**入组标准:**
{inclusionCriteria}

**排除标准:**
{exclusionCriteria}

**受试者资料:**
{subjectData}

**要求:**
1. 逐条核对每个入组标准，判断受试者是否符合
2. 逐条核对每个排除标准，判断受试者是否触发排除条件
3. 对每条标准给出明确的判断结果: "符合"、"不符合" 或 "不确定"
4. 提供详细的判断依据，引用受试者资料中的具体内容
5. 给出最终结论: 受试者是否符合入组条件

**输出格式(JSON):**
\`\`\`json
{
  "inclusionResults": [
    {
      "criteriaNumber": "1",
      "description": "标准描述",
      "result": "meets|does_not_meet|uncertain",
      "details": "详细说明，包括依据的受试者资料",
      "evidence": ["引用的具体内容"]
    }
  ],
  "exclusionResults": [
    {
      "criteriaNumber": "1",
      "description": "标准描述",
      "result": "meets|does_not_meet|uncertain",
      "details": "详细说明",
      "evidence": ["引用的具体内容"]
    }
  ],
  "overallConclusion": "总体结论说明",
  "isEligible": true
}
\`\`\`

请严格按照JSON格式输出。`;

/** 提取受试者信息 Prompt */
export const EXTRACT_SUBJECT_INFO_PROMPT = `你是一个专业的临床试验研究助理。请从以下文档中提取受试者的相关信息。

**文档内容:**
{content}

**要求:**
1. 提取受试者的基本信息，如：年龄、性别、诊断、疾病史、用药史等
2. 提取与临床试验入排标准相关的所有关键信息
3. 保留所有重要的数值、日期、检测结果等
4. 以结构化的方式组织信息
5. 如果文档中没有某些信息，标注为"未提及"

**输出格式:**
请以清晰的结构化文本格式输出，包含以下部分：

【基本信息】
- 性别:
- 年龄:
- 诊断:

【病史信息】
- 既往病史:
- 用药史:
- 过敏史:

【检查结果】
(列出所有相关的检查结果和数值)

【其他相关信息】
(任何其他可能影响入排标准判断的信息)

请只输出提取的信息，不要添加任何解释或说明。`;

// ============================================
// Excel 模板配置
// ============================================

/** Excel 表头配置 */
export const EXCEL_HEADERS = {
  criteria: {
    inclusion: '入组标准',
    exclusion: '排除标准',
  },
  report: {
    criteriaType: '标准类型',
    criteriaNumber: '编号',
    description: '标准描述',
    result: '核对结果',
    details: '详细说明',
    evidence: '依据',
  },
};

/** Excel 样式配置 */
export const EXCEL_STYLES = {
  header: {
    font: { bold: true, size: 12, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF4472C4' } },
    alignment: { vertical: 'middle' as const, horizontal: 'center' as const },
    border: {
      top: { style: 'thin' as const },
      left: { style: 'thin' as const },
      bottom: { style: 'thin' as const },
      right: { style: 'thin' as const },
    },
  },
  cell: {
    alignment: { vertical: 'top' as const, horizontal: 'left' as const, wrapText: true },
    border: {
      top: { style: 'thin' as const },
      left: { style: 'thin' as const },
      bottom: { style: 'thin' as const },
      right: { style: 'thin' as const },
    },
  },
  title: {
    font: { bold: true, size: 16, color: { argb: 'FF000000' } },
    alignment: { vertical: 'middle' as const, horizontal: 'center' as const },
  },
};

/** Excel 列宽配置 */
export const EXCEL_COLUMN_WIDTHS = {
  criteriaNumber: 8,
  description: 60,
  result: 15,
  details: 50,
  evidence: 40,
};

// ============================================
// 应用配置
// ============================================

/** 应用元信息 */
export const APP_INFO = {
  name: 'CRA AI Assistant',
  version: '1.0.0',
  description: '临床试验入排标准核对助手',
  author: 'Clinical Research Team',
};

/** 默认输出目录 */
export const DEFAULT_OUTPUT_DIR = 'output';

/** 文件大小限制 (字节) */
export const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

/** OCR 识别语言 */
export const OCR_LANGUAGES = {
  chi_sim: '简体中文',
  eng: 'English',
  chi_tra: '繁体中文',
};

/** 默认OCR语言 */
export const DEFAULT_OCR_LANG = 'chi_sim+eng';

// ============================================
// 错误消息
// ============================================

export const ERROR_MESSAGES = {
  [FileType.PDF]: 'PDF文件解析失败',
  [FileType.IMAGE]: '图片OCR识别失败',
  [FileType.ARCHIVE]: '压缩包解压失败',
  fileTooLarge: '文件大小超过限制 (最大50MB)',
  invalidFileType: '不支持的文件类型',
  noCriteriaFound: '未找到入排标准',
  aiServiceError: 'AI服务调用失败',
  excelExportError: 'Excel导出失败',
} as const;

// ============================================
// UI 常量
// ============================================

/** 颜色主题 */
export const COLORS = {
  primary: '#0ea5e9',
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#3b82f6',
} as const;

/** 存储区颜色 */
export const ZONE_COLORS = {
  [StorageZone.PROTOCOL]: '#0ea5e9', // 蓝色
  [StorageZone.SUBJECT]: '#8b5cf6', // 紫色
} as const;
