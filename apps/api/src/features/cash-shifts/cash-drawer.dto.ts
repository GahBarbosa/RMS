import { IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
export class CreateCashDrawerDto {
  @IsUUID() requestId: string;
  @IsString() @Length(2, 80) @Matches(/\S/) name: string;
  @IsInt() @Min(0) @Max(2147483647) balanceInCents: number;
}
export class AdjustDrawerBalanceDto {
  @IsUUID() requestId: string;
  @IsOptional() @IsUUID() expectedShiftId?: string;
  @IsInt() @Min(0) @Max(2147483647) expectedBalanceInCents: number;
  @IsInt() @Min(0) @Max(2147483647) balanceInCents: number;
  @IsString() @Length(3, 300) @Matches(/\S/) reason: string;
}
export class CorrectWithdrawalDto {
  @IsUUID() requestId: string;
  @IsInt() @Min(0) @Max(2147483647) expectedAmountInCents: number;
  @IsInt() @Min(0) @Max(2147483647) amountInCents: number;
  @IsInt() @Min(0) @Max(2147483647) expectedBalanceInCents: number;
  @IsString() @Length(3, 300) @Matches(/\S/) reason: string;
}

export class DrawerWithdrawalDto {
  @IsUUID() requestId: string;
  @IsOptional() @IsUUID() expectedShiftId?: string;
  @IsInt() @Min(0) @Max(2147483647) expectedBalanceInCents: number;
  @IsInt() @Min(1) @Max(2147483647) amountInCents: number;
  @IsString() @Length(3, 300) @Matches(/\S/) reason: string;
}
