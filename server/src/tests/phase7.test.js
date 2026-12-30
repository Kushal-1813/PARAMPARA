const test = require('node:test');
const assert = require('node:assert/strict');

const { gradeAssessmentSubmission } = require('../services/assessmentGradingService');
const { AssessmentQuestion } = require('../models/AssessmentQuestion');

test('gradeAssessmentSubmission calculates exact score, pass/fail, and category breakdown', () => {
  const questions = [
    {
      _id: 'q1',
      category: 'setup',
      questionText: 'Which command starts Express?',
      options: ['a', 'b', 'c', 'd'],
      correctOptionIndex: 1,
      explanation: 'npm run dev:server starts Express.',
    },
    {
      _id: 'q2',
      category: 'setup',
      questionText: 'Default API port?',
      options: ['3000', '5000', '8080', '9000'],
      correctOptionIndex: 1,
      explanation: 'Port 5000.',
    },
    {
      _id: 'q3',
      category: 'database',
      questionText: 'Database name?',
      options: ['test', 'main', 'parampara', 'app'],
      correctOptionIndex: 2,
      explanation: 'Database is named parampara.',
    },
  ];

  const passResult = gradeAssessmentSubmission({
    questions,
    submittedAnswers: [
      { questionId: 'q1', selectedOptionIndex: 1 },
      { questionId: 'q2', selectedOptionIndex: 1 },
      { questionId: 'q3', selectedOptionIndex: 0 },
    ],
    passThreshold: 65,
  });
  assert.equal(passResult.correctCount, 2);
  assert.equal(passResult.scorePercentage, 67);
  assert.equal(passResult.passed, true);
  assert.equal(passResult.categoryBreakdown.find((c) => c.category === 'setup').percentage, 100);
  assert.equal(passResult.categoryBreakdown.find((c) => c.category === 'database').percentage, 0);

  const failResult = gradeAssessmentSubmission({
    questions,
    submittedAnswers: [{ questionId: 'q1', selectedOptionIndex: 0 }],
    passThreshold: 70,
  });
  assert.equal(failResult.passed, false);
  assert.equal(failResult.scorePercentage, 0);
});

test('AssessmentQuestion requires exactly 4 options', async () => {
  const bad = new AssessmentQuestion({
    assessment: '507f1f77bcf86cd799439011',
    project: '507f1f77bcf86cd799439012',
    questionText: 'Invalid options count',
    options: ['only', 'two'],
    correctOptionIndex: 0,
    explanation: 'Need 4 options.',
  });
  await assert.rejects(() => bad.validate(), /exactly 4 answer options/i);
});
