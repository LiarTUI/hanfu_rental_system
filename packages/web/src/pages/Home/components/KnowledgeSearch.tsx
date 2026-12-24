import { request } from '@umijs/max';
import { Alert, Button, Input } from 'antd';
import { useState } from 'react';
import { useAuth } from 'shared';

type Hit = { heading: string; text: string; source: string; page: number };
export default function KnowledgeSearch() {
  const { isLogin, openLogin } = useAuth();
  const [question, setQuestion] = useState('');
  const [hits, setHits] = useState<Hit[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function ask(q: string) {
    if (!isLogin) {
      openLogin();
      return;
    }
    if (!q.trim() || busy) return;
    setQuestion(q);
    setBusy(true);
    setError('');
    setHits(undefined);
    try {
      const res = await request('/api/recommend/ask', {
        method: 'POST',
        data: { question: q.trim() },
      });
      if (!res.success || !Array.isArray(res.data?.hits)) throw Error();
      if (!res.data.count) setError('资料正在整理，请稍后再试。');
      else setHits(res.data.hits);
    } catch {
      setError('暂时无法连接知识库，请稍后重试。');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      style={{
        maxWidth: 780,
        margin: 'auto',
        padding: '64px 24px',
        color: '#382f28',
      }}
    >
      <h1 style={{ fontFamily: 'SimSun,serif', fontSize: 32 }}>汉服问答</h1>
      <p>本地资料检索 · 按关键词查找手册原文，附文件名与页码。</p>
      <Input.Search
        size="large"
        placeholder="试试输入「马面裙」或「押金」"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        maxLength={240}
        enterButton="查找"
        onSearch={ask}
        loading={busy}
      />
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          margin: '18px 0 28px',
        }}
      >
        {[
          '梨型适合什么汉服？',
          '怎么退押金？',
          '如何归还？',
          '马面裙有什么特点？',
        ].map((q) => (
          <Button key={q} shape="round" disabled={busy} onClick={() => ask(q)}>
            {q}
          </Button>
        ))}
      </div>
      {error && <Alert message={error} type="warning" />}
      {hits?.length === 0 && <p>现有资料没有匹配内容，请换一个关键词。</p>}
      {hits?.map((hit, i) => (
        <article
          key={i}
          style={{ borderTop: '1px solid #d9cfc0', padding: '20px 0' }}
        >
          <h3>{hit.heading || '资料摘录'}</h3>
          <p style={{ lineHeight: 2, fontSize: 16 }}>{hit.text}</p>
          <small>
            {hit.source}
            {hit.source.toLowerCase().endsWith('.pdf') &&
              ' · 第 ' + hit.page + ' 页'}
          </small>
        </article>
      ))}
    </section>
  );
}
