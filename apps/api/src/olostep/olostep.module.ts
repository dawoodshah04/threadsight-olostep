import { Module } from '@nestjs/common';
import { OlostepService } from './olostep.service';

@Module({
  providers: [OlostepService],
  exports: [OlostepService],
})
export class OlostepModule {}
