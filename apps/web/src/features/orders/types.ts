
export type ModifierOption = {
  id: string;
  name: string;
  priceDelta: number;
};

export type ModifierGroup = {
  id: string;
  name: string;
  required: boolean;
  minSelections: number;
  maxSelections: number;
  options: ModifierOption[];
};

export type Product = {
  id: string;
  name: string;
  description?: string;
  image: string;
  category: string;
  price: number;
  removableIngredients: string[];
  modifierGroups: ModifierGroup[];
};

export type RestaurantTable = {
  id: string;
  name: string;
  sector: string;
  status: "FREE" | "OCCUPIED";
};

export type DraftParticipant = {
  tabNumber: string;
  amountInCents: number;
};

export type DraftModifier = {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceDelta: number;
};

export type DraftItem = {
  id: string;
  productId: string;
  productName: string;

  requestedBy: string;
  participants: DraftParticipant[];

  quantity: number;
  unitPriceInCents: number;

  modifiers: DraftModifier[];
  removedIngredients: string[];
  notes: string;

  status: "DRAFT" | "CONFIRMED" | "CANCELLED";
  cancellationReason?: string;
  cancelledAt?: string;
};

export type DraftTab = {
  number: string;
  items: DraftItem[];
};

export type OrderDraft = {
  id: string;
  serverId?: string;
  status: "DRAFT" | "CONFIRMED";
  selectedTableId?: string;
  tabs: DraftTab[];
  createdAt: string;
  updatedAt: string;
};
