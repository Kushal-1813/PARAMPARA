/**
 * Deterministic backend quiz grading helper.
 * Calculates score percentage, pass/fail status, and category-wise breakdown.
 */
function gradeAssessmentSubmission({ questions = [], submittedAnswers = [], passThreshold = 70 }) {
  const answerMap = new Map();
  for (const item of submittedAnswers || []) {
    if (item && item.questionId !== undefined) {
      answerMap.set(String(item.questionId), Number(item.selectedOptionIndex));
    }
  }

  let correctCount = 0;
  const catStats = new Map();
  const gradedAnswers = [];
  const reviewItems = [];

  for (const q of questions) {
    const qId = String(q._id);
    const selected = answerMap.has(qId) ? answerMap.get(qId) : -1;
    const isValidChoice = Number.isInteger(selected) && selected >= 0 && selected <= 3;
    const isCorrect = isValidChoice && selected === q.correctOptionIndex;

    if (isCorrect) correctCount += 1;

    const cat = q.category || 'architecture';
    if (!catStats.has(cat)) {
      catStats.set(cat, { category: cat, correct: 0, total: 0 });
    }
    const stat = catStats.get(cat);
    stat.total += 1;
    if (isCorrect) stat.correct += 1;

    gradedAnswers.push({
      question: q._id,
      selectedOptionIndex: isValidChoice ? selected : 0,
      isCorrect,
    });

    reviewItems.push({
      questionId: q._id,
      category: cat,
      questionText: q.questionText,
      options: q.options,
      selectedOptionIndex: isValidChoice ? selected : null,
      correctOptionIndex: q.correctOptionIndex,
      isCorrect,
      explanation: q.explanation,
      sourceRef: q.sourceRef,
    });
  }

  const totalQuestions = questions.length;
  const scorePercentage =
    totalQuestions === 0 ? 0 : Math.round((correctCount / totalQuestions) * 100);
  const passed = scorePercentage >= passThreshold;

  const categoryBreakdown = [...catStats.values()].map((s) => ({
    ...s,
    percentage: s.total === 0 ? 0 : Math.round((s.correct / s.total) * 100),
  }));

  return {
    gradedAnswers,
    reviewItems,
    correctCount,
    totalQuestions,
    scorePercentage,
    passed,
    categoryBreakdown,
  };
}

module.exports = { gradeAssessmentSubmission };
