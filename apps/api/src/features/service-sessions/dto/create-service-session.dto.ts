import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

export class OrderItemParticipantDto {
  @IsString()
  tabNumber: string;

  @IsInt()
  @Min(0)
  amountInCents: number;
}

export class OrderItemModifierDto {
  @IsString()
  groupId: string;

  @IsString()
  optionId: string;
}

export class CreateOrderItemDto {
  @IsString()
  productId: string;

  @IsInt()
  @Min(1)
  quantity: number;

  @IsString()
  requestedBy: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemParticipantDto)
  participants: OrderItemParticipantDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemModifierDto)
  modifiers: OrderItemModifierDto[];

  @IsArray()
  @IsString({ each: true })
  removedIngredients: string[];

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateTabDto {
  @IsString()
  number: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}

export class CreateServiceSessionDto {
  @IsString()
  tableId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTabDto)
  tabs: CreateTabDto[];
}