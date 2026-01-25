/**
 * 聊天界面组件
 * 显示核对结论和AI对话
 */

import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { EligibilityCriteriaSet, SubjectCheckReport, ChatMessage, ChatMessageType } from '@shared/types';
import { useAIOperations } from '../../hooks/useIPC';
import { CheckResult } from '@shared/types';

interface ChatInterfaceProps {
  criteriaSet?: EligibilityCriteriaSet | null;
  report?: SubjectCheckReport | null;
}

export function ChatInterface({ criteriaSet, report }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { sendChatMessage } = useAIOperations();

  // 自动滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 当有新的报告时，添加结论消息
  useEffect(() => {
    if (report) {
      const conclusionMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        type: ChatMessageType.ASSISTANT,
        content: generateReportSummary(report),
        timestamp: new Date(),
        isMarkdown: true,
      };
      setMessages(prev => [...prev, conclusionMessage]);
    }
  }, [report]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isTyping) return;

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      type: ChatMessageType.USER,
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);

    try {
      const response = await sendChatMessage(inputValue);

      const assistantMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        type: ChatMessageType.ASSISTANT,
        content: response,
        timestamp: new Date(),
        isMarkdown: true,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        type: ChatMessageType.SYSTEM,
        content: `发送失败: ${error instanceof Error ? error.message : '未知错误'}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const generateReportSummary = (report: SubjectCheckReport): string => {
    const inclusionPassed = report.inclusionResults.filter(r => r.result === CheckResult.MEETS).length;
    const inclusionFailed = report.inclusionResults.filter(r => r.result === CheckResult.DOES_NOT_MEET).length;
    const inclusionUncertain = report.inclusionResults.filter(r => r.result === CheckResult.UNCERTAIN).length;

    const exclusionTriggered = report.exclusionResults.filter(r => r.result === CheckResult.MEETS).length;

    let summary = `# 核对结果\n\n`;
    summary += `**受试者**: ${report.subjectIdentifier}\n`;
    summary += `**核对时间**: ${report.generatedAt.toLocaleString('zh-CN')}\n\n`;

    summary += `## 总体结论\n\n`;
    if (report.isEligible) {
      summary += `✅ **符合入组条件**\n\n`;
      summary += `受试者满足所有入组标准，且未触发任何排除标准。\n`;
    } else {
      summary += `❌ **不符合入组条件**\n\n`;
      const issues: string[] = [];
      if (inclusionFailed > 0 || inclusionUncertain > 0) {
        issues.push(`${inclusionFailed + inclusionUncertain}项入组标准未完全符合`);
      }
      if (exclusionTriggered > 0) {
        issues.push(`${exclusionTriggered}项排除标准被触发`);
      }
      summary += `${issues.join('，')}。\n`;
    }

    summary += `\n## 详细结果\n\n`;

    summary += `### 入组标准 (${report.inclusionResults.length}项)\n\n`;
    summary += `- ✅ 符合: ${inclusionPassed}项\n`;
    summary += `- ❌ 不符合: ${inclusionFailed}项\n`;
    summary += `- ❓ 不确定: ${inclusionUncertain}项\n\n`;

    summary += `### 排除标准 (${report.exclusionResults.length}项)\n\n`;
    summary += `- ✅ 未触发: ${report.exclusionResults.length - exclusionTriggered}项\n`;
    summary += `- ❌ 已触发: ${exclusionTriggered}项\n\n`;

    return summary;
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* 标题栏 */}
      <div className="px-4 py-3 border-b border-gray-200 bg-gradient-to-r from-blue-500 to-blue-600">
        <h2 className="text-lg font-semibold text-white">核对结论</h2>
      </div>

      {/* 消息列表 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <p>暂无消息</p>
            <p className="text-sm mt-2">完成核对后将显示结论</p>
          </div>
        ) : (
          <>
            {messages.map(message => (
              <div
                key={message.id}
                className={`flex ${message.type === ChatMessageType.USER ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-4 py-2 ${
                    message.type === ChatMessageType.USER
                      ? 'bg-blue-500 text-white'
                      : message.type === ChatMessageType.SYSTEM
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-white border border-gray-200 shadow-sm'
                  }`}
                >
                  {message.type === ChatMessageType.ASSISTANT && message.isMarkdown ? (
                    <div className="markdown-body prose prose-sm max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {message.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  )}
                  <p className={`text-xs mt-1 ${
                    message.type === ChatMessageType.USER
                      ? 'text-blue-100'
                      : 'text-gray-400'
                  }`}>
                    {message.timestamp.toLocaleTimeString('zh-CN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white border border-gray-200 rounded-lg px-4 py-2 shadow-sm">
                  <div className="flex space-x-2">
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* 输入区域 */}
      <div className="p-4 border-t border-gray-200 bg-white">
        <div className="flex space-x-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="输入问题..."
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={isTyping}
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isTyping}
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            发送
          </button>
        </div>
      </div>
    </div>
  );
}
