
import type { Product, RestaurantTable } from "./types";

export const products: Product[] = [
  {
    id: "burger-01",
    name: "Hambúrguer da casa",
    description: "Hambúrguer artesanal com queijo e molho especial.",
    image:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600",
    category: "Hambúrgueres",
    price: 35,
    removableIngredients: [
      "Cebola",
      "Tomate",
      "Alface",
      "Molho especial",
    ],
    modifierGroups: [
      {
        id: "meat-point",
        name: "Ponto da carne",
        required: true,
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "rare", name: "Mal passado", priceDelta: 0 },
          { id: "medium", name: "Ao ponto", priceDelta: 0 },
          { id: "well", name: "Bem passado", priceDelta: 0 },
        ],
      },
      {
        id: "extras",
        name: "Adicionais",
        required: false,
        minSelections: 0,
        maxSelections: 3,
        options: [
          { id: "bacon", name: "Bacon", priceDelta: 5 },
          { id: "cheese", name: "Queijo extra", priceDelta: 4 },
          { id: "egg", name: "Ovo", priceDelta: 3 },
        ],
      },
    ],
  },
  {
    id: "fries-01",
    name: "Batata rústica",
    description: "Porção de batatas com tempero da casa.",
    image:
      "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600",
    category: "Porções",
    price: 24,
    removableIngredients: ["Alecrim", "Páprica"],
    modifierGroups: [],
  },
  {
    id: "soda-01",
    name: "Refrigerante",
    description: "Lata 350 ml.",
    image:
      "https://images.unsplash.com/photo-1581636625402-29b2a704ef13?w=600",
    category: "Bebidas",
    price: 7,
    removableIngredients: [],
    modifierGroups: [
      {
        id: "ice",
        name: "Gelo",
        required: false,
        minSelections: 0,
        maxSelections: 1,
        options: [
          { id: "with-ice", name: "Com gelo", priceDelta: 0 },
          { id: "without-ice", name: "Sem gelo", priceDelta: 0 },
        ],
      },
    ],
  },
  {
    id: "beer-01",
    name: "Cerveja",
    description: "Cerveja 600 ml.",
    image:
      "https://images.unsplash.com/photo-1608270586620-248524c67de9?w=600",
    category: "Bebidas",
    price: 18,
    removableIngredients: [],
    modifierGroups: [
      {
        id: "glass",
        name: "Tipo de copo",
        required: false,
        minSelections: 0,
        maxSelections: 1,
        options: [
          { id: "americano", name: "Americano", priceDelta: 0 },
          { id: "tulip", name: "Tulipa", priceDelta: 0 },
          { id: "goblet", name: "Taça", priceDelta: 0 },
        ],
      },
    ],
  },
  {
    id: "brownie-01",
    name: "Brownie",
    description: "Brownie de chocolate.",
    image:
      "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600",
    category: "Sobremesas",
    price: 16,
    removableIngredients: [],
    modifierGroups: [],
  },
];

export const tables: RestaurantTable[] = [
  { id: "table-01", name: "01", sector: "Salão", status: "FREE" },
  { id: "table-02", name: "02", sector: "Salão", status: "OCCUPIED" },
  { id: "table-03", name: "03", sector: "Salão", status: "FREE" },
  { id: "table-04", name: "04", sector: "Salão", status: "FREE" },
  { id: "table-05", name: "05", sector: "Varanda", status: "FREE" },
  { id: "table-06", name: "06", sector: "Varanda", status: "OCCUPIED" },
];
