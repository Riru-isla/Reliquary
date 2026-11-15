import { MINIATURE_STATUSES, type MiniatureStatus } from '@/api/workbench'

// The stage a group of miniatures has reached as a whole: the earliest status among
// them (2 done, 5 primed, 3 in the box → in the box). Used as the default stage of
// kit and project notes (03-workbench, "03b-1 review changes").
export function earliestStage(statuses: MiniatureStatus[]): MiniatureStatus | null {
  return MINIATURE_STATUSES.find((status) => statuses.includes(status)) ?? null
}

// A miniature still called "#1" reads better with its kit: "Eldar dragon riders #1".
export function miniatureTitle(name: string, kitName: string): string {
  return /^#\d+$/.test(name) ? `${kitName} ${name}` : name
}
