import { useState } from 'react'

const CATEGORY_META = {
  Food: { color: '#2e7d32', bg: '#e8f5e9', label: 'Еда' },
  Service: { color: '#1565c0', bg: '#e3f2fd', label: 'Сервис' },
  Price: { color: '#e65100', bg: '#fff3e0', label: 'Цена' },
  Interior: { color: '#6a1b9a', bg: '#f3e5f5', label: 'Интерьер' },
  Delivery: { color: '#00695c', bg: '#e0f2f1', label: 'Доставка' },
}

const SENTIMENT_META = {
  Positive: { color: '#2e7d32', label: 'Позитивный', emoji: '😊' },
  Negative: { color: '#c62828', label: 'Негативный', emoji: '😞' },
  Neutral: { color: '#616161', label: 'Нейтральный', emoji: '😐' },
}

function SentimentBlock({ sentiment }) {
  const top = SENTIMENT_META[sentiment.label] ?? { color: '#444', label: sentiment.label, emoji: '' }
  return (
    <div className="sentiment-block">
      <div className="sentiment-header">
        Общая тональность отзыва:{' '}
        <strong style={{ color: top.color }}>
          {top.emoji} {top.label}
        </strong>
      </div>
      <div className="sentiment-bars">
        {Object.entries(SENTIMENT_META).map(([key, meta]) => {
          const score = sentiment.scores[key] ?? 0
          return (
            <div key={key} className="sentiment-row">
              <span className="sentiment-label">{meta.label}</span>
              <div className="sentiment-track">
                <div
                  className="sentiment-fill"
                  style={{ width: `${score * 100}%`, backgroundColor: meta.color }}
                />
              </div>
              <span className="sentiment-value">{(score * 100).toFixed(1)}%</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const MODELS = [
  {
    id: 'billerjully/BERT-absa-rest-reviews-ate',
    url: 'https://huggingface.co/billerjully/BERT-absa-rest-reviews-ate',
    task: 'Извлечение аспектов (ATE, token classification)',
    description:
      'Находит в тексте отзыва аспектные термины и относит их к одной из пяти категорий: ' +
      'еда, сервис, цена, интерьер, доставка. Fine-tune компактной русскоязычной модели ' +
      'rubert-tiny2 (29 млн параметров), разметка BIO.',
  },
  {
    id: 'billerjully/BERT-absa-rest-reviews-asc',
    url: 'https://huggingface.co/billerjully/BERT-absa-rest-reviews-asc',
    task: 'Тональность отзыва (ASC, sequence classification)',
    description:
      'Определяет общую тональность отзыва целиком: позитивная, негативная или нейтральная. ' +
      'Обучена на тональности всего документа, поэтому не оценивает отдельные аспекты. ' +
      'Модель смещена в сторону позитива — в демо показаны вероятности всех трёх классов.',
  },
]

const DATASET = {
  id: 'billerjully/ru-absa-restaurant-reviews',
  url: 'https://huggingface.co/datasets/billerjully/ru-absa-restaurant-reviews',
}

function ModelsInfo() {
  return (
    <section className="models-info">
      <h2>О моделях</h2>
      {MODELS.map((m) => (
        <div key={m.id} className="model-card">
          <div className="model-card-header">
            <a href={m.url} target="_blank" rel="noreferrer" className="model-link">
              {m.id}
            </a>
            <span className="model-task">{m.task}</span>
          </div>
          <p className="model-description">{m.description}</p>
        </div>
      ))}
      <p className="dataset-note">
        Обе модели обучены на датасете{' '}
        <a href={DATASET.url} target="_blank" rel="noreferrer" className="model-link">
          {DATASET.id}
        </a>{' '}
        (~7,3 тыс. русскоязычных отзывов о ресторанах).
      </p>
    </section>
  )
}

const EXAMPLES = [
  'Паста была превосходной, но официант нас совсем забыл, а счёт оказался неожиданно большим.',
  'Уютный интерьер и приятная музыка, но доставка опоздала на час, и суп приехал холодным.',
  'Цены адекватные, стейк прожарен идеально, обслуживание быстрое и вежливое.',
]

function HighlightedText({ text, aspects }) {
  if (!aspects.length) return <p className="review-text">{text}</p>

  // Офсеты с бэкенда считаются в кодпоинтах (Python), а String.slice — в
  // UTF-16 юнитах, поэтому режем текст через массив кодпоинтов.
  const cp = Array.from(text)
  const slice = (from, to) => cp.slice(from, to).join('')

  const sorted = [...aspects].sort((a, b) => a.start - b.start)
  const parts = []
  let cursor = 0
  sorted.forEach((a, i) => {
    if (a.start > cursor) parts.push(<span key={`t${i}`}>{slice(cursor, a.start)}</span>)
    const meta = CATEGORY_META[a.category] ?? { color: '#444', bg: '#eee', label: a.category }
    parts.push(
      <mark
        key={`a${i}`}
        className="aspect"
        style={{ backgroundColor: meta.bg, color: meta.color, borderColor: meta.color }}
        title={`${meta.label} · ${(a.score * 100).toFixed(1)}%`}
      >
        {slice(a.start, a.end)}
        <span className="aspect-tag" style={{ backgroundColor: meta.color }}>{meta.label}</span>
      </mark>,
    )
    cursor = Math.max(cursor, a.end)
  })
  if (cursor < cp.length) parts.push(<span key="tail">{slice(cursor)}</span>)
  return <p className="review-text">{parts}</p>
}

export default function App() {
  const [text, setText] = useState(EXAMPLES[0])
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function analyze() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      if (!res.ok) throw new Error(`Ошибка API: ${res.status}`)
      setResult(await res.json())
    } catch (e) {
      setError(e.message)
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container">
      <header>
        <h1>Извлечение аспектов из отзывов</h1>
      
      </header>

      <div className="examples">
        {EXAMPLES.map((ex, i) => (
          <button key={i} className="example-btn" onClick={() => setText(ex)}>
            Пример {i + 1}
          </button>
        ))}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder="Введите отзыв о ресторане на русском языке…"
      />

      <button className="analyze-btn" onClick={analyze} disabled={loading || !text.trim()}>
        {loading ? 'Анализирую…' : 'Анализировать'}
      </button>

      {error && <div className="error">{error}</div>}

      {result && (
        <section className="results">
          <h2>Результат</h2>
          {result.sentiment && <SentimentBlock sentiment={result.sentiment} />}
          <HighlightedText text={result.text} aspects={result.aspects} />

          {result.aspects.length ? (
            <table>
              <thead>
                <tr>
                  <th>Термин</th>
                  <th>Категория</th>
                  <th>Уверенность</th>
                </tr>
              </thead>
              <tbody>
                {result.aspects.map((a, i) => {
                  const meta = CATEGORY_META[a.category] ?? { color: '#444', label: a.category }
                  return (
                    <tr key={i}>
                      <td>{a.term}</td>
                      <td>
                        <span className="badge" style={{ backgroundColor: meta.color }}>
                          {meta.label}
                        </span>
                      </td>
                      <td>{(a.score * 100).toFixed(1)}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <p className="no-aspects">Аспекты не найдены.</p>
          )}
        </section>
      )}

      <ModelsInfo />

      <footer>
        <div className="legend">
          {Object.entries(CATEGORY_META).map(([key, meta]) => (
            <span key={key} className="legend-item">
              <span className="dot" style={{ backgroundColor: meta.color }} />
              {meta.label}
            </span>
          ))}
        </div>
      </footer>
    </div>
  )
}
