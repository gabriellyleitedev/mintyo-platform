import { Type } from 'class-transformer';
import { IsString, Matches, MaxLength, ValidateNested } from 'class-validator';

/** O servidor faz POST neste endereço: só os serviços de notificação dos navegadores são aceitos */
export const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;

class PushKeys {
  @IsString()
  @MaxLength(200)
  p256dh!: string;

  @IsString()
  @MaxLength(100)
  auth!: string;
}

export class EndpointBody {
  @IsString()
  @MaxLength(1000)
  @Matches(PUSH_HOSTS, { message: 'endereço de notificação não reconhecido' })
  endpoint!: string;
}

export class SubscribeBody extends EndpointBody {
  @ValidateNested()
  @Type(() => PushKeys)
  keys!: PushKeys;
}
