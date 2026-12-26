const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('请配置至少 32 位 JWT_SECRET');

const authRoutes = require('./routes/auth');
const courseRoutes = require('./routes/courses');
const chapterRoutes = require('./routes/chapters');
const annotationRoutes = require('./routes/annotations');
const questionRoutes = require('./routes/questions');
const caseRoutes = require('./routes/cases');
const adminRoutes = require('./routes/admin');
const bookRoutes = require('./routes/books');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 静态文件（前端构建产物）
app.use(express.static(path.join(__dirname, '../../client/dist')));

// API路由
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/chapters', chapterRoutes);
app.use('/api/annotations', annotationRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/cases', caseRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/books', bookRoutes);

// 前端路由回退（SPA）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../../client/dist/index.html'));
});

// 错误处理
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: '服务器内部错误', error: err.message });
});

app.listen(PORT, () => {
  console.log(`社会工作学习平台服务器运行在 http://localhost:${PORT}`);
});
