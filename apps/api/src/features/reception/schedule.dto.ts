import { ArrayMaxSize, ArrayUnique, IsArray, IsIn, IsInt, IsISO8601, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';

export class ScheduleDto {
  @IsIn(['RESERVATION', 'APPOINTMENT', 'EVENT'])
  kind: 'RESERVATION' | 'APPOINTMENT' | 'EVENT';

  @IsIn(['PLANNED', 'CONFIRMED', 'COMPLETED', 'CANCELED'])
  status: 'PLANNED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELED';

  @IsString()
  @Length(2, 120)
  @Matches(/\S/)
  title: string;

  @IsOptional()
  @IsString()
  @Length(2, 100)
  customerName?: string;

  @IsOptional()
  @Matches(/^\+?[0-9 ()-]{8,25}$/)
  customerPhone?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  guestCount?: number;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  tableId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  tableCount?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  tableIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  sectors?: string[];

  @IsISO8601()
  startsAt: string;

  @IsISO8601()
  endsAt: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  notes?: string;
}

export class UpdateScheduleDto extends ScheduleDto {
  @IsISO8601()
  expectedUpdatedAt: string;
}

export class ScheduleQuery {
  @IsISO8601()
  from: string;

  @IsISO8601()
  to: string;
}
