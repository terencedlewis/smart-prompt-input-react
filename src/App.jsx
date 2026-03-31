import { useMemo, useState } from 'react'
import './App.css'

const TONE_OPTIONS = [
  { value: 'professional', label: 'Professional' },
  { value: 'casual', label: 'Casual' },
  { value: 'persuasive', label: 'Persuasive' },
]

function detectKeywords(text) {
  const keywords = ['email', 'blog', 'resume', 'code']
  const lower = (text || '').toLowerCase()
  return keywords.filter((keyword) => lower.includes(keyword))
}

function classifyPrompt(input) {
  const words = (input || '').trim().split(/\s+/).filter(Boolean)
  return words.length < 5 ? 'vague' : 'detailed'
}

function getClarificationQuestions(input) {
  const text = (input || '').trim().toLowerCase()
  const keywordQuestions = {
    email: [
      'Who is the recipient?',
      'What is the purpose of the email?',
      'What tone should it use?',
    ],
    blog: [
      'What topic should the blog focus on?',
      'Who is the target audience?',
      'What length or structure do you want?',
    ],
    resume: [
      'What role are you applying for?',
      'Which experience should be emphasized?',
      'Any achievements to highlight?',
    ],
    code: [
      'Which programming language should be used?',
      'What should the code do exactly?',
      'Any constraints (libraries, performance, style)?',
    ],
  }

  const matches = Object.keys(keywordQuestions).filter((k) => text.includes(k))
  const questions = matches.flatMap((k) => keywordQuestions[k])

  return questions.length
    ? questions
    : ['Can you add more details about goal, audience, and constraints?']
}

function scorePrompt(input) {
  const text = (input || '').trim().toLowerCase()
  if (!text) {
    return {
      score: 0,
      maxScore: 10,
      rating: 'poor',
      breakdown: { length: 0, constraints: 0, descriptiveWords: 0 },
    }
  }

  const words = text.split(/\s+/).filter(Boolean)

  let length = 0
  if (words.length >= 8) length = 2
  if (words.length >= 15) length = 3
  if (words.length >= 25) length = 4

  const constraintPatterns = [
    /\bmust\b|\bshould\b|\bneed to\b|\brequired?\b/,
    /\bwithin\b|\bunder\b|\bat least\b|\bno more than\b/,
    /\bformat\b|\bjson\b|\bbullet points\b|\btable\b/,
    /\bbudget\b|\$\d+|\bdeadline\b|\bby\b/,
  ]
  const constraints = Math.min(
    3,
    constraintPatterns.reduce((count, pattern) => count + (pattern.test(text) ? 1 : 0), 0),
  )

  const descriptiveSet = new Set([
    'clear',
    'concise',
    'detailed',
    'professional',
    'casual',
    'persuasive',
    'friendly',
    'technical',
    'step-by-step',
    'specific',
    'measurable',
  ])

  const descriptiveWords = Math.min(
    3,
    words.reduce((count, word) => count + (descriptiveSet.has(word) ? 1 : 0), 0),
  )

  const score = length + constraints + descriptiveWords
  const rating = score >= 8 ? 'excellent' : score >= 6 ? 'good' : score >= 4 ? 'fair' : 'poor'

  return {
    score,
    maxScore: 10,
    rating,
    breakdown: { length, constraints, descriptiveWords },
  }
}

function buildStructuredPrompt(originalInput, followUpAnswers = {}) {
  const task = (originalInput || '').trim() || 'N/A'

  const clarificationLines = Object.entries(followUpAnswers)
    .filter(([, value]) => value != null && String(value).trim() !== '')
    .map(([key, value]) => `- ${key}: ${String(value).trim()}`)

  return [
    'Improve this prompt to be more specific and effective:',
    '',
    `Task:\n${task}`,
    '',
    clarificationLines.length
      ? `Clarifications:\n${clarificationLines.join('\n')}`
      : 'Clarifications:\n- None provided',
  ].join('\n')
}

function usePromptAssistant(prompt, followUpAnswers = {}) {
  return useMemo(() => {
    const classification = classifyPrompt(prompt)
    return {
      classification,
      keywords: detectKeywords(prompt),
      suggestedQuestions: classification === 'vague' ? getClarificationQuestions(prompt) : [],
      score: scorePrompt(prompt),
      structuredPrompt: buildStructuredPrompt(prompt, followUpAnswers),
    }
  }, [prompt, followUpAnswers])
}

function SmartPromptInput() {
  const [prompt, setPrompt] = useState('')
  const [answers, setAnswers] = useState({ tone: 'professional' })
  const [submittedPrompt, setSubmittedPrompt] = useState('')

  const { classification, keywords, suggestedQuestions, score, structuredPrompt } =
    usePromptAssistant(prompt, answers)

  const setAnswer = (question, value) => {
    setAnswers((prev) => ({ ...prev, [question]: value }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setSubmittedPrompt(structuredPrompt)
  }

  return (
    <div className="page-shell">
      <form className="prompt-card" onSubmit={handleSubmit}>
        <h1>Smart Prompt Input</h1>
        <p className="intro">Write your initial request, answer suggested follow-ups, then submit.</p>

        <label htmlFor="prompt">Prompt</label>
        <textarea
          id="prompt"
          rows={5}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Example: write an email"
        />

        <label htmlFor="tone">Tone</label>
        <select
          id="tone"
          value={answers.tone || 'professional'}
          onChange={(event) => setAnswer('tone', event.target.value)}
        >
          {TONE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <div className="meta-row">
          <span>
            Classification: <strong>{classification}</strong>
          </span>
          <span>
            Score: <strong>{score.score}/10</strong> ({score.rating})
          </span>
        </div>

        <section>
          <h2>Follow-up Questions</h2>
          {suggestedQuestions.length === 0 ? (
            <p className="muted">No follow-up questions needed.</p>
          ) : (
            <div className="questions-grid">
              {suggestedQuestions.map((question) => (
                <div key={question} className="question-item">
                  <label>{question}</label>
                  <input
                    type="text"
                    value={answers[question] || ''}
                    onChange={(event) => setAnswer(question, event.target.value)}
                    placeholder="Your answer"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2>Detected Keywords</h2>
          <p className="muted">{keywords.length ? keywords.join(', ') : 'None detected yet.'}</p>
        </section>

        <button type="submit" disabled={!prompt.trim()}>
          Submit
        </button>

        {submittedPrompt && (
          <section>
            <h2>Structured Prompt</h2>
            <pre>{submittedPrompt}</pre>
          </section>
        )}
      </form>
    </div>
  )
}

function App() {
  return <SmartPromptInput />
}

export default App
