import { ApiProperty } from '@nestjs/swagger';
import { UserDto } from '../../users/dto/user.dto';

export class AuthTokensDto {
  @ApiProperty({ description: 'Short-lived JWT used to authenticate requests' })
  accessToken: string;

  @ApiProperty({
    description: 'Long-lived token used to obtain a new access token',
  })
  refreshToken: string;

  @ApiProperty({ type: UserDto })
  user: UserDto;

  constructor(accessToken: string, refreshToken: string, user: UserDto) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.user = user;
  }
}
