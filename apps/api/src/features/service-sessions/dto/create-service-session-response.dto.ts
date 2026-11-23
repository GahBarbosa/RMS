export type CreateServiceSessionResponseDto = {
  id: string;
  status: 'OPEN';
  tableId: string;
  tabs: { id: string; number: string }[];
  createdAt: string;
};
