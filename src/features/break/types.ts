export type Place = 'out' | 'in';
export interface BreakPlan { endAt: Date; subjectId: string | null; extras: string[]; place?: Place } // place: 노는 곳 안내, 없으면 안 보인다
