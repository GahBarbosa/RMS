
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
  priceInCents: number;
  ingredients: { ingredientId: string; name: string; removable: boolean; addonInCents: number | null }[];
  variants: { id: string; name: string; priceDeltaInCents: number }[];
  containers: { id: string; name: string }[];
  modifierGroups: ModifierGroup[];
};

export type RestaurantTable = {
  id: string;
  name: string;
  sector: string;
  tabNumbers: string[];
  status: "FREE" | "OCCUPIED" | "CLEANING";
  availableAt?: string | null;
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
  ingredients?: DraftIngredient[];
  variantId?: string;
  containerId?: string;
  variantName?: string;
  containerName?: string;
  allocations?: number[];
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


export type DraftIngredient = {
  ingredientId: string;
  name: string;
  action: "ADD" | "REMOVE";
  quantity?: number;
};
