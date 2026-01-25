/**
 * 布局组件
 */

import React, { useState, useEffect } from 'react';
import { useDialog } from '../../hooks/useIPC';

export function Layout({ children }: { children: React.ReactNode }) {
  const [showSettings, setShowSettings] = useState(false);
  const { getAppVersion } = useDialog();
  const [version, setVersion] = useState('');
  const [apiKey, setApiKey] = useState('');

  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.getAppVersion().then((result: any) => {
        if (result.success) {
          setVersion(result.data.version);
        }
      });
    }
    // 从 localStorage 读取保存的 API 密钥，如果没有则使用默认密钥
    const savedKey = localStorage.getItem('glm_api_key');
    const defaultKey = '07b90939b67f4170bc77dc79038bff91.DAZoHzF7duEhH3NM';
    const keyToUse = savedKey || defaultKey;
    setApiKey(keyToUse);

    // 将当前使用的API密钥发送给主进程
    if (window.electronAPI) {
      window.electronAPI.setApiKey(keyToUse);
    }
  }, []);

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) {
      alert('请输入有效的API密钥');
      return;
    }
    localStorage.setItem('glm_api_key', apiKey);
    // 同时通知主进程更新API密钥
    if (window.electronAPI) {
      await window.electronAPI.setApiKey(apiKey);
    }
    alert('API密钥已保存');
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* 顶部标题栏 */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">CRA AI Assistant</h1>
            <p className="text-sm text-gray-500">临床试验入排标准核对助手</p>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
          >
            设置
          </button>
          <span className="text-sm text-gray-400">v{version}</span>
        </div>
      </header>

      {/* 设置面板 */}
      {showSettings && (
        <div className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="max-w-2xl">
            <h3 className="text-sm font-medium text-gray-700 mb-2">API 设置</h3>
            <div className="flex space-x-4">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="请输入智谱AI API密钥"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleSaveApiKey}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                保存
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              请在智谱AI平台获取API密钥:{' '}
              <a href="https://open.bigmodel.cn/" target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">
                https://open.bigmodel.cn/
              </a>
            </p>
          </div>
        </div>
      )}

      {/* 主内容区 */}
      <main className="flex-1 overflow-hidden">
        {children}
      </main>

      {/* 底部状态栏 */}
      <footer className="bg-white border-t border-gray-200 px-6 py-2 flex items-center justify-between text-sm text-gray-500">
        <div className="flex items-center space-x-4">
          <span>就绪</span>
        </div>
        <div>
          © 2024 Clinical Research Team
        </div>
      </footer>
    </div>
  );
}
