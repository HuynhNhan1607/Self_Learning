import React, { useState } from 'react';
import { BookOpen, CheckCircle2, XCircle } from 'lucide-react';
import { COMSTACK_QUIZ } from '../data/comstack/quiz';
import { useWorkbench } from '../context/WorkbenchContext';

interface QuizViewProps {
  stackFilter?: 'comstack' | 'diagstack';
}

export const QuizView: React.FC<QuizViewProps> = ({ stackFilter }) => {
  const { state, markQuizSolved, jumpToSpec } = useWorkbench();
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [revealedHiddenCfg, setRevealedHiddenCfg] = useState<Record<string, boolean>>({});

  const questions = stackFilter
    ? COMSTACK_QUIZ.filter((q) =>
        stackFilter === 'diagstack'
          ? q.module.toLowerCase().includes('diagstack')
          : !q.module.toLowerCase().includes('diagstack')
      )
    : COMSTACK_QUIZ;

  const chooseOption = (quizId: string, idx: number, correctIdx: number) => {
    setSelectedAnswers((prev) => ({ ...prev, [quizId]: idx }));
    if (idx === correctIdx) {
      markQuizSolved(quizId);
    }
  };

  const totalSolved = questions.filter((q) => state.completedQuizIds[q.id]).length;

  return (
    <div>
      <div className="page-header">
        <h1>
          {stackFilter === 'diagstack'
            ? 'Bài tập Debug & Kiến thức DiagStack'
            : stackFilter === 'comstack'
              ? 'Bài tập Debug & Kiến thức ComStack'
              : 'Bài tập Debug & Kiểm chứng Kiến thức'}
        </h1>
        <p>
          {questions.length} tình huống thực chiến trên ECU thật. Mỗi đáp án đều kèm giải thích
          nguyên nhân gốc rễ và link mở thẳng trang PDF chuẩn AUTOSAR.
        </p>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <strong>Tiến độ hoàn thành:</strong> {totalSolved} / {questions.length} câu đã trả lời đúng
          </div>
          <span className="badge teal">
            {questions.length ? Math.round((totalSolved / questions.length) * 100) : 0}% Mastery
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {questions.map((q, qIdx) => {
          const picked = selectedAnswers[q.id];
          const answered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <div key={q.id} className="card">
              <div className="card-header" style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="badge blue">Câu {qIdx + 1} · {q.module}</span>
                  <span className={`badge ${q.difficulty === 'Architect' ? 'crimson' : q.difficulty === 'Senior' ? 'amber' : 'teal'}`}>
                    {q.difficulty}
                  </span>
                  {state.completedQuizIds[q.id] ? (
                    <span className="badge teal">
                      <CheckCircle2 size={13} /> Đã vượt qua
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => jumpToSpec(q.specTarget.docId, q.specTarget.page)}
                >
                  <BookOpen size={14} /> Tra nguồn p.{q.specTarget.page}
                </button>
              </div>

              <p className="prose" style={{ fontWeight: 600, marginTop: 0 }}>
                {q.question}
              </p>

              {q.hiddenConfig ? (
                <div style={{ marginBottom: 10 }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ fontSize: '0.78rem', padding: '4px 10px' }}
                    onClick={() =>
                      setRevealedHiddenCfg((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                  >
                    {revealedHiddenCfg[q.id]
                      ? 'Ẩn Cấu hình ECU (Hidden Config)'
                      : 'Yêu cầu xem Cấu hình ECU ẩn (Follow-up)'}
                  </button>
                  {revealedHiddenCfg[q.id] ? (
                    <div className="callout amber" style={{ marginTop: 8, marginBottom: 0, fontSize: '0.82rem' }}>
                      <strong>{q.hiddenConfig}</strong>
                      {q.followUpQuestion ? <div style={{ marginTop: 4 }}>{q.followUpQuestion}</div> : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {q.options.map((opt, idx) => {
                  const chosen = picked === idx;
                  const rightOption = idx === q.correctIndex;
                  let borderColor = 'var(--border)';
                  let bg = 'var(--surface-alt)';
                  if (answered) {
                    if (rightOption) {
                      borderColor = '#16a34a';
                      bg = '#f0fdf4';
                    } else if (chosen && !rightOption) {
                      borderColor = '#dc2626';
                      bg = '#fef2f2';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => chooseOption(q.id, idx, q.correctIndex)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 14px',
                        borderRadius: 8,
                        border: `1.5px solid ${borderColor}`,
                        background: bg,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                      }}
                    >
                      <span className="mono" style={{ fontWeight: 700 }}>
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      <span style={{ flex: 1 }}>{opt}</span>
                      {answered && rightOption ? <CheckCircle2 size={17} color="#16a34a" /> : null}
                      {answered && chosen && !rightOption ? <XCircle size={17} color="#dc2626" /> : null}
                    </button>
                  );
                })}
              </div>

              {answered ? (
                <div className={`callout ${isCorrect ? 'teal' : 'crimson'}`} style={{ marginTop: 14, marginBottom: 0 }}>
                  <strong>{isCorrect ? 'Chính xác!' : 'Chưa đúng — xem giải thích theo Spec:'}</strong>
                  <p style={{ margin: '4px 0 8px', fontSize: '0.88rem' }}>{q.explanation}</p>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {q.swsRefs.map((ref) => (
                      <span key={ref} className="sws-chip">
                        [{ref}]
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};
