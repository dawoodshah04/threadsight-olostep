import { Module } from '@nestjs/common';
import { MinerModule } from './miner/miner.module';
import { OlostepModule } from './olostep/olostep.module';

@Module({
  imports: [OlostepModule, MinerModule],
})
export class AppModule {}
