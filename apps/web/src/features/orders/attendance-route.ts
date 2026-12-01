export const attendancePath = "/operacao/garcom/atendimento";

export function attendanceUrl(draftId: string) {
  return `${attendancePath}?draftId=${encodeURIComponent(draftId)}`;
}
