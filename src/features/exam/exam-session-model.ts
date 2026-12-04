import type { ExamSession } from '#/catalog/types.ts';

// Exam phase guards live with the transitions, rather than in React handlers.
export class ExamSessionModel {
  constructor(private readonly state: ExamSession) {}

  withDomains(domains: string[]): ExamSession | null {
    if (this.state.phase !== 'intro') return null;
    const { topic: _legacy, ...settings } = this.state;

    return { ...settings, domains };
  }

  withSize(size: string): ExamSession | null {
    return this.state.phase === 'intro' ? { ...this.state, size } : null;
  }

  clearAnswer(id: string): ExamSession | null {
    if (this.state.phase !== 'run') return null;
    const { [id]: _answer, ...ans } = this.state.ans;

    return { ...this.state, ans };
  }

  toggleFlag(id: string): ExamSession | null {
    if (this.state.phase !== 'run') return null;
    const flags = this.state.flagged ?? [];

    return {
      ...this.state,
      flagged: flags.includes(id) ? flags.filter((flag) => flag !== id) : [...flags, id],
    };
  }
}
