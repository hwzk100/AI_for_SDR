/**
 * GLM-4 AI 服务
 * 负责与智谱AI API交互，实现入排标准提取和核对功能
 */

import { GLMConfig, EligibilityCriteria, EligibilityCriteriaSet, CriteriaCheckResult, CheckResult, AppError, AppErrorCode, CriteriaType } from '@shared/types';
import { EXTRACT_CRITERIA_PROMPT, CHECK_ELIGIBILITY_PROMPT, EXTRACT_SUBJECT_INFO_PROMPT } from '@shared/constants';
import * as https from 'https';
import * as http from 'http';
import { URL } from 'url';
import * as crypto from 'crypto';

// 模拟模式：用于测试
// 设置为 true 可跳过真实 API 调用，使用模拟数据
const MOCK_MODE = false;

/**
 * 生成JWT Token (使用原生crypto模块，与智谱API官方SDK一致)
 */
function generateToken(apiKey: string): string {
  // API Key格式: id.secret
  const parts = apiKey.split('.');
  if (parts.length !== 2) {
    throw new Error('无效的API密钥格式');
  }

  const [id, secret] = parts;
  const now = Date.now();

  // JWT header
  const header = { alg: 'HS256', sign_type: 'SIGN' };

  // JWT payload
  const payload = {
    api_key: id,
    exp: now + 3600000, // 1小时后过期
    timestamp: now,
  };

  // Base64URL encode (without padding)
  const base64UrlEncode = (str: string) => {
    return Buffer.from(str)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));

  // Create signature
  const signatureInput = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signatureInput)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

export class GLMService {
  private config: GLMConfig;
  private baseURL: string;

  constructor(config: GLMConfig) {
    this.config = config;
    this.baseURL = config.baseURL || 'https://open.bigmodel.cn/api/paas/v4/';

    console.log('GLMService 初始化 (使用原生HTTPS)');
    console.log('baseURL:', this.baseURL);
    console.log('model:', config.model);
    console.log('timeout:', config.timeout || 60000);
    if (config.apiKey && config.apiKey.length > 0) {
      console.log('apiKey (前8位):', config.apiKey.substring(0, 8) + '...');
    } else {
      console.warn('apiKey: 未设置或为空');
    }
  }

  /**
   * 调用 GLM API (使用原生HTTPS模块)
   */
  private async callAPI(messages: Array<{ role: string; content: string }>): Promise<string> {
    // 验证 API key
    if (!this.config.apiKey || this.config.apiKey.trim().length === 0) {
      throw new Error('API 密钥未设置，请在设置中配置有效的智谱AI API密钥');
    }

    // 验证 API key 格式 (应该是 id.secret 格式)
    if (!this.config.apiKey.includes('.')) {
      throw new Error('API 密钥格式无效，请检查设置中的 API 密钥格式');
    }

    // 模拟模式：返回假数据
    if (MOCK_MODE) {
      console.log('callAPI: 模拟模式, 返回假数据');
      return JSON.stringify({
        inclusionCriteria: [
          { number: '1', description: '年龄 18-75 岁', keywords: ['年龄', '岁'] },
          { number: '2', description: '签署知情同意书', keywords: ['知情', '同意'] },
          { number: '3', description: 'ECOG 评分 0-1 分', keywords: ['ECOG', '评分'] },
        ],
        exclusionCriteria: [
          { number: '1', description: '既往接受过相关治疗', keywords: ['治疗', '既往'] },
          { number: '2', description: '有其他恶性肿瘤', keywords: ['肿瘤', '癌症'] },
          { number: '3', description: '严重肝肾功能不全', keywords: ['肝', '肾', '功能不全'] },
        ],
      });
    }

    try {
      console.log('callAPI: 开始调用, model =', this.config.model, '消息数 =', messages.length);

      // 生成JWT Token
      const token = generateToken(this.config.apiKey);
      console.log('Token生成成功 (前20位):', token.substring(0, 20) + '...');

      // 准备请求数据
      const requestData = {
        model: this.config.model,
        messages,
        temperature: 0.3,
      };

      // 构建URL - 确保baseURL以/结尾，路径不以/开头
      const baseUrl = this.baseURL.endsWith('/') ? this.baseURL : this.baseURL + '/';
      const fullUrl = baseUrl + 'chat/completions';
      const url = new URL(fullUrl);
      const isHttps = url.protocol === 'https:';
      const port = url.port || (isHttps ? '443' : '80');

      console.log('请求URL:', url.href);
      console.log('请求数据:', JSON.stringify(requestData, null, 2));

      // 使用Promise封装HTTPS请求
      const response = await new Promise<any>((resolve, reject) => {
        const protocol = isHttps ? https : http;

        const options = {
          hostname: url.hostname,
          port: parseInt(port),
          path: url.pathname + url.search,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          // 增加超时时间
          timeout: this.config.timeout || 60000,
        };

        console.log('请求选项:', JSON.stringify(options, null, 2));

        const req = protocol.request(options, (res) => {
          console.log('响应状态码:', res.statusCode);
          console.log('响应头:', JSON.stringify(res.headers, null, 2));

          let data = '';
          res.on('data', (chunk) => {
            data += chunk;
          });
          res.on('end', () => {
            console.log('响应数据长度:', data.length);

            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              try {
                const jsonData = JSON.parse(data);
                resolve(jsonData);
              } catch (e) {
                reject(new Error('解析响应JSON失败: ' + e));
              }
            } else {
              reject(new Error(`HTTP ${res.statusCode}: ${data}`));
            }
          });
        });

        req.on('error', (error) => {
          console.error('请求错误:', error);
          reject(error);
        });

        req.on('timeout', () => {
          req.destroy();
          reject(new Error('请求超时'));
        });

        // 发送请求数据
        req.write(JSON.stringify(requestData));
        req.end();
      });

      console.log('callAPI: 收到响应, choices 数量 =', response?.choices?.length || 0);
      const content = response?.choices?.[0]?.message?.content || '';
      console.log('callAPI: 内容长度 =', content.length);

      return content;
    } catch (error: any) {
      console.error('GLM API 调用失败:', error);
      console.error('错误详情:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));

      // 提取 HTTP 状态码和业务错误码
      let errorMsg = 'API 调用失败';
      let httpCode = '';
      let bizCode = '';

      if (error) {
        // 从错误消息中提取HTTP状态码
        const match = error.message.match(/HTTP (\d+)/);
        const statusCode = match ? match[1] : undefined;

        if (statusCode) {
          httpCode = `HTTP ${statusCode}`;
        }

        // 提取业务错误码 (来自响应体)
        try {
          if (error.message && error.message.includes('{')) {
            const jsonMatch = error.message.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              const errorData = JSON.parse(jsonMatch[0]);
              if (errorData.error?.code) {
                bizCode = `业务错误码 ${errorData.error.code}`;
              }
            }
          }
        } catch (e) {
          // 忽略JSON解析错误
        }

        // 根据错误码生成友好的错误消息
        errorMsg = this.getErrorMessage(statusCode, bizCode, error);
      }

      throw new Error(errorMsg);
    }
  }

  /**
   * 提取入排标准
   * @param protocolContent 方案文件内容
   * @returns 入排标准集合
   */
  async extractCriteria(protocolContent: string): Promise<EligibilityCriteriaSet> {
    try {
      console.log('GLMService.extractCriteria: 内容长度 =', protocolContent.length);
      const prompt = EXTRACT_CRITERIA_PROMPT.replace('{content}', protocolContent);

      console.log('开始调用 GLM API, model =', this.config.model);
      const content = await this.withRetry(() =>
        this.callAPI([
          {
            role: 'user',
            content: prompt,
          },
        ])
      );

      console.log('AI 返回内容长度:', content.length);
      if (!content) {
        throw new Error('AI API 返回空响应，请检查 API 密钥是否正确');
      }

      return this.parseCriteriaResponse(content, protocolContent);
    } catch (error) {
      console.error('extractCriteria 错误:', error);

      // 提供更详细的错误信息
      let errorMsg = '入排标准提取失败';
      if (error instanceof Error) {
        const errMsg = error.message.toLowerCase();
        if (errMsg.includes('401') || errMsg.includes('auth') || errMsg.includes('apikey')) {
          errorMsg = 'API 密钥无效，请检查设置中的 API 密钥';
        } else if (errMsg.includes('timeout') || errMsg.includes('etimedout')) {
          errorMsg = 'API 请求超时，请稍后重试';
        } else if (errMsg.includes('network') || errMsg.includes('econnrefused') || errMsg.includes('connection error')) {
          errorMsg = '网络连接失败，请检查: 1) 网络连接 2) 防火墙设置 3) 代理配置';
        } else {
          errorMsg = `入排标准提取失败: ${error.message}`;
        }

        // 记录完整的错误信息用于诊断
        console.error('=== 详细错误信息 ===');
        console.error('错误消息:', error.message);
        console.error('错误名称:', error.name);
        console.error('错误堆栈:', error.stack);
      }

      throw new AppError(
        AppErrorCode.AI_ERROR,
        errorMsg,
        error
      );
    }
  }

  /**
   * 核对受试者入排标准
   * @param criteriaSet 入排标准集合
   * @param subjectData 受试者资料
   * @returns 核对结果
   */
  async checkEligibility(
    criteriaSet: EligibilityCriteriaSet,
    subjectData: string
  ): Promise<CriteriaCheckResult[]> {
    try {
      const inclusionText = criteriaSet.inclusionCriteria
        .map((c) => `${c.number}. ${c.description}`)
        .join('\n');

      const exclusionText = criteriaSet.exclusionCriteria
        .map((c) => `${c.number}. ${c.description}`)
        .join('\n');

      const prompt = CHECK_ELIGIBILITY_PROMPT
        .replace('{inclusionCriteria}', inclusionText)
        .replace('{exclusionCriteria}', exclusionText)
        .replace('{subjectData}', subjectData);

      const content = await this.withRetry(() =>
        this.callAPI([
          {
            role: 'user',
            content: prompt,
          },
        ])
      );

      if (!content) {
        throw new Error('AI API 返回空响应');
      }

      return this.parseCheckResponse(content, criteriaSet);
    } catch (error) {
      throw new AppError(
        AppErrorCode.AI_ERROR,
        '入排标准核对失败',
        error
      );
    }
  }

  /**
   * 简单聊天接口
   * @param message 用户消息
   * @param conversationHistory 对话历史
   * @returns AI回复
   */
  async chat(message: string, conversationHistory: Array<{ role: string; content: string }> = []): Promise<string> {
    try {
      const messages = [
        {
          role: 'system',
          content: '你是一个专业的临床试验研究助理，帮助用户核对临床试验入排标准。',
        },
        ...conversationHistory,
        {
          role: 'user',
          content: message,
        },
      ];

      const content = await this.withRetry(() => this.callAPI(messages));

      return content || '抱歉，我无法生成回复。';
    } catch (error) {
      throw new AppError(
        AppErrorCode.AI_ERROR,
        'AI服务调用失败',
        error
      );
    }
  }

  /**
   * 提取受试者信息
   * @param subjectContent 受试者文档内容
   * @returns 提取的受试者信息文本
   */
  async extractSubjectInfo(subjectContent: string): Promise<string> {
    try {
      console.log('GLMService.extractSubjectInfo: 内容长度 =', subjectContent.length);
      const prompt = EXTRACT_SUBJECT_INFO_PROMPT.replace('{content}', subjectContent);

      console.log('开始调用 AI API 提取受试者信息...');
      const content = await this.withRetry(() =>
        this.callAPI([
          {
            role: 'user',
            content: prompt,
          },
        ])
      );

      console.log('AI 提取受试者信息完成');
      return content;
    } catch (error) {
      console.error('extractSubjectInfo 错误:', error);
      throw new AppError(
        AppErrorCode.AI_ERROR,
        '提取受试者信息失败',
        error
      );
    }
  }

  /**
   * 解析入排标准提取响应
   */
  private parseCriteriaResponse(content: string, sourceText: string): EligibilityCriteriaSet {
    try {
      // 尝试提取JSON
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('无法解析AI响应中的JSON');
      }

      const jsonStr = jsonMatch[1] || jsonMatch[0];
      const data = JSON.parse(jsonStr);

      const inclusionCriteria = (data.inclusionCriteria || []).map((item: any, index: number) => ({
        id: `inc-${Date.now()}-${index}`,
        type: CriteriaType.INCLUSION,
        number: item.number || String(index + 1),
        description: item.description || '',
        keywords: item.keywords || [],
        sourceText,
      }));

      const exclusionCriteria = (data.exclusionCriteria || []).map((item: any, index: number) => ({
        id: `exc-${Date.now()}-${index}`,
        type: CriteriaType.EXCLUSION,
        number: item.number || String(index + 1),
        description: item.description || '',
        keywords: item.keywords || [],
        sourceText,
      }));

      return {
        id: `criteria-${Date.now()}`,
        sourceFileId: '',
        inclusionCriteria,
        exclusionCriteria,
        extractedAt: new Date(),
        rawResponse: content,
      };
    } catch (error) {
      throw new AppError(
        AppErrorCode.AI_ERROR,
        '解析入排标准响应失败',
        error
      );
    }
  }

  /**
   * 解析核对响应
   */
  private parseCheckResponse(content: string, criteriaSet: EligibilityCriteriaSet): CriteriaCheckResult[] {
    try {
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('无法解析AI响应中的JSON');
      }

      const jsonStr = jsonMatch[1] || jsonMatch[0];
      const data = JSON.parse(jsonStr);

      const results: CriteriaCheckResult[] = [];

      // 处理入组标准结果
      if (data.inclusionResults) {
        data.inclusionResults.forEach((item: any, index: number) => {
          const criteria = criteriaSet.inclusionCriteria[index];
          if (criteria) {
            results.push({
              criteriaId: criteria.id,
              type: CriteriaType.INCLUSION,
              description: item.description || criteria.description,
              result: this.parseCheckResult(item.result),
              details: item.details || '',
              subjectFileIds: [],
              rawAnalysis: JSON.stringify(item),
            });
          }
        });
      }

      // 处理排除标准结果
      if (data.exclusionResults) {
        data.exclusionResults.forEach((item: any, index: number) => {
          const criteria = criteriaSet.exclusionCriteria[index];
          if (criteria) {
            results.push({
              criteriaId: criteria.id,
              type: CriteriaType.EXCLUSION,
              description: item.description || criteria.description,
              result: this.parseCheckResult(item.result),
              details: item.details || '',
              subjectFileIds: [],
              rawAnalysis: JSON.stringify(item),
            });
          }
        });
      }

      return results;
    } catch (error) {
      throw new AppError(
        AppErrorCode.AI_ERROR,
        '解析核对响应失败',
        error
      );
    }
  }

  /**
   * 解析核对结果状态
   */
  private parseCheckResult(result: string): CheckResult {
    const normalized = result.toLowerCase().replace(/[-\s]/g, '_');
    switch (normalized) {
      case 'meets':
      case '符合':
        return CheckResult.MEETS;
      case 'does_not_meet':
      case 'not_meet':
      case '不符合':
        return CheckResult.DOES_NOT_MEET;
      case 'uncertain':
      case '不确定':
        return CheckResult.UNCERTAIN;
      default:
        return CheckResult.NOT_CHECKED;
    }
  }

  /**
   * 根据HTTP状态码和业务错误码生成友好的错误消息
   */
  private getErrorMessage(statusCode: number | string | undefined, bizCode: string, error: any): string {
    const parts: string[] = [];

    // 添加 HTTP 状态码信息
    if (statusCode) {
      parts.push(`HTTP ${statusCode}`);
    }

    // 添加业务错误码信息
    if (bizCode) {
      parts.push(bizCode);
    }

    // 根据业务错误码提供具体说明
    const bizCodeNum = bizCode.replace(/\D/g, '');
    const bizMessage = this.getBusinessErrorMessage(bizCodeNum);
    if (bizMessage) {
      parts.push(bizMessage);
    } else if (statusCode) {
      // 根据 HTTP 状态码提供说明
      const httpMessage = this.getHTTPErrorMessage(Number(statusCode));
      if (httpMessage) {
        parts.push(httpMessage);
      }
    }

    // 如果都没有匹配，使用原始错误消息
    if (parts.length === 0 && error.message) {
      return `API调用失败: ${error.message}`;
    }

    return parts.join(' - ');
  }

  /**
   * 根据HTTP状态码获取错误说明
   */
  private getHTTPErrorMessage(statusCode: number): string | null {
    const httpErrorMessages: Record<number, string> = {
      200: '请求成功',
      400: '请求参数错误，请检查接口参数是否正确',
      401: '身份验证失败，请检查API密钥是否正确',
      403: '无权访问此API，请检查API密钥权限',
      404: 'API接口不存在，请检查API端点配置',
      429: '请求过于频繁，已触发流量限制，请稍后重试',
      500: '智谱AI服务器内部错误，请稍后重试',
      502: '网关错误，智谱AI服务暂时不可用',
      503: '服务暂时不可用，请稍后重试',
    };
    return httpErrorMessages[statusCode] || null;
  }

  /**
   * 根据业务错误码获取错误说明
   */
  private getBusinessErrorMessage(code: string): string | null {
    const bizErrorMessages: Record<string, string> = {
      // 身份验证错误 (1000-1004)
      '1000': '身份验证失败',
      '1001': 'Header中未收到Authentication参数',
      '1002': 'Authentication Token非法，请确认Token正确传递',
      '1003': 'Authentication Token已过期，请重新生成/获取',
      '1004': 'Authentication Token验证失败',

      // 账户错误 (1110-1121)
      '1110': '您的账户当前处于非活动状态，请检查账户信息',
      '1111': '您的账户不存在',
      '1112': '您的账户已被锁定，请联系客服解锁',
      '1113': '您的账户已欠费，请充值后重试',
      '1120': '无法成功访问您的账户，请稍后重试',
      '1121': '账户存在违规行为，账号已被锁定',

      // API调用错误 (1200-1234)
      '1200': 'API调用错误',
      '1210': 'API调用参数有误，请检查文档',
      '1211': '模型不存在，请检查模型代码',
      '1212': '当前模型不支持此调用方式',
      '1213': '未正常接收到必需参数',
      '1214': '参数非法，请检查文档',
      '1215': '两个参数不能同时设置，请检查文档',
      '1220': '您无权访问此API',
      '1221': '此API已下线',
      '1222': '此API不存在',
      '1230': 'API调用流程出错',
      '1231': '请求重复',
      '1234': '请求ID错误',

      // 流量限制错误 (1301-1309)
      '1301': '已触发并发限制',
      '1302': '已触发每分钟请求数限制',
      '1303': '已触发每日请求数限制',
      '1304': '已触发每秒Token限制',
      '1305': '已触发流量限制',
      '1308': '已达到使用上限，请等待配额重置',
      '1309': 'GLM Coding Plan套餐已到期，请前往官方续订',
    };
    return bizErrorMessages[code] || null;
  }

  /**
   * 带重试的API调用
   */
  private async withRetry<T>(fn: () => Promise<T>): Promise<T> {
    const maxRetries = this.config.maxRetries || 3;
    let lastError: Error | undefined;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        if (attempt < maxRetries - 1) {
          // 等待后重试
          await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
        }
      }
    }

    throw lastError || new Error('API调用失败');
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<GLMConfig>): void {
    this.config = { ...this.config, ...config };
    if (config.baseURL) {
      this.baseURL = config.baseURL;
    }
  }
}
