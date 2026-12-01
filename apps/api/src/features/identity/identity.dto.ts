import {
  IsUUID,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { EmployeeRole } from '../../generated/prisma/client.js';

export class LoginDto {
  @Matches(/^[a-zA-Z0-9._-]{3,40}$/)
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}

export class CreateEmployeeDto extends LoginDto {
  @IsString()
  @Length(2, 100)
  @Matches(/\S/)
  name: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(EmployeeRole, { each: true })
  roles: EmployeeRole[];
}

export class DemoLoginDto {
  @IsUUID() employeeId: string;
}
