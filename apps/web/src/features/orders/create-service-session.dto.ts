export type CreateServiceSessionDto = {
  requestId: string;
  tableId: string;
  tabs: {
    number: string;
    items: CreateOrderItemDto[];
  }[];
};

export type CreateOrderItemDto = {
  productId: string;
  variantId?: string;
  containerId?: string;
  quantity: number;
  allocations?: number[];
  requestedBy: string;
  participants: string[];
  modifiers: { groupId: string; optionId: string }[];
  ingredients: {
    ingredientId: string;
    action: "ADD" | "REMOVE";
    quantity?: number;
  }[];
  notes?: string;
};
