import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { CashMovementKind } from '../../generated/prisma/client.js';
export class OpenCashShiftDto {
  @IsUUID() requestId: string;
  @IsUUID() drawerId: string;
  @IsInt() @Min(0) @Max(2147483647) openingInCents: number;
  @IsInt() @Min(0) @Max(2147483647) confirmationInCents: number;
}
export class CashMovementDto {
  @IsUUID() requestId: string;
  @IsEnum(CashMovementKind) kind: CashMovementKind;
  @IsInt() @Min(1) @Max(2147483647) amountInCents: number;
  @IsInt() @Min(0) @Max(2147483647) expectedCashInCents: number;
  @IsString() @Length(3, 300) @Matches(/\S/) reason: string;
}
export class CloseCashShiftDto {
  @IsUUID() requestId: string;
  @IsInt() @Min(0) @Max(2147483647) countedInCents: number;
  @IsInt() @Min(0) @Max(2147483647) expectedCashInCents: number;
  @IsOptional() @IsString() @Length(0, 300) notes?: string;
}

export class AssignCashDrawerDto {
  @IsUUID() requestId: string;
  @IsUUID() drawerId: string;
  @IsInt() @Min(0) @Max(2147483647) openingInCents: number;
  @IsInt() @Min(0) @Max(2147483647) confirmationInCents: number;
}
