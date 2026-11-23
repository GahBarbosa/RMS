import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

const id = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const tabNumber = /^\d{1,6}$/;

export class OrderItemModifierDto {
  @Matches(id)
  groupId: string;

  @Matches(id)
  optionId: string;
}

export class OrderItemIngredientDto {
  @Matches(id)
  ingredientId: string;

  @IsIn(['ADD', 'REMOVE'])
  action: 'ADD' | 'REMOVE';

  @ValidateIf(
    (item: OrderItemIngredientDto) =>
      item.action === 'ADD' || item.quantity !== undefined,
  )
  @IsInt()
  @Min(1)
  @Max(999)
  quantity?: number;
}

export class CreateOrderItemDto {
  @Matches(id)
  productId: string;

  @ValidateIf((item: CreateOrderItemDto) => item.variantId !== undefined)
  @Matches(id)
  variantId?: string;

  @ValidateIf((item: CreateOrderItemDto) => item.containerId !== undefined)
  @Matches(id)
  containerId?: string;

  @IsInt()
  @Min(1)
  @Max(9999)
  quantity: number;

  @ValidateIf((item: CreateOrderItemDto) => item.allocations !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(9999)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(9999, { each: true })
  allocations?: number[];

  @Matches(tabNumber)
  requestedBy: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @Matches(tabNumber, { each: true })
  participants: string[];

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OrderItemModifierDto)
  modifiers: OrderItemModifierDto[];

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OrderItemIngredientDto)
  ingredients: OrderItemIngredientDto[];

  @ValidateIf((item: CreateOrderItemDto) => item.notes !== undefined)
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CreateTabDto {
  @Matches(tabNumber)
  number: string;

  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}

export class CreateServiceSessionDto {
  @IsUUID('4')
  requestId: string;

  @Matches(id)
  tableId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CreateTabDto)
  tabs: CreateTabDto[];
}
