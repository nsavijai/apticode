import { getQuestion, getQuestionBank, type QuestionBankItem } from './api';

export type Question = QuestionBankItem;
export type QuestionFilters = { category?: string; difficulty?: string; topic?: string; search?: string; pageSize?: number };

export async function getQuestions(filters: QuestionFilters = {}) {
  const result = await getQuestionBank({ ...filters, limit: filters.pageSize ?? 30 });
  return { questions: result.questions, cursor: undefined, hasMore: false };
}

export async function getQuestionById(id: string) { return (await getQuestion(id)).question; }
