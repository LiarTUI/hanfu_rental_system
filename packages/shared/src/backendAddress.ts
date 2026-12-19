// 三端联调：指向本地 Java 后端（8080），其再转发 Python 知识图谱服务（8000）
// 需要切回云端演示时改回 true 即可
const isCloud = false;
export const address = isCloud
  ? 'http://47.97.253.29:8080'
  : 'http://localhost:8080';
