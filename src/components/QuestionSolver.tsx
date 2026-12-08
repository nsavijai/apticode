import { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, CircleHelp, Copy, Flag, RotateCcw, Send, X } from 'lucide-react';
import type { Question } from '../services/questions';
import { runCode, submitAttempt, type AttemptResult } from '../services/api';

type Props = { question: Question; onClose: () => void; bookmarked?: boolean; onBookmark?: () => void; daily?: { position: number; total: number; onComplete: () => void } };
const letter = (index: number) => String.fromCharCode(65 + index);

export function QuestionSolver({ question, onClose, bookmarked, onBookmark, daily }: Props) {
  const [answer, setAnswer] = useState<string | string[]>('');
  const [code, setCode] = useState('// Write your solution here\n');
  const [language, setLanguage] = useState('javascript');
  const [runOutput, setRunOutput] = useState('');
  const [startedAt] = useState(Date.now());
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [error, setError] = useState('');
  const [hintLevel, setHintLevel] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const isMulti = question.type === 'multiple_select';
  const isCoding = question.type === 'coding';
  const canSubmit = isCoding ? code.trim().length > 0 : Array.isArray(answer) ? answer.length > 0 : String(answer).trim().length > 0;
  const hints = useMemo(() => question.hints?.length ? question.hints : question.hint ? [question.hint] : [], [question]);
  const choose = (option: string) => {
    if (!isMulti) return setAnswer(option);
    setAnswer(current => Array.isArray(current) ? current.includes(option) ? current.filter(value => value !== option) : [...current, option] : [option]);
  };
  const submit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true); setError('');
    try {
      const response = await submitAttempt({ questionId: question.id, answer: isCoding ? code : answer, durationSeconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000)) });
      setResult(response);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'We could not submit your answer.'); }
    finally { setSubmitting(false); }
  };
  const run = async () => { setError(''); setRunOutput(''); try { const response = await runCode({ questionId: question.id, language, code }); const execution = response.execution; setRunOutput(`${execution.status ?? 'Finished'}${execution.stdout ? `\n${execution.stdout}` : ''}${execution.stderr ? `\n${execution.stderr}` : ''}`); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Code could not be run.'); } };
  const copyLink = async () => { try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}#question-${question.id}`); } catch { setError('Could not copy the question link.'); } };
  return <div className="solver-overlay" role="dialog" aria-modal="true" aria-label={`Solve ${question.title}`}>
    <div className="solver-shell">
      <header className="solver-header"><div>{daily ? <span className="solver-daily">Daily challenge · {daily.position}/{daily.total}</span> : <span className="solver-daily">Practice problem</span>}<h1>{question.title}</h1><div className="solver-meta"><b className={`difficulty ${question.difficulty}`}>{question.difficulty}</b><span>{question.category}</span>{question.topic && <span>{question.topic}</span>}</div></div><div className="solver-actions"><button onClick={onBookmark} aria-label="Bookmark question"><Bookmark size={18} fill={bookmarked ? 'currentColor' : 'none'}/></button><button onClick={copyLink} aria-label="Copy question link"><Copy size={18}/></button><button aria-label="Report question" onClick={()=>setError('Reports are reviewed by moderators. Please include details in the Community page.')}><Flag size={18}/></button><button onClick={onClose} aria-label="Close problem"><X size={20}/></button></div></header>
      <div className="solver-grid"><article className="problem-panel"><p className="question-body">{question.body}</p>{question.examples?.length ? <section><h3>Examples</h3>{question.examples.map((example,index)=><pre key={index}>Input: {example.input ?? '—'}{'\n'}Output: {example.output ?? '—'}{example.explanation ? `\nExplanation: ${example.explanation}` : ''}</pre>)}</section>:null}{question.constraints?.length ? <section><h3>Constraints</h3><ul>{question.constraints.map(item=><li key={item}>{item}</li>)}</ul></section>:null}{question.tags?.length ? <section><h3>Related topics</h3><div className="solver-tags">{question.tags.map(tag=><span key={tag}>{tag}</span>)}</div></section>:null}{hints.length ? <section className="hint-section"><h3>Hints</h3>{Array.from({ length: Math.min(hints.length, hintLevel + 1) }, (_, index) => <p key={index}>{index + 1}. {hints[index]}</p>)}{hintLevel + 1 < hints.length && !result ? <button className="hint" onClick={()=>setHintLevel(level=>level + 1)}><CircleHelp size={16}/> Reveal next hint</button> : null}</section>:null}</article>
        <aside className="answer-panel"><div className="answer-panel-head"><h2>{isCoding ? 'Code editor' : 'Your answer'}</h2>{isCoding && <select aria-label="Language" value={language} onChange={event=>setLanguage(event.target.value)}><option value="javascript">JavaScript</option><option value="python">Python</option><option value="java">Java</option><option value="cpp">C++</option></select>}</div>{isCoding ? <><textarea className="code-editor" value={code} onChange={event=>setCode(event.target.value)} spellCheck={false}/><p className="executor-note">Run sends code only to a configured isolated executor. It is never executed in your browser or Worker.</p>{runOutput&&<pre className="run-output">{runOutput}</pre>}</> : question.type === 'numeric' ? <input className="numeric-answer" inputMode="decimal" value={String(answer)} onChange={event=>setAnswer(event.target.value)} placeholder="Enter a number"/> : question.type === 'text' ? <textarea className="text-answer" value={String(answer)} onChange={event=>setAnswer(event.target.value)} placeholder="Enter your answer"/> : <div className="solver-options">{(question.options ?? (question.type === 'true_false' ? ['True', 'False'] : [])).map((option,index)=>{const selected = Array.isArray(answer) ? answer.includes(option) : answer === option; return <button key={option} className={selected ? 'selected' : ''} onClick={()=>choose(option)} disabled={Boolean(result)}><span>{isMulti && selected ? <CheckCircle2 size={16}/> : letter(index)}</span>{option}</button>})}</div>}
          {!result && <div className="solver-footer"><button onClick={()=>{setAnswer('');setCode('// Write your solution here\n');setHintLevel(0)}}><RotateCcw size={16}/> Reset</button>{isCoding&&<button onClick={()=>void run()}>Run</button>}<button className="primary" disabled={!canSubmit || submitting} onClick={()=>void submit()}><Send size={16}/>{submitting ? 'Checking…' : isCoding ? 'Submit code' : 'Submit answer'}</button></div>}{error && <p className="auth-error">{error}</p>}{result && <section className={`result-card ${result.correct ? 'correct' : 'incorrect'}`}><b>{result.correct ? 'Correct answer' : 'Not quite'}</b><p>{result.correct ? `+${result.xpAwarded} XP` : 'Review the explanation, then try another question.'}</p>{!result.correct && <p><strong>Correct answer:</strong> {Array.isArray(result.correctAnswer) ? result.correctAnswer.join(', ') : String(result.correctAnswer ?? '—')}</p>}{result.explanation && <p>{result.explanation}</p>}{result.hint && <p><strong>Concept:</strong> {result.hint}</p>}{result.alreadyRewarded && <p className="muted">This question was already rewarded, so no additional XP was awarded.</p>}{daily&&<button className="primary result-next" onClick={daily.onComplete}>{daily.position===daily.total?'Finish daily challenge':'Continue to next question'}</button>}</section>}</aside></div>
    </div>
  </div>;
}
