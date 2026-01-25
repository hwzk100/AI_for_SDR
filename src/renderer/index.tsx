/**
 * 渲染进程入口
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/globals.css';

// 检查是否在 Electron 环境中
if (!window.electronAPI) {
  console.error('不在 Electron 环境中运行');
}

// 创建 React 根元素
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
