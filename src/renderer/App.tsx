/**
 * 主应用组件
 */

import React, { useEffect, useState } from 'react';
import { useStore } from './hooks/useStore';
import { Layout } from './components/Layout/Layout';
import { StorageZone } from './components/StorageZone/StorageZone';
import { ChatInterface } from './components/ChatInterface/ChatInterface';
import { useFileOperations, useAIOperations } from './hooks/useIPC';
import { StorageZone as ZoneType } from '@shared/types';
import './styles/globals.css';

function App() {
  const {
    protocolFiles,
    setProtocolFiles,
    subjectFiles,
    setSubjectFiles,
    currentCriteriaSet,
    setCurrentCriteriaSet,
    currentReport,
    setCurrentReport,
    isProcessing,
    setIsProcessing,
  } = useStore();

  const { getFiles } = useFileOperations();
  const { extractCriteria, checkEligibility } = useAIOperations();

  // 加载初始文件列表
  useEffect(() => {
    loadFiles();
  }, []);

  const loadFiles = async () => {
    try {
      const [protocol, subject] = await Promise.all([
        getFiles(ZoneType.PROTOCOL),
        getFiles(ZoneType.SUBJECT),
      ]);
      // 确保返回的是数组
      setProtocolFiles(Array.isArray(protocol) ? protocol : []);
      setSubjectFiles(Array.isArray(subject) ? subject : []);
    } catch (error) {
      console.error('加载文件列表失败:', error);
      setProtocolFiles([]);
      setSubjectFiles([]);
    }
  };

  // 提取入排标准
  const handleExtractCriteria = async (fileIds: string[]) => {
    setIsProcessing(true);
    try {
      const criteriaSet = await extractCriteria(fileIds);
      setCurrentCriteriaSet(criteriaSet);
      return criteriaSet;
    } catch (error) {
      console.error('提取入排标准失败:', error);
      throw error;
    } finally {
      setIsProcessing(false);
    }
  };

  // 核对入排标准
  const handleCheckEligibility = async (criteriaSetId: string, subjectFileIds: string[]) => {
    setIsProcessing(true);
    try {
      const report = await checkEligibility(criteriaSetId, subjectFileIds);
      setCurrentReport(report);
      return report;
    } catch (error) {
      console.error('核对入排标准失败:', error);
      throw error;
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Layout>
      <div className="flex flex-col h-full">
        {/* 主内容区 */}
        <div className="flex-1 flex overflow-hidden">
          {/* 左侧：存储区A */}
          <div className="flex-1 border-r border-gray-200 overflow-y-auto">
            <StorageZone
              zone={ZoneType.PROTOCOL}
              files={protocolFiles}
              onFilesChange={setProtocolFiles}
              criteriaSet={currentCriteriaSet}
              onExtractCriteria={handleExtractCriteria}
              isProcessing={isProcessing}
            />
          </div>

          {/* 中间：存储区B */}
          <div className="flex-1 border-r border-gray-200 overflow-y-auto">
            <StorageZone
              zone={ZoneType.SUBJECT}
              files={subjectFiles}
              onFilesChange={setSubjectFiles}
              criteriaSet={currentCriteriaSet}
              report={currentReport}
              onCheckEligibility={handleCheckEligibility}
              isProcessing={isProcessing}
            />
          </div>

          {/* 右侧：聊天界面 */}
          <div className="w-96 flex flex-col">
            <ChatInterface
              criteriaSet={currentCriteriaSet}
              report={currentReport}
            />
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default App;
