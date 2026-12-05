import { IsNumberString, IsOptional, IsString } from 'class-validator';

export class MinorSaleQueryDto {
  @IsOptional() @IsString() date_from?: string;
  @IsOptional() @IsString() date_to?: string;
  @IsOptional() @IsNumberString() branch_office_id?: string;
  @IsOptional() @IsNumberString() take?: string;
}
