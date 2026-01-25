/**
 * 测试智谱AI API Key是否有效
 */

const https = require('https');
const crypto = require('crypto');

// 生成JWT Token
function generateToken(apiKey) {
  const [id, secret] = apiKey.split('.');
  if (!id || !secret) {
    throw new Error('API Key格式无效');
  }

  const now = Date.now();
  const header = { alg: 'HS256', sign_type: 'SIGN' };
  const payload = {
    api_key: id,
    exp: now + 3600000, // 1小时后过期
    timestamp: now,
  };

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');

  const signatureInput = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signatureInput)
    .digest('base64url');

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

// 测试API调用
function testApiKey(apiKey) {
  return new Promise((resolve, reject) => {
    console.log('正在测试 API Key:', apiKey.substring(0, 20) + '...');

    try {
      const token = generateToken(apiKey);
      console.log('JWT Token 生成成功');

      const postData = JSON.stringify({
        model: 'glm-4',
        messages: [
          { role: 'user', content: '你好' }
        ],
      });

      const options = {
        hostname: 'open.bigmodel.cn',
        port: 443,
        path: '/api/paas/v4/chat/completions',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      };

      const req = https.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          console.log('HTTP 状态码:', res.statusCode);

          if (res.statusCode === 200) {
            console.log('✅ API Key 有效！');
            try {
              const response = JSON.parse(data);
              console.log('响应内容:', JSON.stringify(response, null, 2));
            } catch (e) {
              console.log('响应内容:', data);
            }
            resolve(true);
          } else if (res.statusCode === 401) {
            console.log('❌ API Key 无效或已过期');
            console.log('错误详情:', data);
            resolve(false);
          } else {
            console.log('⚠️ 其他错误 (状态码:', res.statusCode, ')');
            console.log('响应:', data);
            resolve(false);
          }
        });
      });

      req.on('error', (error) => {
        console.log('❌ 请求失败:', error.message);
        reject(error);
      });

      req.write(postData);
      req.end();
    } catch (error) {
      console.log('❌ Token 生成失败:', error.message);
      reject(error);
    }
  });
}

// 测试
const apiKey = '07b90939b67f4170bc77dc79038bff91.DAZoHzF7duEhH3NM';
testApiKey(apiKey)
  .then((isValid) => {
    if (isValid) {
      console.log('\n🎉 测试成功：API Key 可以正常使用');
    } else {
      console.log('\n❌ 测试失败：API Key 无法使用，请检查：');
      console.log('   1. API Key 是否正确');
      console.log('   2. API Key 是否已过期');
      console.log('   3. 账户余额是否充足');
      console.log('   4. API Key 是否被禁用');
    }
    process.exit(isValid ? 0 : 1);
  })
  .catch((error) => {
    console.error('\n❌ 测试出错:', error.message);
    process.exit(1);
  });
