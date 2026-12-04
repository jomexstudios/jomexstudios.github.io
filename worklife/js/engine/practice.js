// Modo libre y Academia: práctica sin consecuencias laborales. El aprendizaje sí cuenta
// (historial de errores y dominio de habilidades), pero no afecta a carrera, salario ni ranking.
import { generatePracticeTask } from './workday.js';
import { validate } from '../evaluation/validators.js';
import { recordErrors, recordSuccesses } from '../evaluation/corrections.js';
import { updateSkill } from '../progression/skills.js';

export function newPracticeTask(save, opts) { return generatePracticeTask(save, opts); }

export function submitPractice(save, task, answer, { source = 'modo libre', courseId } = {}) {
  const result = validate(task.exercise, answer);
  if (task.helpUsed) result.score = Math.round(result.score * 0.85 * 100) / 100;
  const day = save.career.totalDays;
  const errConcepts = recordErrors(save, result.errors, { day, source, templateId: task.templateId, taskTitle: task.title, difficulty: task.difficulty, practice: true });
  const fixed = recordSuccesses(save, task.review ? [...new Set([...task.concepts, task.review])] : task.concepts, errConcepts, result.score, day);
  updateSkill(save, task.skill, result.score * 0.9, task.difficulty);
  save.practice.sessions++;
  save.practice.history.push({ at: Date.now(), templateId: task.templateId, title: task.title, score: result.score, source, courseId, skill: task.skill });
  if (save.practice.history.length > 200) save.practice.history.shift();
  if (courseId) {
    const c = save.academy.courses[courseId] || (save.academy.courses[courseId] = { lessonsRead: [], exercises: [], completed: false });
    c.exercises.push({ templateId: task.templateId, score: result.score, at: Date.now() });
  }
  return { result, fixed };
}
