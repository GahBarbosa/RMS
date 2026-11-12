export type CreateServiceSessionDto = {
  tableId: string;
  tabs: CreateTabDto[];
};

export type CreateTabDto = {
  number: string;
  items: CreateOrderItemDto[];
};

export type CreateOrderItemDto = {
  productId: string;
  quantity: number;

  requestedBy: string;

  participants: OrderItemParticipantDto[];

  modifiers: OrderItemModifierDto[];

  removedIngredients: string[];

  notes?: string;
};

export type OrderItemParticipantDto = {
  tabNumber: string;
  amountInCents: number;
};

export type OrderItemModifierDto = {
  groupId: string;
  optionId: string;
};