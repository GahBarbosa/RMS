import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, Length, Matches, Max, Min, ValidateNested } from 'class-validator';
import { Station } from '../../generated/prisma/client.js';
export class NamedMenuDto {
  @IsString() @Length(1, 100) @Matches(/\S/) name: string;
}
class PricedOptionDto extends NamedMenuDto {
  @IsString() @Length(1, 100) id: string;
  @IsInt() @Min(0) @Max(2147483647) priceDeltaInCents: number;
}
class IngredientLinkDto {
  @IsString() @Length(1, 100) ingredientId: string;
  @IsBoolean() standard: boolean;
  @IsBoolean() removable: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(2147483647) addonInCents?: number | null;
}
export class MenuProductDto extends NamedMenuDto {
  @IsString() @Length(0, 2000) description: string;
  @IsString() @Length(0, 2000) @Matches(/^(https?:\/\/[^\s]+|\/(?!\/)[^\s]*|)$/) image: string;
  @IsString() @Length(1, 100) categoryId: string;
  @IsBoolean() active: boolean;
  @IsEnum(Station) station: Station;
  @IsInt() @Min(0) @Max(2147483647) priceInCents: number;
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => PricedOptionDto) variants: PricedOptionDto[];
  @IsArray() @ArrayMaxSize(100) @ArrayUnique() @IsString({ each: true }) @Length(1, 100, { each: true }) containerIds: string[];
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => IngredientLinkDto) ingredients: IngredientLinkDto[];
  @IsArray() @ArrayMaxSize(50) @ArrayUnique() @IsString({ each: true }) @Length(1, 100, { each: true }) modifierGroupIds: string[];
}
export class MenuModifierGroupDto extends NamedMenuDto {
  @IsInt() @Min(0) @Max(50) minSelections: number;
  @IsInt() @Min(1) @Max(50) maxSelections: number;
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => PricedOptionDto) options: PricedOptionDto[];
}
